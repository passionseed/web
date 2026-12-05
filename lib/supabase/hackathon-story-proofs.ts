import "server-only";

import { randomBytes } from "crypto";

import { shareCode } from "@/lib/hackathon/elemental/share";
import {
  anyApprovedProof,
  approvePlan,
  proofHasImage,
  replacedProofPath,
  revokePlan,
  STORY_PROOF_BUCKET,
  storyProofPath,
  storyProofStatusOf,
  storyProofUpsert,
  type ApproveOutcome,
  type RevokeOutcome,
  type StoryProofImageType,
  type StoryProofStatus,
} from "@/lib/hackathon/elemental/story-proof";
import { isMissingColumn } from "@/lib/supabase/missing-column";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Instagram Story proofs (hackathon_story_proofs, the private
 * hackathon-story-proofs bucket; rules in lib/hackathon/elemental/story-proof.ts).
 * Service role only: the share page holds a pay token, the admin page calls
 * requireAdmin() first. One row per sign-up; a new upload replaces the file
 * and waits for staff, staff approve it (the team's styles unlock), and a
 * staff reject or revoke deletes it. The image is never returned on a public
 * route: staff see it through a short-lived signed URL.
 *
 * Before the 20261128130000 migration is applied the table and bucket don't
 * exist: the readers never throw (none / false), and an upload fails with a
 * server error the route turns into a 500. Before 20261201232000 there is no
 * approved_at: nothing reads as approved (so nothing unlocks), an upload
 * still saves and waits, and approving fails until the migration is applied.
 */

/** How long an admin thumbnail link works. */
const SIGNED_URL_SECONDS = 10 * 60;

type ProofDbRow = {
  id: string;
  registration_id: string;
  storage_path: string;
  uploaded_at: string;
  revoked_at: string | null;
  revoked_by: string | null;
  approved_at?: string | null;
  approved_by?: string | null;
};

const BASE_COLUMNS = "id, registration_id, storage_path, uploaded_at, revoked_at, revoked_by";
const PROOF_COLUMNS = `${BASE_COLUMNS}, approved_at, approved_by`;

/** Run with approved_at; before the 20261201232000 migration, again without it (every proof then reads as pending). */
async function withReviewColumns<T>(run: (columns: string) => Promise<T>): Promise<T> {
  try {
    return await run(PROOF_COLUMNS);
  } catch (error) {
    if (!isMissingColumn(error)) throw error;
    return run(BASE_COLUMNS);
  }
}

const rulesRow = (r: ProofDbRow) => ({
  registrationId: r.registration_id,
  storagePath: r.storage_path,
  uploadedAt: r.uploaded_at,
  approvedAt: r.approved_at ?? null,
  revokedAt: r.revoked_at,
});

async function proofRow(registrationId: string): Promise<ProofDbRow | null> {
  return withReviewColumns(async (columns) => {
    const { data, error } = await createAdminClient()
      .from("hackathon_story_proofs")
      .select(columns)
      .eq("registration_id", registrationId)
      .maybeSingle();
    if (error) throw error;
    return (data as ProofDbRow | null) ?? null;
  });
}

/** A sign-up's own proof: none, pending, unlocked (approved) or revoked. Never throws: on any error (no table yet) it's "none". */
export async function storyProofStatus(registrationId: string): Promise<StoryProofStatus> {
  try {
    const row = await proofRow(registrationId);
    return storyProofStatusOf(row ? rulesRow(row) : null);
  } catch (error) {
    console.error("[elemental story proof] status unavailable", error);
    return "none";
  }
}

/**
 * Whether any of these sign-ups (a team's members, or a solo sign-up alone)
 * has a proof staff approved for the event: the "unlock every style" rule.
 * Never throws: on any error (no table or no approved_at yet) it's false, so
 * nothing unlocks by mistake.
 */
export async function teamHasStoryProof(eventSlug: string, registrationIds: string[]): Promise<boolean> {
  const ids = [...new Set(registrationIds.filter(Boolean))];
  if (ids.length === 0) return false;
  try {
    const { data, error } = await createAdminClient()
      .from("hackathon_story_proofs")
      .select("registration_id, revoked_at, approved_at")
      .eq("event_slug", eventSlug)
      .in("registration_id", ids)
      .is("revoked_at", null)
      .not("approved_at", "is", null)
      .limit(1);
    if (error) throw error;
    return anyApprovedProof(
      (data ?? []).map((r) => ({
        registrationId: r.registration_id as string,
        revokedAt: (r.revoked_at as string | null) ?? null,
        approvedAt: (r.approved_at as string | null) ?? null,
      })),
      ids,
    );
  } catch (error) {
    console.error("[elemental story proof] team check unavailable", error);
    return false;
  }
}

/**
 * Store a new proof for a sign-up: upload the file (as the type its first
 * bytes say, checkStoryProofBytes), point the sign-up's one row at it
 * (waiting for staff again, even if it was revoked), then delete the file it
 * replaced. Two uploads at
 * once both land; the last row wins and the other file is left for the
 * cleanup script, which empties the event's folder.
 */
export async function saveStoryProof(
  eventSlug: string,
  registrationId: string,
  file: Blob,
  type: { ext: string; contentType: StoryProofImageType },
): Promise<void> {
  const db = createAdminClient();
  const current = await proofRow(registrationId);
  const path = storyProofPath(eventSlug, registrationId, type.ext, Date.now(), randomBytes(6).toString("hex"));

  const { error: uploadError } = await db.storage.from(STORY_PROOF_BUCKET).upload(path, file, { contentType: type.contentType, upsert: false });
  if (uploadError) throw uploadError;

  const row = storyProofUpsert({ eventSlug, registrationId, storagePath: path, uploadedAt: new Date().toISOString() });
  let { error } = await db.from("hackathon_story_proofs").upsert(row, { onConflict: "registration_id" });
  if (error && isMissingColumn(error)) {
    // Before the review migration: the row has no approved_at to clear, and nothing reads as approved anyway.
    const { approved_at: _a, approved_by: _b, ...older } = row;
    ({ error } = await db.from("hackathon_story_proofs").upsert(older, { onConflict: "registration_id" }));
  }
  if (error) {
    // The row didn't save: don't leave the new file behind.
    await db.storage.from(STORY_PROOF_BUCKET).remove([path]).catch(() => undefined);
    throw error;
  }

  const old = replacedProofPath(current ? { storagePath: current.storage_path } : null, path);
  if (old) {
    const { error: removeError } = await db.storage.from(STORY_PROOF_BUCKET).remove([old]);
    // The new proof is saved; a leftover file only waits for the cleanup script.
    if (removeError) console.error("[elemental story proof] could not delete the replaced file", removeError);
  }
}

/**
 * Staff approve a proof (approvePlan): only the screenshot they looked at
 * (seenUploadedAt), and only while it's pending. The team's styles unlock on
 * the next read. Approving again is safe.
 */
export async function approveStoryProof(id: string, adminUserId: string, seenUploadedAt: string): Promise<ApproveOutcome> {
  const db = createAdminClient();
  const read = async () => {
    const { data, error } = await db.from("hackathon_story_proofs").select("id, storage_path, uploaded_at, revoked_at, approved_at").eq("id", id).maybeSingle();
    if (error) throw error;
    return data
      ? {
          uploadedAt: data.uploaded_at as string,
          approvedAt: (data.approved_at as string | null) ?? null,
          revokedAt: (data.revoked_at as string | null) ?? null,
        }
      : null;
  };
  const plan = approvePlan(await read(), seenUploadedAt);
  if (plan.outcome !== "approve") return plan.outcome;

  const { data: done, error } = await db
    .from("hackathon_story_proofs")
    .update({ approved_at: new Date().toISOString(), approved_by: `admin:${adminUserId}` })
    .eq("id", id)
    .is("revoked_at", null)
    .is("approved_at", null)
    // Only the screenshot staff were looking at: a new upload in the same moment has another time.
    .eq("uploaded_at", seenUploadedAt)
    .select("id");
  if (error) throw error;
  if (done && done.length > 0) return "approved";

  // Someone else approved or rejected it, or the student uploaded a new screenshot, a moment ago.
  const again = approvePlan(await read(), seenUploadedAt);
  return again.outcome === "approve" ? "changed" : again.outcome;
}

/**
 * Staff reject a pending proof or revoke an approved one (revokePlan): its
 * file is deleted from the bucket straight away, then the row is marked
 * revoked, so the team's styles go back to what its devices unlock. With
 * seenUploadedAt, a screenshot uploaded after staff looked is left alone
 * ("changed"). If the delete fails this throws and nothing changes, so
 * pressing again is always safe.
 */
export async function revokeStoryProof(id: string, adminUserId: string, seenUploadedAt?: string): Promise<RevokeOutcome> {
  const db = createAdminClient();
  const { data, error } = await db.from("hackathon_story_proofs").select("id, storage_path, uploaded_at, revoked_at").eq("id", id).maybeSingle();
  if (error) throw error;
  const plan = revokePlan(
    data
      ? { storagePath: data.storage_path as string, uploadedAt: data.uploaded_at as string, revokedAt: (data.revoked_at as string | null) ?? null }
      : null,
    seenUploadedAt,
  );
  // Nothing to delete: no row, or a newer screenshot staff haven't seen.
  if (plan.deletePath === null) return plan.outcome;

  // Removing a file that is already gone is not an error, so this is safe to repeat.
  const { error: removeError } = await db.storage.from(STORY_PROOF_BUCKET).remove([plan.deletePath]);
  if (removeError) throw removeError;
  if (plan.outcome === "already_revoked") return "already_revoked";

  const { data: done, error: updateError } = await db
    .from("hackathon_story_proofs")
    .update({ revoked_at: new Date().toISOString(), revoked_by: `admin:${adminUserId}` })
    .eq("id", id)
    .is("revoked_at", null)
    // Only the screenshot staff were looking at: a new upload in the same moment has another path.
    .eq("storage_path", plan.deletePath)
    .select("id");
  if (updateError) throw updateError;
  if (done && done.length > 0) return "revoked";

  // Another staff member revoked it, or the student uploaded a new screenshot, a moment ago.
  const { data: now, error: againError } = await db.from("hackathon_story_proofs").select("revoked_at").eq("id", id).maybeSingle();
  if (againError) throw againError;
  if (!now) return "not_found";
  return now.revoked_at ? "already_revoked" : "changed";
}

/** A proof as the admin page shows it (staff only). */
export type AdminStoryProof = {
  id: string;
  registrationId: string;
  /** The sign-up's code (first 8 hex of its id). */
  code: string;
  /** Sent back with approve or reject, so staff act only on the screenshot they saw. */
  uploadedAt: string;
  /** pending (waiting for staff), unlocked (approved) or revoked. */
  status: Exclude<StoryProofStatus, "none">;
  approvedAt: string | null;
  approvedBy: string | null;
  revokedAt: string | null;
  revokedBy: string | null;
  /** Works for SIGNED_URL_SECONDS; null once revoked (the file is deleted) or if signing failed. */
  imageUrl: string | null;
  /** False before the 20261201232000 migration: approving can't be saved yet. */
  reviewable: boolean;
};

/** Every proof of the event, newest first, each with a short-lived signed thumbnail URL while it has a file (a revoked one's is deleted). */
export async function listStoryProofsForAdmin(eventSlug: string): Promise<AdminStoryProof[]> {
  const db = createAdminClient();
  let reviewable = true;
  const rows = await withReviewColumns(async (columns) => {
    reviewable = columns === PROOF_COLUMNS;
    const { data, error } = await db
      .from("hackathon_story_proofs")
      .select(columns)
      .eq("event_slug", eventSlug)
      .order("uploaded_at", { ascending: false })
      .limit(1000);
    if (error) throw error;
    return (data ?? []) as unknown as ProofDbRow[];
  });
  const signed = new Map<string, string>();
  const withImage = rows.filter((r) => proofHasImage({ revokedAt: r.revoked_at }));
  if (withImage.length > 0) {
    const { data: urls, error: signError } = await db.storage.from(STORY_PROOF_BUCKET).createSignedUrls(
      withImage.map((r) => r.storage_path),
      SIGNED_URL_SECONDS,
    );
    if (signError) console.error("[admin story proofs] could not sign thumbnails", signError);
    for (const u of urls ?? []) if (u.path && u.signedUrl) signed.set(u.path, u.signedUrl);
  }
  return rows.map((r) => ({
    id: r.id,
    registrationId: r.registration_id,
    code: shareCode(r.registration_id),
    uploadedAt: r.uploaded_at,
    status: storyProofStatusOf(rulesRow(r)) as AdminStoryProof["status"],
    approvedAt: r.approved_at ?? null,
    approvedBy: r.approved_by ?? null,
    revokedAt: r.revoked_at,
    revokedBy: r.revoked_by,
    imageUrl: proofHasImage({ revokedAt: r.revoked_at }) ? (signed.get(r.storage_path) ?? null) : null,
    reviewable,
  }));
}
