import "server-only";

import { sha256Hex } from "@/lib/seedstack/tokens";
import { SHARED_LINK, parentLinkToken } from "@/lib/hackathon/elemental/parent-link";
import { ADULT_AGE } from "@/lib/hackathon/elemental/registration";
import type { BeforeStartAdminReg } from "@/lib/hackathon/elemental/before-start-admin";
import type { AdminHandIn } from "@/lib/hackathon/elemental/hand-ins-admin";
import {
  OFFLINE_CONSENT_VIA,
  RESEARCH_NOTICE_VERSION,
  certificateAllowed,
  memberReady,
  parentLinkExpiry,
  parentLinkLive,
  parentState,
  soloSignUp,
  type MemberResearchRow,
  type OfflineConsentVia,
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
  "id, position, nickname, full_name, age, parent_email, parent_email_sent_at, parent_token_expires_at, parent_consented_at, parent_declined_at, parent_withdrawn_at, parent_research_opt_in, student_research_opt_in, start_answered_at, end_answered_at, parent_offline_consent_at";

export type ResearchMember = MemberResearchRow & {
  id: string;
  position: number;
  nickname: string | null;
  full_name: string;
  parent_email_sent_at: string | null;
  parent_token_expires_at: string | null;
  end_answered_at: string | null;
};

export type OwnedRegistration = {
  id: string;
  eventSlug: string;
  status: string;
  teamId: string | null;
  userId: string | null;
  /** The Discord linked to the sign-up, which may sit on a second account (#455). */
  discordUserId: string | null;
  /** How many people the sign-up is for: 1 is the simple path (research.ts, soloSignUp). */
  memberCount: number;
  contactEmail: string | null;
  members: ResearchMember[];
};

const TOKEN_RE = /^[0-9a-f]{32}$/;

/** A sign-up by its pay token, with each member's research columns. */
export async function getRegistrationForResearch(payToken: string): Promise<OwnedRegistration | null> {
  if (!TOKEN_RE.test(payToken)) return null;
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select(
      `id, event_slug, status, team_id, user_id, discord_user_id, member_count, contact_email, hackathon_event_registration_members(${MEMBER_RESEARCH_COLUMNS})`,
    )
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
    discordUserId: data.discord_user_id ?? null,
    memberCount: data.member_count,
    contactEmail: data.contact_email ? String(data.contact_email).trim().toLowerCase() : null,
    members,
  };
}

export type TeammateReadiness = {
  name: string;
  ready: boolean;
  /** False while a member under 20 has no parent's yes: no certificate until then. */
  certificate: boolean;
  parent: ParentState;
  answered: boolean;
  /** False for a member of a group sign-up, who can't answer for themselves (research.ts, soloSignUp). */
  needsAnswers: boolean;
};

/**
 * Every paid member of the team (or of this sign-up when alone): who is still
 * holding up the hand-in. First names only.
 */
export async function teamReadiness(teamId: string | null, registrationId: string): Promise<TeammateReadiness[]> {
  const db = createAdminClient();
  let query = db
    .from("hackathon_event_registrations")
    .select(`id, member_count, hackathon_event_registration_members(${MEMBER_RESEARCH_COLUMNS})`)
    .eq("status", "paid");
  query = teamId ? query.eq("team_id", teamId) : query.eq("id", registrationId);
  const { data, error } = await query;
  if (error) throw new Error(`team readiness lookup failed: ${error.message}`);
  return (data ?? []).flatMap((r) => {
    const members = (r.hackathon_event_registration_members ?? []) as ResearchMember[];
    const solo = soloSignUp({ memberCount: r.member_count as number, members });
    return members.map((m) => ({
      name: (m.nickname || m.full_name || "").trim().split(/\s+/)[0] ?? "",
      ready: memberReady(m, solo),
      certificate: certificateAllowed(parentState(m)),
      parent: parentState(m),
      answered: Boolean(m.start_answered_at),
      needsAnswers: solo,
    }));
  });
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

type MemberWrite = ReturnType<ReturnType<ReturnType<typeof createAdminClient>["from"]>["update"]>;

/**
 * Applies a parent write only while no yes stands: never answered, declined,
 * or withdrew (a withdrawal keeps parent_consented_at). True when a row
 * changed. Two updates, never one .or(): PostgREST applies an or= filter a
 * second time to the rows an update returns, after the change, so it fails
 * on select("id") and would hide a row the update just changed. That broke
 * every parent link and answer on 2026-12-05 (#566). The second update runs
 * only when the first changed nothing.
 */
async function updateWhileOpen(
  patch: Record<string, unknown>,
  scope: (query: MemberWrite) => MemberWrite,
  failure: string,
): Promise<boolean> {
  const branches = [
    (q: MemberWrite) => q.is("parent_consented_at", null),
    (q: MemberWrite) => q.not("parent_withdrawn_at", "is", null),
  ];
  for (const open of branches) {
    const query = scope(createAdminClient().from("hackathon_event_registration_members").update(patch));
    const { data, error } = await open(query).select("id");
    if (error) throw new Error(`${failure}: ${error.message}`);
    if ((data?.length ?? 0) > 0) return true;
  }
  return false;
}

/**
 * Sets the parent's address and its link, which works for PARENT_LINK_DAYS.
 * The link is a permalink (parent-link.ts): sending again to the same address
 * gives the same link and only moves its expiry, so an email the parent
 * already has keeps working. Refused while the parent's yes stands. After a
 * withdrawal it is allowed, so a parent who withdrew by mistake can answer
 * again (Big, 2026-12-05); the withdrawal stands until they do, and
 * sendParentLink keeps the address the same. Returns the raw token for the
 * email and when it expires, or null when refused.
 */
export async function setParentLink(
  memberId: string,
  parentEmail: string,
): Promise<{ token: string; expiresAt: string } | null> {
  const token = parentLinkToken(memberId, parentEmail);
  const expiresAt = parentLinkExpiry().toISOString();
  const changed = await updateWhileOpen(
    {
      parent_email: parentEmail,
      parent_token_hash: sha256Hex(token),
      parent_token_expires_at: expiresAt,
      parent_email_sent_at: null,
    },
    (q) => q.eq("id", memberId),
    "parent link update failed",
  );
  return changed ? { token, expiresAt } : null;
}

/**
 * The parent link the student opens or shares themselves, with no email (Big,
 * 2026-12-10). With an address on file it is that address's permalink, the
 * same link any email carried; without one it is the member's own shared
 * permalink (parent-link.ts, SHARED_LINK). Either way the address column is
 * left alone and only the expiry moves. Null while the parent's yes stands.
 */
export async function openSharedParentLink(
  memberId: string,
  parentEmail: string | null,
): Promise<{ token: string; expiresAt: string } | null> {
  const token = parentLinkToken(memberId, parentEmail?.trim() || SHARED_LINK);
  const expiresAt = parentLinkExpiry().toISOString();
  const changed = await updateWhileOpen(
    { parent_token_hash: sha256Hex(token), parent_token_expires_at: expiresAt },
    (q) => q.eq("id", memberId),
    "parent share link update failed",
  );
  return changed ? { token, expiresAt } : null;
}

export async function markParentEmailSent(memberId: string): Promise<void> {
  const { error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({ parent_email_sent_at: new Date().toISOString() })
    .eq("id", memberId);
  if (error) console.error("[elemental-parent] failed to record email sent:", error.message);
}

export type ParentTarget = ResearchMember & {
  /** The parent's name as given at sign-up: the parent page signs with it unless they change it. */
  parent_name: string | null;
  registrationId: string;
  eventSlug: string;
  registrationStatus: string;
  /** Where the "your parent answered" notice goes (security review of #451). */
  contactEmail: string | null;
};

function plausibleToken(rawToken: unknown): rawToken is string {
  return typeof rawToken === "string" && rawToken.length >= 32 && rawToken.length <= 100;
}

/** The member a live parent link points to. Null when the link is unknown, replaced or expired. */
export async function findParentTarget(rawToken: string): Promise<ParentTarget | null> {
  if (!plausibleToken(rawToken)) return null;
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .select(`${MEMBER_RESEARCH_COLUMNS}, parent_name, registration_id, hackathon_event_registrations(event_slug, status, contact_email)`)
    .eq("parent_token_hash", sha256Hex(rawToken))
    .gt("parent_token_expires_at", new Date().toISOString())
    .maybeSingle();
  if (error) throw new Error(`parent link lookup failed: ${error.message}`);
  if (!data) return null;
  const reg = data.hackathon_event_registrations as unknown as {
    event_slug: string;
    status: string;
    contact_email: string | null;
  } | null;
  if (!reg) return null;
  const { registration_id, hackathon_event_registrations: _reg, ...member } = data as typeof data & {
    registration_id: string;
  };
  return {
    ...(member as unknown as ResearchMember & { parent_name: string | null }),
    registrationId: registration_id,
    eventSlug: reg.event_slug,
    registrationStatus: reg.status,
    contactEmail: reg.contact_email ? String(reg.contact_email).trim().toLowerCase() : null,
  };
}

/** relationship: optional on the one-tap page (Big, 2026-12-01), so null when the parent didn't say. */
export type ParentSignature = { parentName: string; relationship: string | null; ip: string | null; userAgent: string | null };

/**
 * Records the parent's answer with the name they signed with and where they
 * answered from, the evidence for an electronic signature. researchOptIn is
 * null when the parent agreed without answering the optional research
 * question; only true ever counts (research.ts, researchCounts). Open until
 * they agree: a parent who declined may change to agree; one who agreed
 * withdraws instead; one who withdrew may answer again, and that answer
 * replaces the withdrawal. False if the link is unusable or already agreed.
 */
export async function recordParentDecision(
  rawToken: string,
  { agree, researchOptIn }: { agree: boolean; researchOptIn: boolean | null },
  signature: ParentSignature,
): Promise<boolean> {
  if (!plausibleToken(rawToken)) return false;
  const now = new Date().toISOString();
  return updateWhileOpen(
    {
      parent_signed_name: signature.parentName,
      parent_relationship: signature.relationship,
      parent_consented_at: agree ? now : null,
      parent_declined_at: agree ? null : now,
      parent_withdrawn_at: null,
      parent_research_opt_in: agree ? researchOptIn : false,
      parent_consent_ip: signature.ip,
      parent_consent_user_agent: signature.userAgent,
      research_notice_version: RESEARCH_NOTICE_VERSION,
    },
    (q) => q.eq("parent_token_hash", sha256Hex(rawToken)).gt("parent_token_expires_at", now),
    "parent decision failed",
  );
}

/**
 * Withdrawal also turns research off. It's recorded, not acted on: the seat
 * and Discord role are the team's call. The original signature stays as the
 * record of what was agreed until now.
 */
export async function withdrawParentConsent(rawToken: string): Promise<boolean> {
  if (!plausibleToken(rawToken)) return false;
  const now = new Date().toISOString();
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({ parent_withdrawn_at: now, parent_research_opt_in: false })
    .eq("parent_token_hash", sha256Hex(rawToken))
    .gt("parent_token_expires_at", now)
    .not("parent_consented_at", "is", null)
    .is("parent_withdrawn_at", null)
    .select("id");
  if (error) throw new Error(`parent withdraw failed: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

/** The parent's research choice on its own, after they agreed. */
export async function setParentResearchChoice(rawToken: string, researchOptIn: boolean): Promise<boolean> {
  if (!plausibleToken(rawToken)) return false;
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({ parent_research_opt_in: researchOptIn })
    .eq("parent_token_hash", sha256Hex(rawToken))
    .gt("parent_token_expires_at", new Date().toISOString())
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
  projectNameEn: string | null;
  element: string | null;
  problemTh: string | null;
  problemEn: string | null;
  /** The Thai solution: what it does and for whom. */
  description: string;
  solutionEn: string | null;
  videoUrl: string;
  prototypeUrl: string | null;
  coverImageUrl: string | null;
  screenshotUrls: string[];
  submittedAt: string;
  updatedAt: string;
};

const HANDIN_COLUMNS =
  "project_name, project_name_en, element, problem_th, problem_en, description, solution_en, video_url, prototype_url, cover_image_url, screenshot_urls, submitted_at, updated_at";

export async function getHandIn(eventSlug: string, key: string): Promise<HandIn | null> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_handins")
    .select(HANDIN_COLUMNS)
    .eq("event_slug", eventSlug)
    .eq("team_key", key)
    .maybeSingle();
  if (error) throw new Error(`hand-in lookup failed: ${error.message}`);
  if (!data) return null;
  return {
    projectName: data.project_name,
    projectNameEn: data.project_name_en ?? null,
    element: data.element ?? null,
    problemTh: data.problem_th ?? null,
    problemEn: data.problem_en ?? null,
    description: data.description,
    solutionEn: data.solution_en ?? null,
    videoUrl: data.video_url,
    prototypeUrl: data.prototype_url,
    coverImageUrl: data.cover_image_url ?? null,
    screenshotUrls: Array.isArray(data.screenshot_urls) ? data.screenshot_urls : [],
    submittedAt: data.submitted_at,
    updatedAt: data.updated_at,
  };
}

/**
 * One hand-in per team: a later save from any teammate replaces it. A saved
 * entry goes straight into the public gallery (Angpao, 2026-12-13: no staff
 * check first, so every certificate carries the QR to its team's page). Staff
 * can still hide one (setHandInPublished).
 */
export async function saveHandIn(input: {
  eventSlug: string;
  key: string;
  teamId: string | null;
  registrationId: string;
  userId: string;
  projectName: string;
  projectNameEn: string | null;
  element: string;
  problemTh: string;
  problemEn: string | null;
  description: string;
  solutionEn: string | null;
  videoUrl: string;
  videoKey: string | null;
  prototypeUrl: string | null;
  coverImageUrl: string | null;
  screenshotUrls: string[];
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
        project_name_en: input.projectNameEn,
        element: input.element,
        problem_th: input.problemTh,
        problem_en: input.problemEn,
        description: input.description,
        solution_en: input.solutionEn,
        video_url: input.videoUrl,
        ...(input.videoKey ? { video_key: input.videoKey } : {}),
        prototype_url: input.prototypeUrl,
        cover_image_url: input.coverImageUrl,
        screenshot_urls: input.screenshotUrls,
        is_published: true,
        published_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
      { onConflict: "event_slug,team_key" },
    );
  if (error) throw new Error(`hand-in save failed: ${error.message}`);
}

/**
 * Staff view (/admin/hackathon/before-start): every paid sign-up and where
 * each member is on the two steps before the hand-in. Reads no answers and no
 * research choices, and returns no parent email, only whether a link went out.
 */
const ADMIN_MEMBER_COLUMNS =
  "id, position, nickname, full_name, age, parent_email, parent_email_sent_at, parent_token_expires_at, parent_consented_at, parent_declined_at, parent_withdrawn_at, start_answered_at, parent_offline_consent_at, parent_offline_consent_via, parent_offline_consent_note, parent_offline_consent_by";

type AdminMemberRow = {
  id: string;
  position: number;
  nickname: string | null;
  full_name: string;
  age: number;
  parent_email: string | null;
  parent_email_sent_at: string | null;
  parent_token_expires_at: string | null;
  parent_consented_at: string | null;
  parent_declined_at: string | null;
  parent_withdrawn_at: string | null;
  start_answered_at: string | null;
  parent_offline_consent_at: string | null;
  parent_offline_consent_via: string | null;
  parent_offline_consent_note: string | null;
  parent_offline_consent_by: string | null;
};

function offlineVia(v: string | null): OfflineConsentVia | null {
  return (OFFLINE_CONSENT_VIA as readonly string[]).includes(v ?? "") ? (v as OfflineConsentVia) : null;
}

/** Account names (staff for offline sign-offs, students for hand-ins): full name, else username. */
async function staffNames(ids: string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  if (ids.length === 0) return names;
  const { data, error } = await createAdminClient().from("profiles").select("id, full_name, username").in("id", ids);
  // A missing name shouldn't hide the page: the row still shows when and why.
  if (error) {
    console.error("[admin/before-start] staff name lookup failed:", error.message);
    return names;
  }
  for (const p of data ?? []) {
    const name = (p.full_name as string | null)?.trim() || (p.username as string | null)?.trim();
    if (name) names.set(p.id as string, name);
  }
  return names;
}

export async function listBeforeStartForAdmin(
  eventSlug: string,
  now: Date = new Date(),
): Promise<{ regs: BeforeStartAdminReg[]; handIns: number }> {
  const db = createAdminClient();
  const [regsResult, handInsResult] = await Promise.all([
    db
      .from("hackathon_event_registrations")
      .select(`id, team_id, team_name, paid_at, linked_at, member_count, hackathon_event_registration_members(${ADMIN_MEMBER_COLUMNS})`)
      .eq("event_slug", eventSlug)
      .eq("status", "paid"),
    db.from("hackathon_event_handins").select("id", { count: "exact", head: true }).eq("event_slug", eventSlug),
  ]);
  if (regsResult.error) throw new Error(`before-start admin lookup failed: ${regsResult.error.message}`);
  if (handInsResult.error) throw new Error(`hand-in count failed: ${handInsResult.error.message}`);
  const memberRows = (regsResult.data ?? []).flatMap(
    (r) => (r.hackathon_event_registration_members ?? []) as AdminMemberRow[],
  );
  const names = await staffNames([
    ...new Set(memberRows.map((m) => m.parent_offline_consent_by).filter((id): id is string => Boolean(id))),
  ]);
  const regs = (regsResult.data ?? []).map((r) => ({
    id: r.id as string,
    teamId: (r.team_id as string | null) ?? null,
    teamName: (r.team_name as string | null) ?? null,
    paidAt: (r.paid_at as string | null) ?? null,
    linkedAt: (r.linked_at as string | null) ?? null,
    solo: soloSignUp({
      memberCount: r.member_count as number,
      members: (r.hackathon_event_registration_members ?? []) as AdminMemberRow[],
    }),
    members: [...((r.hackathon_event_registration_members ?? []) as AdminMemberRow[])]
      .sort((a, b) => a.position - b.position)
      .map((m) => ({
        id: m.id,
        name: (m.nickname || m.full_name || "").trim().split(/\s+/)[0] ?? "",
        parent: parentState(m),
        parentLinkLive: parentLinkLive(m.parent_token_expires_at, now),
        parentEmailedAt: m.parent_email_sent_at,
        parentDecidedAt: m.parent_withdrawn_at ?? m.parent_declined_at,
        answered: Boolean(m.start_answered_at),
        offline: m.parent_offline_consent_at
          ? {
              at: m.parent_offline_consent_at,
              via: offlineVia(m.parent_offline_consent_via),
              note: m.parent_offline_consent_note,
              by: m.parent_offline_consent_by ? (names.get(m.parent_offline_consent_by) ?? null) : null,
            }
          : null,
      })),
  }));
  return { regs, handIns: handInsResult.count ?? 0 };
}

type HandInRowDb = {
  id: string;
  is_published: boolean | null;
  team_key: string;
  team_id: string | null;
  user_id: string | null;
  project_name: string;
  video_url: string;
  description: string;
  prototype_url: string | null;
  submitted_at: string;
  updated_at: string;
};

/**
 * Staff view (/admin/hackathon/hand-ins): every hand-in of the event with the
 * submitter's name, and the Discord /handin clips (elemental_teams.handin_url)
 * by hackathon team id. A missing bot table only hides the clips.
 */
export async function listHandInsForAdmin(
  eventSlug: string,
): Promise<{ handIns: AdminHandIn[]; botClips: Map<string, string> }> {
  const db = createAdminClient();
  const [handInsResult, clipsResult] = await Promise.all([
    db
      .from("hackathon_event_handins")
      .select("id, team_key, team_id, user_id, project_name, video_url, description, prototype_url, is_published, submitted_at, updated_at")
      .eq("event_slug", eventSlug)
      .order("updated_at", { ascending: false })
      .range(0, 999),
    db
      .from("elemental_teams")
      .select("hackathon_team_id, handin_url")
      .eq("edition", eventSlug)
      .neq("status", "archived")
      .not("handin_url", "is", null)
      .range(0, 999),
  ]);
  if (handInsResult.error) throw new Error(`hand-in list failed: ${handInsResult.error.message}`);
  const botClips = new Map<string, string>();
  if (clipsResult.error) {
    console.error("[admin/hand-ins] bot clips lookup failed:", clipsResult.error.message);
  } else {
    for (const r of clipsResult.data ?? []) {
      if (r.hackathon_team_id && r.handin_url) botClips.set(r.hackathon_team_id as string, r.handin_url as string);
    }
  }
  const rows = (handInsResult.data ?? []) as HandInRowDb[];
  const names = await staffNames([...new Set(rows.map((r) => r.user_id).filter((id): id is string => Boolean(id)))]);
  return {
    handIns: rows.map((r) => ({
      id: r.id,
      isPublished: r.is_published === true,
      teamKey: r.team_key,
      teamId: r.team_id,
      projectName: r.project_name,
      videoUrl: r.video_url,
      description: r.description,
      prototypeUrl: r.prototype_url,
      submittedAt: r.submitted_at,
      updatedAt: r.updated_at,
      submittedBy: r.user_id ? (names.get(r.user_id) ?? null) : null,
    })),
    botClips,
  };
}

/**
 * Staff record a parent's sign-off that came by LINE or on paper (from
 * /admin/hackathon/before-start). Compare-and-set: only for a member under
 * 20 whose parent hasn't answered on the link and who has no such record
 * yet, so it never overrides a decline or a withdrawal and never touches the
 * research choices. False when the member isn't in that state.
 */
export async function recordOfflineParentConsent(input: {
  memberId: string;
  via: OfflineConsentVia;
  note: string;
  staffUserId: string;
}): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({
      parent_offline_consent_at: new Date().toISOString(),
      parent_offline_consent_via: input.via,
      parent_offline_consent_note: input.note,
      parent_offline_consent_by: input.staffUserId,
    })
    .eq("id", input.memberId)
    .lt("age", ADULT_AGE)
    .is("parent_consented_at", null)
    .is("parent_declined_at", null)
    .is("parent_withdrawn_at", null)
    .is("parent_offline_consent_at", null)
    .select("id");
  if (error) throw new Error(`offline parent consent failed: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

/**
 * Undoes a LINE or paper sign-off: recorded by mistake, or the parent took it
 * back. The team's hand-in locks again until the parent signs.
 */
export async function clearOfflineParentConsent(memberId: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registration_members")
    .update({
      parent_offline_consent_at: null,
      parent_offline_consent_via: null,
      parent_offline_consent_note: null,
      parent_offline_consent_by: null,
    })
    .eq("id", memberId)
    .not("parent_offline_consent_at", "is", null)
    .select("id");
  if (error) throw new Error(`offline parent consent undo failed: ${error.message}`);
  return (data?.length ?? 0) > 0;
}

/**
 * Staff show or hide a hand-in in the public gallery
 * (/hackathon/elemental/gallery). A team's next save shows it again.
 */
export async function setHandInPublished(id: string, published: boolean): Promise<void> {
  const { error } = await createAdminClient()
    .from("hackathon_event_handins")
    .update({ is_published: published, published_at: published ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw new Error(`hand-in publish failed: ${error.message}`);
}
