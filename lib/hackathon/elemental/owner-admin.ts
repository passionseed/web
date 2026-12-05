import { b2 } from "@/lib/backblaze";
import { getMentorSummaries } from "@/lib/hackathon/mentor-db";

import { parseOwnerConfirmRecord, type OwnerConfirmRecord } from "./owner-confirm";
import { parseDigestRecordPath } from "./owner-digest-store";
import { isValidOrg } from "./owner-link";
import { PREFILL_DIR } from "./owner-prefill";
import { ownerUploadsOpen, parseOwnerOrgMeta, type OwnerOrgMeta } from "./owner-register";
import { isOwnerUploadKey } from "./owner-upload";

/**
 * The admin list of problem owners (/admin/hackathon/owners): every org with
 * a folder in the bucket, what they chose, whether the clip is in, and their
 * mentor state. Admin only: it includes contact emails.
 */

const VIDEO = /\.(mp4|mov|m4v|webm|3gp)$/i;

export type OwnerFolder = {
  org: string;
  uploads: number;
  videos: number;
  newestConfirmKey: string | null;
  hasMeta: boolean;
  /** Staff approved this self-registered org's uploads (_approved.json). */
  hasApproval: boolean;
  hasMentorLink: boolean;
  /** The owner picked a group Q&A (_qa.json, owner-qa-store.ts). */
  hasQa: boolean;
  /** Staff set a head start for the confirm form (_prefill/, owner-prefill.ts). */
  hasPrefill: boolean;
  lastActivity: string | null;
  /** Bangkok days a digest went to this owner (owner-digest-store.ts), oldest first. */
  digestDays: string[];
};

/** Groups the bucket listing under elemental-owners/ by org. Pure, for the tests. */
export function groupOwnerFolders(objects: { key: string; lastModified: Date | null }[]): OwnerFolder[] {
  const byOrg = new Map<string, OwnerFolder>();
  for (const o of objects) {
    const [root, org, ...rest] = o.key.split("/");
    if (root !== "elemental-owners" || !isValidOrg(org) || rest.length === 0) continue;
    const f = byOrg.get(org) ?? { org, uploads: 0, videos: 0, newestConfirmKey: null, hasMeta: false, hasApproval: false, hasMentorLink: false, hasQa: false, hasPrefill: false, lastActivity: null, digestDays: [] };
    byOrg.set(org, f);
    const rel = rest.join("/");
    // A digest is our activity, not the owner's: it never moves lastActivity.
    const digestDay = parseDigestRecordPath(rel);
    if (digestDay) {
      f.digestDays = [...f.digestDays, digestDay].sort();
      continue;
    }
    // So is a prefill: staff wrote it, so it never moves lastActivity and is never an upload.
    if (rel.startsWith(PREFILL_DIR)) {
      f.hasPrefill = true;
      continue;
    }
    const at = o.lastModified?.toISOString() ?? null;
    if (at && (!f.lastActivity || at > f.lastActivity)) f.lastActivity = at;
    if (rel === "_org.json") f.hasMeta = true;
    else if (rel === "_approved.json") f.hasApproval = true;
    else if (rel === "_mentor.json") f.hasMentorLink = true;
    else if (rel === "_qa.json") f.hasQa = true;
    else if (rel.startsWith("_confirm/") && rel.endsWith(".json")) {
      if (!f.newestConfirmKey || o.key.localeCompare(f.newestConfirmKey) > 0) f.newestConfirmKey = o.key;
    } else if (isOwnerUploadKey(org, o.key)) {
      f.uploads += 1;
      if (VIDEO.test(o.key)) f.videos += 1;
    }
  }
  return [...byOrg.values()].sort((a, b) => a.org.localeCompare(b.org));
}

export type OwnerAdminRow = {
  org: string;
  name: string;
  element: string | null;
  selfRegistered: boolean;
  /** Whether the org may upload: invited orgs always, self-registered ones once staff approve. */
  uploadsApproved: boolean;
  mentorOnly: boolean;
  contactName: string | null;
  contactTitle: string | null;
  email: string | null;
  /** A new email typed on the confirmation, not a login until its link is opened. */
  pendingEmail: string | null;
  confirmedAt: string | null;
  roles: OwnerConfirmRecord["roles"] | null;
  uploads: number;
  videos: number;
  mentor: { id: string; approved: boolean; openSlots: number; bookings: number } | null;
  /** The org's mentor profile id, even when its summary couldn't be read. */
  mentorId: string | null;
  lastActivity: string | null;
  digestDays: string[];
};

async function readJson(key: string): Promise<unknown> {
  const res = await fetch(b2.publicUrl(key), { cache: "no-store" });
  if (!res.ok) return null;
  return res.json().catch(() => null);
}

export async function loadOwnerAdminRows(): Promise<OwnerAdminRow[]> {
  const folders = groupOwnerFolders(await b2.listObjects("elemental-owners/"));
  const loaded = await Promise.all(
    folders.map(async (f) => {
      const [confirm, meta, link] = await Promise.all([
        f.newestConfirmKey ? readJson(f.newestConfirmKey).then(parseOwnerConfirmRecord) : null,
        f.hasMeta ? readJson(`elemental-owners/${f.org}/_org.json`).then(parseOwnerOrgMeta) : null,
        f.hasMentorLink ? (readJson(`elemental-owners/${f.org}/_mentor.json`) as Promise<{ mentorId?: unknown } | null>) : null,
      ]);
      const mentorId = typeof link?.mentorId === "string" ? link.mentorId : null;
      return { f, confirm: confirm as OwnerConfirmRecord | null, meta: meta as OwnerOrgMeta | null, mentorId };
    })
  );

  const ids = loaded.map((l) => l.mentorId).filter((id): id is string => Boolean(id));
  const summaries = await getMentorSummaries(ids).catch((error) => {
    console.error("[admin owners] mentor summaries failed", error instanceof Error ? error.message : error);
    return new Map<string, { approved: boolean; availabilityRows: number; bookings: number }>();
  });

  return loaded.map(({ f, confirm, meta, mentorId }) => {
    const s = mentorId ? summaries.get(mentorId) : undefined;
    return {
      org: f.org,
      name: confirm?.credit || meta?.name || f.org,
      element: confirm?.element ?? meta?.element ?? null,
      selfRegistered: Boolean(meta),
      uploadsApproved: ownerUploadsOpen({ selfRegistered: f.hasMeta, approved: f.hasApproval }),
      mentorOnly: meta?.mentorOnly ?? false,
      contactName: confirm?.name ?? null,
      contactTitle: confirm?.title || null,
      email: confirm?.email || null,
      pendingEmail: confirm?.pendingEmail ?? null,
      confirmedAt: confirm?.savedAt ?? null,
      roles: confirm?.roles ?? null,
      uploads: f.uploads,
      videos: f.videos,
      mentor: mentorId && s ? { id: mentorId, approved: s.approved, openSlots: s.availabilityRows, bookings: s.bookings } : null,
      mentorId,
      lastActivity: f.lastActivity,
      digestDays: f.digestDays,
    };
  });
}
