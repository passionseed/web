import "server-only";

import type { User } from "@supabase/supabase-js";

import { isElementKey } from "@/lib/elemental/core/elements";
import type { ElementKey } from "@/components/hackathon/elemental/media";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import {
  FEEDBACK_FORM_VERSION,
  type Answers,
  type CertificateGate,
  type CertificatePageState,
  type FeedbackRecord,
} from "@/lib/hackathon/elemental/feedback";
import { certificateKindFor, certificatePrize } from "@/lib/hackathon/elemental/certificate-awards";
import { certificateAllowed, parentState, teamKey } from "@/lib/hackathon/elemental/research";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";
import { getHandIn, getRegistrationForResearch } from "@/lib/supabase/hackathon-research";
import { loadIslandTeam, loadWebTeamElement, teamElementNow } from "@/lib/supabase/elemental-team-element";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * The Elemental feedback form and certificate (HAC-128). Every call uses the
 * service role; callers pass the signed-in account, and the sign-up is found
 * from it the same way the home finds it (user id, or its Discord).
 */

const TABLE = "hackathon_event_feedback";
/** The bot's edition key for this event (elemental_teams, elemental_demo_day_invites). */
const EDITION = "elemental-2026";
const COLUMNS = "answers, step, certificate_name, certificate_name_en, submitted_at, updated_at";

/** The signed-in student's sign-up, with what the certificate needs. Null when there is no paid sign-up. */
export type CertificateOwner = {
  registrationId: string;
  userId: string;
  state: CertificatePageState;
  /** The team's hand-in, when staff approved it for the public gallery (its QR goes on the certificate). */
  galleryId: string | null;
};

type Row = { answers: unknown; step: number; certificate_name: string | null; certificate_name_en: string | null; submitted_at: string | null; updated_at: string | null };

function toRecord(row: Row | null): FeedbackRecord | null {
  if (!row) return null;
  const answers = row.answers && typeof row.answers === "object" && !Array.isArray(row.answers) ? (row.answers as Answers) : {};
  return { answers, step: row.step ?? 0, certificateName: row.certificate_name, certificateNameEn: row.certificate_name_en ?? null, submittedAt: row.submitted_at, updatedAt: row.updated_at };
}

async function readFeedback(registrationId: string): Promise<FeedbackRecord | null> {
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .select(COLUMNS)
    .eq("event_slug", ELEMENTAL.slug)
    .eq("registration_id", registrationId)
    .maybeSingle();
  if (error) throw new Error(`feedback read failed: ${error.code ?? "error"}`);
  return toRecord(data as Row | null);
}

async function teamName(teamId: string | null): Promise<string | null> {
  if (!teamId) return null;
  const { data, error } = await createAdminClient().from("hackathon_event_teams").select("name").eq("id", teamId).maybeSingle();
  if (error) throw new Error(`team name failed: ${error.code ?? "error"}`);
  const name = (data as { name: string | null } | null)?.name?.trim();
  return name || null;
}

/** The id of the team's hand-in when it is in the public gallery (staff approved it), or null. */
async function publishedHandInId(key: string): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_handins")
    .select("id")
    .eq("event_slug", ELEMENTAL.slug)
    .eq("team_key", key)
    .eq("is_published", true)
    .maybeSingle();
  if (error) throw new Error(`gallery lookup failed: ${error.code ?? "error"}`);
  return (data as { id: string } | null)?.id ?? null;
}

/** True when the team has a live invite to Demo Day, the onsite day (its finalist certificate). */
async function invitedToDemoDay(teamId: string | null): Promise<boolean> {
  if (!teamId) return false;
  const db = createAdminClient();
  const team = await db.from("elemental_teams").select("id").eq("edition", EDITION).eq("hackathon_team_id", teamId).maybeSingle();
  if (team.error) throw new Error(`certificate team lookup failed: ${team.error.code ?? "error"}`);
  const id = (team.data as { id: string } | null)?.id;
  if (!id) return false;
  const invite = await db.from("elemental_demo_day_invites").select("id").eq("edition", EDITION).eq("team_id", id).is("revoked_at", null).limit(1);
  if (invite.error) throw new Error(`certificate invite lookup failed: ${invite.error.code ?? "error"}`);
  return (invite.data ?? []).length > 0;
}

/** The hand-in's track first (the team picked it when handing in), then the team's element now. Null when none. */
async function teamElement(teamId: string | null, handInElement: string | null): Promise<ElementKey | null> {
  if (isElementKey(handInElement)) return handInElement;
  if (!teamId) return null;
  try {
    const [island, web] = await Promise.all([loadIslandTeam(teamId), loadWebTeamElement(teamId)]);
    return teamElementNow(island, web);
  } catch {
    return null;
  }
}

/**
 * Everything the certificate page needs for this account, or null when it has
 * no paid Elemental sign-up. The gate follows two rules: the team must have
 * handed in its project for the gallery (Big, 2026-12-13; submitted is
 * enough, staff approval for the public gallery is not needed), and a student
 * under 20 needs a parent's yes (research.ts certificateAllowed).
 */
export async function loadCertificateOwner(user: User): Promise<CertificateOwner | null> {
  const token = await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null);
  if (!token) return null;
  const reg = await getRegistrationForResearch(token);
  if (!reg || reg.status !== "paid" || reg.eventSlug !== ELEMENTAL.slug) return null;
  const member = reg.members[0] ?? null;
  const key = teamKey(reg.teamId, reg.id);
  const [handIn, feedback, name, galleryId, invited] = await Promise.all([
    getHandIn(ELEMENTAL.slug, key),
    readFeedback(reg.id),
    teamName(reg.teamId),
    publishedHandInId(key),
    // A prize is known from the team alone, so only the other teams are looked up.
    certificatePrize(reg.teamId) ? false : invitedToDemoDay(reg.teamId),
  ]);
  const element = await teamElement(reg.teamId, handIn?.element ?? null);
  let gate: CertificateGate = "open";
  if (!handIn) gate = "no_handin";
  else if (!member || !certificateAllowed(parentState(member))) gate = "parent";
  return {
    registrationId: reg.id,
    userId: user.id,
    galleryId,
    state: {
      gate,
      handInHref: gate === "no_handin" ? `/hackathon/join/${token}/hand-in` : null,
      galleryQr: Boolean(galleryId),
      facts: { suggestedName: member?.full_name?.trim() || member?.nickname?.trim() || "", teamName: name, element, kind: certificateKindFor(reg.teamId, invited) },
      feedback,
    },
  };
}

/** Saves the answers so far. Never touches a submitted form's answers. */
export async function saveFeedbackDraft(owner: CertificateOwner, step: number, answers: Answers): Promise<FeedbackRecord | null> {
  const db = createAdminClient();
  const patch = { user_id: owner.userId, form_version: FEEDBACK_FORM_VERSION, answers, step, updated_at: new Date().toISOString() };
  // Only a draft is updated: a stale tab can't overwrite answers already submitted.
  const updated = await db
    .from(TABLE)
    .update(patch)
    .eq("event_slug", ELEMENTAL.slug)
    .eq("registration_id", owner.registrationId)
    .is("submitted_at", null)
    .select(COLUMNS)
    .maybeSingle();
  if (updated.error) throw new Error(`feedback draft failed: ${updated.error.code ?? "error"}`);
  if (updated.data) return toRecord(updated.data as Row);
  const inserted = await db
    .from(TABLE)
    .upsert({ event_slug: ELEMENTAL.slug, registration_id: owner.registrationId, ...patch }, { onConflict: "event_slug,registration_id", ignoreDuplicates: true })
    .select(COLUMNS)
    .maybeSingle();
  if (inserted.error) throw new Error(`feedback draft insert failed: ${inserted.error.code ?? "error"}`);
  return toRecord(inserted.data as Row | null) ?? (await readFeedback(owner.registrationId));
}

/**
 * Submits the form with the name for the certificate. Submitting twice keeps
 * the first answers and only updates the name.
 */
export async function submitFeedback(owner: CertificateOwner, answers: Answers, certificateName: string): Promise<FeedbackRecord> {
  if (owner.state.feedback?.submittedAt) return renameCertificate(owner, certificateName);
  const now = new Date().toISOString();
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .upsert(
      {
        event_slug: ELEMENTAL.slug,
        registration_id: owner.registrationId,
        user_id: owner.userId,
        form_version: FEEDBACK_FORM_VERSION,
        answers,
        step: 4,
        certificate_name: certificateName,
        submitted_at: now,
        updated_at: now,
      },
      { onConflict: "event_slug,registration_id" },
    )
    .select(COLUMNS)
    .single();
  if (error || !data) throw new Error(`feedback submit failed: ${error?.code ?? "error"}`);
  return toRecord(data as Row)!;
}

/** Changes the name on the certificate, after the form is submitted. */
export async function renameCertificate(owner: CertificateOwner, certificateName: string): Promise<FeedbackRecord> {
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .update({ certificate_name: certificateName, updated_at: new Date().toISOString() })
    .eq("event_slug", ELEMENTAL.slug)
    .eq("registration_id", owner.registrationId)
    .not("submitted_at", "is", null)
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw new Error(`certificate rename failed: ${error.code ?? "error"}`);
  if (!data) throw new Error("certificate rename failed: not submitted");
  return toRecord(data as Row)!;
}

/** Sets the name for the English certificate, after the form is submitted. */
export async function renameCertificateEn(owner: CertificateOwner, certificateNameEn: string): Promise<FeedbackRecord> {
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .update({ certificate_name_en: certificateNameEn, updated_at: new Date().toISOString() })
    .eq("event_slug", ELEMENTAL.slug)
    .eq("registration_id", owner.registrationId)
    .not("submitted_at", "is", null)
    .select(COLUMNS)
    .maybeSingle();
  if (error) throw new Error(`certificate rename failed: ${error.code ?? "error"}`);
  if (!data) throw new Error("certificate rename failed: not submitted");
  return toRecord(data as Row)!;
}

/** Every submitted form's answers, for the staff totals. Only answers: no ids, names or accounts leave this function. */
export async function listSubmittedAnswers(): Promise<{ answers: Answers[]; drafts: number }> {
  const db = createAdminClient();
  const [submitted, drafts] = await Promise.all([
    db.from(TABLE).select("answers").eq("event_slug", ELEMENTAL.slug).not("submitted_at", "is", null).range(0, 1999),
    db.from(TABLE).select("id", { count: "exact", head: true }).eq("event_slug", ELEMENTAL.slug).is("submitted_at", null),
  ]);
  if (submitted.error) throw new Error(`feedback totals failed: ${submitted.error.code ?? "error"}`);
  if (drafts.error) throw new Error(`feedback drafts count failed: ${drafts.error.code ?? "error"}`);
  return {
    answers: ((submitted.data ?? []) as { answers: unknown }[]).map((r) => (r.answers && typeof r.answers === "object" ? (r.answers as Answers) : {})),
    drafts: drafts.count ?? 0,
  };
}
