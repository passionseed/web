import "server-only";

import { generateParentLinkToken, sha256Hex } from "@/lib/seedstack/tokens";
import {
  RESEARCH_NOTICE_VERSION,
  memberReady,
  parentState,
  type MemberResearchRow,
  type ParentState,
} from "@/lib/hackathon/elemental/research";
import type { Phase } from "@/lib/hackathon/elemental/research-questionnaire";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Elemental parent sign-off, questionnaire answers and hand-ins. Every call
 * uses the service role: callers check the signed-in account (students) or
 * the emailed link (parents) first.
 */

const MEMBER_RESEARCH_COLUMNS =
  "id, position, nickname, full_name, age, parent_email, parent_email_sent_at, parent_consented_at, parent_declined_at, parent_withdrawn_at, parent_research_opt_in, student_research_opt_in, start_answered_at, end_answered_at";

export type ResearchMember = MemberResearchRow & {
  id: string;
  position: number;
  nickname: string | null;
  full_name: string;
  parent_email_sent_at: string | null;
  end_answered_at: string | null;
};

export type OwnedRegistration = {
  id: string;
  eventSlug: string;
  status: string;
  teamId: string | null;
  userId: string | null;
  members: ResearchMember[];
};

const TOKEN_RE = /^[0-9a-f]{32}$/;

/** A sign-up by its pay token, with each member's research columns. */
export async function getRegistrationForResearch(payToken: string): Promise<OwnedRegistration | null> {
  if (!TOKEN_RE.test(payToken)) return null;
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select(`id, event_slug, status, team_id, user_id, hackathon_event_registration_members(${MEMBER_RESEARCH_COLUMNS})`)
    .eq("pay_token", payToken)
    .maybeSingle();
  if (error) throw new Error(`research registration lookup failed: ${error.message}`);
  if (!data) return null;
  const members = [...((data.hackathon_event_registration_members ?? []) as ResearchMember[])].sort(
    (a, b) => a.position - b.position,
  );
  return {
    id: data.id,
    eventSlug: data.event_slug,
    status: data.status,
    teamId: data.team_id,
    userId: data.user_id,
    members,
  };
}

export type TeammateReadiness = { name: string; ready: boolean; parent: ParentState; answered: boolean };

/**
 * Every paid member of the team (or of this sign-up when alone): who is still
 * holding up the hand-in. First names only.
 */
export async function teamReadiness(teamId: string | null, registrationId: string): Promise<TeammateReadiness[]> {
  const db = createAdminClient();
  let query = db
    .from("hackathon_event_registrations")
    .select(`id, hackathon_event_registration_members(${MEMBER_RESEARCH_COLUMNS})`)
    .eq("status", "paid");
  query = teamId ? query.eq("team_id", teamId) : query.eq("id", registrationId);
  const { data, error } = await query;
  if (error) throw new Error(`team readiness lookup failed: ${error.message}`);
  return (data ?? []).flatMap((r) =>
    ((r.hackathon_event_registration_members ?? []) as ResearchMember[]).map((m) => ({
      name: (m.nickname || m.full_name || "").trim().split(/\s+/)[0] ?? "",
      ready: memberReady(m),
      parent: parentState(m),
      answered: Boolean(m.start_answered_at),
    })),
  );
}

/** The apply form is public, so cap how often one parent address is emailed. */
const MAX_EMAILS_PER_ADDRESS_PER_DAY = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function parentEmailsSentToday(address: string): Promise<number> {
  const { count, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .select("id", { count: "exact", head: true })
    .eq("parent_email", address)
    .gte("parent_email_sent_at", new Date(Date.now() - DAY_MS).toISOString());
  if (error) throw new Error(`parent email count failed: ${error.message}`);
  return count ?? 0;
}

export function parentEmailCapReached(sentToday: number): boolean {
  return sentToday >= MAX_EMAILS_PER_ADDRESS_PER_DAY;
}

/**
 * Sets the parent's address and a fresh link (an old link stops working).
 * Refused once the parent has agreed or withdrawn: those answers stand.
 * Returns the raw token for the email, or null when refused.
 */
export async function setParentLink(memberId: string, parentEmail: string): Promise<string | null> {
  const token = generateParentLinkToken();
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({ parent_email: parentEmail, parent_token_hash: sha256Hex(token), parent_email_sent_at: null })
    .eq("id", memberId)
    .is("parent_consented_at", null)
    .is("parent_withdrawn_at", null)
    .select("id");
  if (error) throw new Error(`parent link update failed: ${error.message}`);
  return (data?.length ?? 0) > 0 ? token : null;
}

export async function markParentEmailSent(memberId: string): Promise<void> {
  const { error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({ parent_email_sent_at: new Date().toISOString() })
    .eq("id", memberId);
  if (error) console.error("[elemental-parent] failed to record email sent:", error.message);
}

export type ParentTarget = ResearchMember & { registrationId: string; eventSlug: string; registrationStatus: string };

export async function findParentTarget(rawToken: string): Promise<ParentTarget | null> {
  if (typeof rawToken !== "string" || rawToken.length < 32 || rawToken.length > 100) return null;
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .select(`${MEMBER_RESEARCH_COLUMNS}, registration_id, hackathon_event_registrations(event_slug, status)`)
    .eq("parent_token_hash", sha256Hex(rawToken))
    .maybeSingle();
  if (error) throw new Error(`parent link lookup failed: ${error.message}`);
  if (!data) return null;
  const reg = data.hackathon_event_registrations as unknown as { event_slug: string; status: string } | null;
  if (!reg) return null;
  const { registration_id, hackathon_event_registrations: _reg, ...member } = data as typeof data & {
    registration_id: string;
  };
  return {
    ...(member as unknown as ResearchMember),
    registrationId: registration_id,
    eventSlug: reg.event_slug,
    registrationStatus: reg.status,
  };
}

export type ParentSignature = { parentName: string; relationship: string; ip: string | null; userAgent: string | null };

/**
 * Records the parent's answer with what they typed and where they answered
 * from, the evidence for an electronic signature. Open until they agree: a
 * parent who declined may change to agree; one who agreed withdraws instead.
 * False if the link is unusable or already agreed.
 */
export async function recordParentDecision(
  rawToken: string,
  { agree, researchOptIn }: { agree: boolean; researchOptIn: boolean },
  signature: ParentSignature,
): Promise<boolean> {
  const now = new Date().toISOString();
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({
      parent_signed_name: signature.parentName,
      parent_relationship: signature.relationship,
      parent_consented_at: agree ? now : null,
      parent_declined_at: agree ? null : now,
      parent_research_opt_in: agree ? researchOptIn : false,
      parent_consent_ip: signature.ip,
      parent_consent_user_agent: signature.userAgent,
      research_notice_version: RESEARCH_NOTICE_VERSION,
    })
    .eq("parent_token_hash", sha256Hex(rawToken))
    .is("parent_consented_at", null)
    .is("parent_withdrawn_at", null)
    .select("id");
  if (error) throw new Error(`parent decision failed: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

/**
 * Withdrawal also turns research off. It's recorded, not acted on: the seat
 * and Discord role are the team's call. The original signature stays as the
 * record of what was agreed until now.
 */
export async function withdrawParentConsent(rawToken: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({ parent_withdrawn_at: new Date().toISOString(), parent_research_opt_in: false })
    .eq("parent_token_hash", sha256Hex(rawToken))
    .not("parent_consented_at", "is", null)
    .is("parent_withdrawn_at", null)
    .select("id");
  if (error) throw new Error(`parent withdraw failed: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

/** The parent's research choice on its own, after they agreed. */
export async function setParentResearchChoice(rawToken: string, researchOptIn: boolean): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({ parent_research_opt_in: researchOptIn })
    .eq("parent_token_hash", sha256Hex(rawToken))
    .not("parent_consented_at", "is", null)
    .is("parent_withdrawn_at", null)
    .select("id");
  if (error) throw new Error(`parent research choice failed: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

/** Saves (or replaces) one phase's answers and stamps the member. */
export async function saveResponse(input: {
  eventSlug: string;
  registrationId: string;
  memberId: string;
  userId: string;
  phase: Phase;
  version: string;
  answers: Record<string, unknown>;
  /** Start phase only: the student's own research yes or no. */
  studentResearchOptIn?: boolean;
}): Promise<void> {
  const db = createAdminClient();
  const now = new Date().toISOString();
  const { error } = await db.from("hackathon_research_responses").upsert(
    {
      event_slug: input.eventSlug,
      registration_id: input.registrationId,
      member_id: input.memberId,
      user_id: input.userId,
      phase: input.phase,
      questionnaire_version: input.version,
      answers: input.answers,
      updated_at: now,
    },
    { onConflict: "member_id,phase" },
  );
  if (error) throw new Error(`research response save failed: ${error.message}`);

  const stamp: Record<string, unknown> =
    input.phase === "start" ? { start_answered_at: now } : { end_answered_at: now };
  if (input.studentResearchOptIn !== undefined) {
    stamp.student_research_opt_in = input.studentResearchOptIn;
    stamp.research_notice_version = RESEARCH_NOTICE_VERSION;
  }
  const { error: memberError } = await db
    .from("hackathon_event_registration_members")
    .update(stamp)
    .eq("id", input.memberId)
    .eq("registration_id", input.registrationId);
  if (memberError) throw new Error(`research member stamp failed: ${memberError.message}`);
}

/** The student's own research yes or no, changed after the start questionnaire. */
export async function setStudentResearchOptIn(memberId: string, optIn: boolean): Promise<void> {
  const { error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({ student_research_opt_in: optIn, research_notice_version: RESEARCH_NOTICE_VERSION })
    .eq("id", memberId)
    .not("start_answered_at", "is", null);
  if (error) throw new Error(`student research choice failed: ${error.message}`);
}

export type HandIn = {
  projectName: string;
  videoUrl: string;
  description: string;
  prototypeUrl: string | null;
  submittedAt: string;
  updatedAt: string;
};

export async function getHandIn(eventSlug: string, key: string): Promise<HandIn | null> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_handins")
    .select("project_name, video_url, description, prototype_url, submitted_at, updated_at")
    .eq("event_slug", eventSlug)
    .eq("team_key", key)
    .maybeSingle();
  if (error) throw new Error(`hand-in lookup failed: ${error.message}`);
  if (!data) return null;
  return {
    projectName: data.project_name,
    videoUrl: data.video_url,
    description: data.description,
    prototypeUrl: data.prototype_url,
    submittedAt: data.submitted_at,
    updatedAt: data.updated_at,
  };
}

/** One hand-in per team: a later save from any teammate replaces it. */
export async function saveHandIn(input: {
  eventSlug: string;
  key: string;
  teamId: string | null;
  registrationId: string;
  userId: string;
  projectName: string;
  videoUrl: string;
  description: string;
  prototypeUrl: string | null;
}): Promise<void> {
  const { error } = await createAdminClient()
    .from("hackathon_event_handins")
    .upsert(
      {
        event_slug: input.eventSlug,
        team_key: input.key,
        team_id: input.teamId,
        registration_id: input.registrationId,
        user_id: input.userId,
        project_name: input.projectName,
        video_url: input.videoUrl,
        description: input.description,
        prototype_url: input.prototypeUrl,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "event_slug,team_key" },
    );
  if (error) throw new Error(`hand-in save failed: ${error.message}`);
}
