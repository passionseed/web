import { createAdminClient } from "@/utils/supabase/admin";
import { maskContactEmail } from "@/lib/hackathon/elemental/account-code";
import { INVITE_CODE_RE, type Registration } from "@/lib/hackathon/elemental/registration";
import { TEAM_CODE_LENGTH } from "@/lib/hackathon/elemental/team-change";
import { ISLAND_CONFLICT_ERROR } from "@/lib/hackathon/elemental/discordLink";
import {
  BUDDY_PASS_CODE_RE,
  buddyPassState,
  holdsBuddyPass,
  parseBuddyOwe,
  type BuddyOwe,
  type BuddyPassState,
} from "@/lib/hackathon/elemental/buddy-pass";
import type { AudienceRow } from "@/lib/hackathon/elemental/audience";
import type { RegistrationTotalsRow } from "@/lib/hackathon/elemental/seats";
import { teamSpotsLeft, type TeamSeatRow } from "@/lib/hackathon/elemental/team-seats";

/**
 * Paid hackathon sign-ups (hackathon_event_registrations). Every call uses
 * the service role: the public pages hold only a pay_token, and the admin
 * pages call requireAdmin() first.
 */

export const SLIP_BUCKET = "hackathon-slips";

export type RegistrationStatus = "pending" | "review" | "paid" | "cancelled";

export type PublicRegistration = {
  id: string;
  status: RegistrationStatus;
  teamName: string | null;
  memberCount: number;
  amountBaht: number;
  memberNicknames: string[];
  team: PublicTeam | null;
  /** Whether this sign-up started its team (the first one on it), so it may rename the team. */
  isTeamStarter: boolean;
  /** 0 for the person who started the team, 1 for the next to sign up, and so on. Null when alone. */
  teamPosition: number | null;
  /**
   * The team with each sign-up's id, for the person who started it, so they can take someone out
   * (Angpao, 2026-12-01). Null for everyone else: other people's ids never reach their pages.
   */
  teamMembers?: StarterTeamMember[] | null;
  /** Linked to a PassionSeed account (user_id), by Discord or by the email code. */
  hasAccount: boolean;
  /** Connected a Discord account from this page (discord_user_id). An email-linked sign-up has an account but no Discord. */
  discordLinked: boolean;
  /** The linked Discord's username, so its owner can tell whether it's theirs ("ไม่ใช่ Discord ของคุณ?"). */
  discordUsername?: string | null;
  /** The sign-up's email, masked ("bu•••@gmail.com"), for "we'll send a code to …". Never the full address. */
  contactEmailMasked: string | null;
  /** The bot put them in the hackathon Discord server with the event role. */
  discordJoined: boolean;
  /**
   * Their Discord account already holds another sign-up's island seat
   * (discord_error 'island_conflict'): the page says to ask staff and never
   * shows success, whatever the URL says.
   */
  discordConflict: boolean;
  /** The pass this sign-up holds, if it is a solo sign-up at the solo price. */
  buddyPass: PublicBuddyPass | null;
  /** First name of whoever's pass this sign-up used. */
  buddyOf: { name: string; owe: BuddyOwe } | null;
  /** Signed up on a friend's buddy pass (true even if that friend's sign-up can no longer be read). */
  onBuddyPass: boolean;
  createdAt: string;
};

/**
 * A pass as its holder sees it. The code is only here once the holder has
 * paid; before that the pass is "locked". The friend shows by first name only.
 */
export type PublicBuddyPass =
  | { state: "locked" }
  | { state: "available"; code: string }
  | { state: "claimed" | "paid"; code: string; friendName: string; owe: BuddyOwe };

/**
 * A pass as the sign-up form sees it, looked up by its code. The contacts
 * stay on the server (the route compares them); pages pass on the rest.
 */
export type BuddyPassLookup = {
  state: BuddyPassState;
  registrationId: string | null;
  /** The team the pass's holder is in now, if any: their friend joins it while it has a seat. */
  teamId: string | null;
  senderName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
};

/** What an invite link shows: the team's name and who is in it (first names only). */
export type PublicTeam = {
  id: string;
  name: string;
  inviteCode: string;
  /**
   * In team order. `you` marks this page's own places, only on a sign-up's own page
   * (getRegistrationByToken), so the report card can leave them out; an invite link never has it.
   */
  roster: { name: string; paid: boolean; you?: boolean }[];
  /** Seats left before the team reaches ELEMENTAL.maxGroupSize. */
  spotsLeft: number;
};

export type AdminRegistration = {
  id: string;
  status: RegistrationStatus;
  teamName: string | null;
  memberCount: number;
  amountBaht: number;
  contactEmail: string;
  contactPhone: string;
  contactLineId: string | null;
  wantsTeamMatching: boolean;
  contactAfterConsent: boolean;
  source: string | null;
  slipUrl: string | null;
  slipCheck: unknown;
  paidAt: string | null;
  paidBy: string | null;
  adminNote: string | null;
  /** Discord linked from the sign-up page, and whether the bot got them into the server. */
  discord: { username: string | null; joinedAt: string | null; error: string | null } | null;
  /** On a friend's sign-up: the registration whose buddy pass it used. */
  buddyPassFromId: string | null;
  buddyPassOwe: string | null;
  createdAt: string;
  members: {
    position: number;
    fullName: string;
    nickname: string | null;
    age: number;
    /** GRADE_VALUES, or null for sign-ups made before the question existed. */
    grade: string | null;
    school: string;
    parentName: string | null;
    parentPhone: string | null;
    parentConsent: boolean;
  }[];
};

const TOKEN_RE = /^[0-9a-f]{32}$/;

export function isPayToken(token: string): boolean {
  return TOKEN_RE.test(token);
}

export const firstName = (m: { nickname: string | null; full_name: string }) =>
  m.nickname || m.full_name.split(" ")[0];

type MemberName = { position: number; nickname: string | null; full_name: string };
const leadName = (members: MemberName[] | null | undefined) => {
  const m = [...(members ?? [])].sort((a, b) => a.position - b.position)[0];
  return m ? firstName(m) : "";
};

/** The friend's sign-up that holds a registration's pass, if any. */
async function loadBuddyClaim(registrationId: string) {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("status, buddy_pass_owe, hackathon_event_registration_members(position, nickname, full_name)")
    .eq("buddy_pass_from_registration_id", registrationId)
    .neq("status", "cancelled")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Look up a pass by its code, for the sign-up form and the API route. */
export async function getBuddyPass(eventSlug: string, code: string): Promise<BuddyPassLookup> {
  const none: BuddyPassLookup = { state: "invalid", registrationId: null, teamId: null, senderName: null, contactEmail: null, contactPhone: null };
  if (!BUDDY_PASS_CODE_RE.test(code)) return none;
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select(
      "id, status, member_count, amount_baht, team_id, buddy_pass_from_registration_id, contact_email, contact_phone, hackathon_event_registration_members(position, nickname, full_name)",
    )
    .eq("event_slug", eventSlug)
    .eq("buddy_pass_code", code)
    .maybeSingle();
  if (error) throw error;
  if (!data) return none;
  const sender = {
    status: data.status as RegistrationStatus,
    memberCount: data.member_count,
    amountBaht: data.amount_baht,
    fromRegistrationId: data.buddy_pass_from_registration_id,
  };
  const claimed = data.status === "paid" ? Boolean(await loadBuddyClaim(data.id)) : false;
  return {
    state: buddyPassState(sender, claimed),
    registrationId: data.id,
    teamId: data.team_id,
    senderName: leadName(data.hackathon_event_registration_members) || null,
    contactEmail: data.contact_email,
    contactPhone: data.contact_phone,
  };
}

/** Postgres unique violation: a second friend lost the race for a pass. */
export function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === "23505";
}

/**
 * team_joined_at (and a member's grade) arrive with migrations, and production is the first
 * database to get them. Until then Postgres (42703) or PostgREST (PGRST204)
 * says the column is unknown, and the app reads and writes without it.
 */
function isMissingColumn(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  return code === "42703" || code === "PGRST204";
}

async function withJoinedAt<R extends { error: unknown }>(run: (joinedAt: boolean) => PromiseLike<R>): Promise<R> {
  const first = await run(true);
  return first.error && isMissingColumn(first.error) ? run(false) : first;
}

/**
 * When a sign-up joined its team: when it joined from its own page, or when
 * it was made (on the team's link). Order a team by this, so the person who
 * started it stays first when an older solo sign-up joins later.
 */
const joinedTeamAt = (r: { created_at: string; team_joined_at?: string | null }) => Date.parse(r.team_joined_at ?? r.created_at);

/** Start a team. Returns its id and invite code. */
export async function createTeam(eventSlug: string, name: string): Promise<{ id: string; inviteCode: string }> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("hackathon_event_teams")
    .insert({ event_slug: eventSlug, name })
    .select("id, invite_code")
    .single();
  if (error || !data) throw error ?? new Error("team insert failed");
  return { id: data.id, inviteCode: data.invite_code };
}

type TeamRow = {
  id: string;
  name: string;
  invite_code: string;
  hackathon_event_registrations:
    | {
        id: string;
        status: string;
        member_count: number;
        created_at: string;
        team_joined_at?: string | null;
        hackathon_event_registration_members: MemberName[] | null;
      }[]
    | null;
};

/** A team and its sign-ups that aren't cancelled, in the order they joined. */
async function loadTeam(
  filter: { inviteCode: string; eventSlug: string } | { id: string },
  maxSize: number,
  selfId?: string,
): Promise<PublicTeam | null> {
  const db = createAdminClient();
  const { data: row, error } = await withJoinedAt((joinedAt) => {
    const query = db
      .from("hackathon_event_teams")
      .select(
        `id, name, invite_code, hackathon_event_registrations(${joinedAt ? "team_joined_at, " : ""}id, status, member_count, created_at, hackathon_event_registration_members(position, nickname, full_name))`,
      );
    return (
      "id" in filter
        ? query.eq("id", filter.id)
        : query.eq("invite_code", filter.inviteCode).eq("event_slug", filter.eventSlug)
    ).maybeSingle();
  });
  if (error) throw error;
  const data = row as unknown as TeamRow | null;
  if (!data) return null;

  const regs = (data.hackathon_event_registrations ?? [])
    .filter((r) => r.status !== "cancelled")
    .sort((a, b) => joinedTeamAt(a) - joinedTeamAt(b));
  const roster = rosterPlaces(regs).map((p) => ({
    name: p.name,
    paid: p.paid,
    ...(selfId && p.registrationId === selfId ? { you: true } : {}),
  }));
  return {
    id: data.id,
    name: data.name,
    inviteCode: data.invite_code,
    roster,
    // An unpaid seat held past its time counts as open (lib/hackathon/elemental/team-seats.ts).
    spotsLeft: teamSpotsLeft(regs.map(toSeatRow), maxSize),
  };
}

const toSeatRow = (r: { id: string; status: string; member_count: number; created_at: string; team_joined_at?: string | null }): TeamSeatRow => ({
  id: r.id,
  status: r.status as RegistrationStatus,
  memberCount: r.member_count,
  joinedAt: r.team_joined_at ?? r.created_at,
});

/**
 * A team's places in card order: each sign-up in the order it joined, and each
 * of its people by position. The team card and the report route both use
 * this, so place N on the card is place N here.
 */
function rosterPlaces(
  regs: { id: string; status: string; hackathon_event_registration_members: MemberName[] | null }[],
): { registrationId: string; name: string; paid: boolean }[] {
  return regs.flatMap((r) =>
    [...(r.hackathon_event_registration_members ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((m) => ({ registrationId: r.id, name: firstName(m), paid: r.status === "paid" })),
  );
}

/**
 * The places on a team's card with the sign-up behind each, for the report
 * route (lib/hackathon/elemental/member-report.ts). Server only: these ids
 * never reach a page.
 */
export async function teamRosterSignups(teamId: string): Promise<{ registrationId: string; name: string }[]> {
  const db = createAdminClient();
  const { data, error } = await withJoinedAt((joinedAt) =>
    db
      .from("hackathon_event_registrations")
      .select(`${joinedAt ? "team_joined_at, " : ""}id, status, created_at, hackathon_event_registration_members(position, nickname, full_name)`)
      .eq("team_id", teamId)
      .neq("status", "cancelled"),
  );
  if (error) throw error;
  const rows = (data ?? []) as unknown as {
    id: string;
    status: string;
    created_at: string;
    team_joined_at?: string | null;
    hackathon_event_registration_members: MemberName[] | null;
  }[];
  return rosterPlaces(rows.sort((a, b) => joinedTeamAt(a) - joinedTeamAt(b))).map(({ registrationId, name }) => ({ registrationId, name }));
}

export async function getTeamByInviteCode(
  eventSlug: string,
  inviteCode: string,
  maxSize: number,
): Promise<PublicTeam | null> {
  if (!INVITE_CODE_RE.test(inviteCode)) return null;
  return loadTeam({ inviteCode, eventSlug }, maxSize);
}

export async function getTeamById(teamId: string, maxSize: number): Promise<PublicTeam | null> {
  return loadTeam({ id: teamId }, maxSize);
}

/**
 * A team by the code a person typed on their own page: the whole invite code,
 * or its first TEAM_CODE_LENGTH characters (the team code). Two teams that
 * share a team code are not told apart: neither is found, and their invite
 * links still work.
 */
export async function getTeamByCode(eventSlug: string, code: string, maxSize: number): Promise<PublicTeam | null> {
  if (INVITE_CODE_RE.test(code)) return loadTeam({ inviteCode: code, eventSlug }, maxSize);
  if (!new RegExp(`^[0-9a-f]{${TEAM_CODE_LENGTH}}$`).test(code)) return null;
  const { data, error } = await createAdminClient()
    .from("hackathon_event_teams")
    .select("id")
    .eq("event_slug", eventSlug)
    .like("invite_code", `${code}%`)
    .limit(2);
  if (error) throw error;
  return data?.length === 1 ? loadTeam({ id: data[0].id }, maxSize) : null;
}

/** How many people are in a team now, over every sign-up that isn't cancelled. */
export async function teamSeatsTaken(teamId: string): Promise<number> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("member_count")
    .eq("team_id", teamId)
    .neq("status", "cancelled");
  if (error) throw error;
  return (data ?? []).reduce((n, r) => n + r.member_count, 0);
}

/** A team's sign-ups that aren't cancelled, for the seat rules (lib/hackathon/elemental/team-seats.ts). */
export async function teamSeatRows(teamId: string): Promise<TeamSeatRow[]> {
  const db = createAdminClient();
  const { data, error } = await withJoinedAt((joinedAt) =>
    db
      .from("hackathon_event_registrations")
      .select(joinedAt ? "id, status, member_count, created_at, team_joined_at" : "id, status, member_count, created_at")
      .eq("team_id", teamId)
      .neq("status", "cancelled"),
  );
  if (error) throw error;
  return ((data ?? []) as unknown as Parameters<typeof toSeatRow>[0][]).map(toSeatRow);
}

/**
 * Give up the seats of unpaid sign-ups whose hold ran out, so someone else
 * can join: each is taken out of the team, only while it is still unpaid
 * with no slip waiting and still in this team. What it owes stays as it
 * was, so nobody pays more because someone else took the seat.
 */
export async function releaseTeamSeats(teamId: string, registrationIds: string[]): Promise<void> {
  if (!registrationIds.length) return;
  const db = createAdminClient();
  const { error } = await withJoinedAt((joinedAt) =>
    db
      .from("hackathon_event_registrations")
      .update({ team_id: null, team_name: null, ...(joinedAt ? { team_joined_at: null } : {}) })
      .in("id", registrationIds)
      .eq("team_id", teamId)
      .eq("status", "pending"),
  );
  if (error) throw error;
}

/**
 * Delete a sign-up that was just made and never handed out (no page link
 * sent yet): one that lost the last seat in a team to someone else. Its
 * members go with it.
 */
export async function discardNewRegistration(registrationId: string): Promise<void> {
  const { error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .delete()
    .eq("id", registrationId)
    .eq("status", "pending");
  if (error) throw error;
}

/** Save a new sign-up and its members. Returns the pay token. */
export async function createRegistration(
  eventSlug: string,
  input: Registration,
  amountBaht: number,
  team: { id: string; name: string } | null = null,
  buddy: { fromRegistrationId: string; owe: BuddyOwe } | null = null,
): Promise<{ id: string; payToken: string }> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("hackathon_event_registrations")
    .insert({
      event_slug: eventSlug,
      team_id: team?.id ?? null,
      team_name: team?.name ?? input.teamName ?? null,
      member_count: input.members.length,
      amount_baht: amountBaht,
      contact_email: input.contactEmail,
      contact_phone: input.contactPhone,
      contact_line_id: input.contactLineId ?? null,
      // A person alone is matched with a team unless they say otherwise.
      wants_team_matching: input.members.length === 1 && !team ? input.wantsTeamMatching : false,
      buddy_pass_from_registration_id: buddy?.fromRegistrationId ?? null,
      buddy_pass_owe: buddy?.owe ?? null,
      no_refund_ack: input.noRefundAck,
      contact_after_consent: input.contactAfterConsent,
      source: input.source ?? null,
      heard_from: input.heardFrom ?? null,
      utm: input.utm ?? null,
    })
    .select("id, pay_token")
    .single();
  if (error || !data) throw error ?? new Error("insert failed");

  const memberRows = (withGrade: boolean) =>
    input.members.map((m, i) => ({
      registration_id: data.id,
      position: i + 1,
      full_name: m.fullName,
      nickname: m.nickname ?? null,
      age: m.age,
      ...(withGrade ? { grade: m.grade ?? null } : {}),
      school: m.school,
      parent_name: m.parentName ?? null,
      parent_phone: m.parentPhone ?? null,
      parent_consent: m.parentConsent,
    }));
  // grade arrives with a migration (20261128140000); until it's applied the
  // sign-up is saved without it rather than failing.
  let { error: memberError } = await db.from("hackathon_event_registration_members").insert(memberRows(true));
  if (memberError && isMissingColumn(memberError)) {
    ({ error: memberError } = await db.from("hackathon_event_registration_members").insert(memberRows(false)));
  }
  if (memberError) {
    await db.from("hackathon_event_registrations").delete().eq("id", data.id);
    throw memberError;
  }
  return { id: data.id, payToken: data.pay_token };
}

/**
 * The page tokens of the sign-ups made with this email that aren't
 * cancelled, newest first, for "send me my page link". Server only: the
 * tokens go into an email to that address, never back to the browser.
 */
export async function payTokensForEmail(eventSlug: string, email: string, limit = 3): Promise<string[]> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("pay_token")
    .eq("event_slug", eventSlug)
    .eq("contact_email", email.trim().toLowerCase())
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((r) => r.pay_token as string).filter(isPayToken);
}

/**
 * The emails of sign-ups that aren't cancelled and were made with this email
 * or this phone (any form of it): empty when this is the person's first
 * sign-up. Server only: the addresses are where the page links go, never
 * back to the browser. See lib/hackathon/elemental/duplicate-signup.ts.
 */
export async function existingSignupEmails(eventSlug: string, email: string, phones: string[]): Promise<string[]> {
  const db = createAdminClient();
  const live = () =>
    db.from("hackathon_event_registrations").select("contact_email").eq("event_slug", eventSlug).neq("status", "cancelled");
  const [byEmail, byPhone] = await Promise.all([
    live().eq("contact_email", email.trim().toLowerCase()).limit(5),
    live().in("contact_phone", phones).limit(5),
  ]);
  if (byEmail.error) throw byEmail.error;
  if (byPhone.error) throw byPhone.error;
  const emails = [...(byEmail.data ?? []), ...(byPhone.data ?? [])].map((r) => String(r.contact_email).trim().toLowerCase());
  return [...new Set(emails.filter(Boolean))];
}

/**
 * Whether another sign-up made with this one's email has already paid, so
 * this unpaid page is a second copy and paying here would pay twice.
 */
export async function paidOnAnotherSignup(registrationId: string): Promise<boolean> {
  const db = createAdminClient();
  const { data: self, error } = await db
    .from("hackathon_event_registrations")
    .select("event_slug, contact_email")
    .eq("id", registrationId)
    .maybeSingle();
  if (error) throw error;
  if (!self?.contact_email) return false;
  const { count, error: countError } = await db
    .from("hackathon_event_registrations")
    .select("id", { count: "exact", head: true })
    .eq("event_slug", self.event_slug)
    .eq("contact_email", String(self.contact_email).trim().toLowerCase())
    .eq("status", "paid")
    .neq("id", registrationId);
  if (countError) throw countError;
  return (count ?? 0) > 0;
}

export async function getRegistrationByToken(
  token: string,
  maxTeamSize = 5,
): Promise<PublicRegistration | null> {
  if (!isPayToken(token)) return null;
  const db = createAdminClient();
  const { data, error } = await db
    .from("hackathon_event_registrations")
    .select(
      "id, status, team_id, team_name, member_count, amount_baht, created_at, user_id, discord_user_id, discord_username, contact_email, discord_joined_at, discord_error, buddy_pass_code, buddy_pass_from_registration_id, buddy_pass_owe, hackathon_event_registration_members(position, nickname, full_name)",
    )
    .eq("pay_token", token)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const members = [...(data.hackathon_event_registration_members ?? [])].sort(
    (a, b) => a.position - b.position,
  );
  const teamPosition = data.team_id ? await positionInTeam(data.team_id, data.id) : null;
  return {
    id: data.id,
    status: data.status as RegistrationStatus,
    teamName: data.team_name,
    memberCount: data.member_count,
    amountBaht: data.amount_baht,
    memberNicknames: members.map(firstName),
    team: data.team_id ? await loadTeam({ id: data.team_id }, maxTeamSize, data.id) : null,
    isTeamStarter: teamPosition === 0,
    teamPosition,
    teamMembers: data.team_id && teamPosition === 0 ? await teamMembersForStarter(data.team_id, data.id) : null,
    hasAccount: Boolean(data.user_id),
    discordLinked: Boolean(data.discord_user_id),
    discordUsername: data.discord_user_id ? ((data as { discord_username?: string | null }).discord_username ?? null) : null,
    contactEmailMasked: maskContactEmail(data.contact_email),
    discordJoined: Boolean(data.discord_joined_at),
    discordConflict: (data as { discord_error?: string | null }).discord_error === ISLAND_CONFLICT_ERROR,
    buddyPass: await loadOwnBuddyPass(data),
    buddyOf: data.buddy_pass_from_registration_id
      ? await loadBuddySender(data.buddy_pass_from_registration_id, data.buddy_pass_owe)
      : null,
    onBuddyPass: Boolean(data.buddy_pass_from_registration_id),
    createdAt: data.created_at,
  };
}

async function loadOwnBuddyPass(r: {
  id: string;
  status: string;
  member_count: number;
  amount_baht: number;
  buddy_pass_code: string | null;
  buddy_pass_from_registration_id: string | null;
}): Promise<PublicBuddyPass | null> {
  const sender = {
    status: r.status as RegistrationStatus,
    memberCount: r.member_count,
    amountBaht: r.amount_baht,
    fromRegistrationId: r.buddy_pass_from_registration_id,
  };
  if (!r.buddy_pass_code || r.status === "cancelled" || !holdsBuddyPass(sender)) return null;
  // Never hand out the code before the holder has paid.
  if (r.status !== "paid") return { state: "locked" };
  const claim = await loadBuddyClaim(r.id);
  if (!claim) return { state: "available", code: r.buddy_pass_code };
  return {
    state: claim.status === "paid" ? "paid" : "claimed",
    code: r.buddy_pass_code,
    friendName: leadName(claim.hackathon_event_registration_members),
    owe: parseBuddyOwe(claim.buddy_pass_owe),
  };
}

async function loadBuddySender(id: string, owe: string | null): Promise<{ name: string; owe: BuddyOwe } | null> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("hackathon_event_registration_members(position, nickname, full_name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return { name: leadName(data.hackathon_event_registration_members), owe: parseBuddyOwe(owe) };
}

/** Where a sign-up falls in the order its team was joined (0 = started the team, or has been in it longest). */
/** One sign-up in a team, as its starter sees it on their own page. */
export type StarterTeamMember = { id: string; name: string; paid: boolean; you: boolean };

/** A team's sign-ups that aren't cancelled, in the order they joined, with their ids (the starter's page only). */
export async function teamMembersForStarter(teamId: string, selfId: string): Promise<StarterTeamMember[]> {
  const db = createAdminClient();
  const { data, error } = await withJoinedAt((joinedAt) =>
    db
      .from("hackathon_event_registrations")
      .select(`${joinedAt ? "team_joined_at, " : ""}id, status, created_at, hackathon_event_registration_members(position, nickname, full_name)`)
      .eq("team_id", teamId)
      .neq("status", "cancelled"),
  );
  if (error) throw error;
  const rows = (data ?? []) as unknown as {
    id: string;
    status: string;
    created_at: string;
    team_joined_at?: string | null;
    hackathon_event_registration_members: MemberName[] | null;
  }[];
  return rows
    .sort((a, b) => joinedTeamAt(a) - joinedTeamAt(b))
    .map((r) => ({ id: r.id, name: leadName(r.hackathon_event_registration_members), paid: r.status === "paid", you: r.id === selfId }));
}

/** A sign-up the team starter wants to take out of the team, as the rules need it. */
export async function getTeamMemberForRemoval(registrationId: string): Promise<{
  id: string;
  teamId: string | null;
  status: RegistrationStatus;
  memberCount: number;
  amountBaht: number;
  onBuddyPass: boolean;
} | null> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("id, team_id, status, member_count, amount_baht, buddy_pass_from_registration_id")
    .eq("id", registrationId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    id: data.id,
    teamId: data.team_id,
    status: data.status as RegistrationStatus,
    memberCount: data.member_count,
    amountBaht: data.amount_baht,
    onBuddyPass: Boolean(data.buddy_pass_from_registration_id),
  };
}

async function positionInTeam(teamId: string, registrationId: string): Promise<number | null> {
  const db = createAdminClient();
  const { data, error } = await withJoinedAt((joinedAt) =>
    db
      .from("hackathon_event_registrations")
      .select(joinedAt ? "id, created_at, team_joined_at" : "id, created_at")
      .eq("team_id", teamId),
  );
  if (error) throw error;
  const rows = ((data ?? []) as unknown as { id: string; created_at: string; team_joined_at?: string | null }[]).sort(
    (a, b) => joinedTeamAt(a) - joinedTeamAt(b),
  );
  const i = rows.findIndex((r) => r.id === registrationId);
  return i === -1 ? null : i;
}

/**
 * Put a sign-up in a team, or take it out (team: null), from its own page.
 * The amount is saved only while the sign-up is still unpaid, so a slip that
 * passed a moment ago keeps what it paid.
 */
export async function setRegistrationTeam(
  registrationId: string,
  team: { id: string; name: string } | null,
  amountBaht: number,
): Promise<void> {
  const db = createAdminClient();
  const { error } = await withJoinedAt((joinedAt) =>
    db
      .from("hackathon_event_registrations")
      .update({
        team_id: team?.id ?? null,
        team_name: team?.name ?? null,
        ...(joinedAt ? { team_joined_at: team ? new Date().toISOString() : null } : {}),
      })
      .eq("id", registrationId)
      .neq("status", "cancelled"),
  );
  if (error) throw error;
  const { error: amountError } = await db
    .from("hackathon_event_registrations")
    .update({ amount_baht: amountBaht })
    .eq("id", registrationId)
    .eq("status", "pending");
  if (amountError) throw amountError;
}

/** Rename a team, and the copy of its name on each of its sign-ups. */
export async function renameTeam(teamId: string, name: string): Promise<void> {
  const db = createAdminClient();
  const { error } = await db.from("hackathon_event_teams").update({ name }).eq("id", teamId);
  if (error) throw error;
  const { error: regError } = await db
    .from("hackathon_event_registrations")
    .update({ team_name: name })
    .eq("team_id", teamId);
  if (regError) throw regError;
}

export async function uploadSlip(file: File, path: string, contentType: string = file.type): Promise<void> {
  const { error } = await createAdminClient()
    .storage.from(SLIP_BUCKET)
    .upload(path, file, { contentType, upsert: false });
  if (error) throw error;
}

/**
 * Record the outcome of a slip check. Only a registration that isn't paid
 * yet changes, so two uploads at once can't both win. Returns false when
 * the slip's transaction is already on another registration (unique index).
 */
/**
 * Claim a slip's bank reference for one registration (payment_slip_refs).
 * - "ours": first time we've seen it, or this registration already holds it
 * - "taken": another registration used this slip
 * - "unknown": the check itself failed; never confirm a seat on that
 */
export async function claimSlipRef(
  transRef: string,
  registrationId: string,
  source: string,
  provider: string,
): Promise<"ours" | "taken" | "unknown"> {
  try {
    const db = createAdminClient();
    const { error: insertError } = await db
      .from("payment_slip_refs")
      .upsert(
        { trans_ref: transRef, source, registration_id: registrationId, provider },
        { onConflict: "trans_ref", ignoreDuplicates: true },
      );
    if (insertError) throw insertError;
    const { data, error } = await db
      .from("payment_slip_refs")
      .select("registration_id")
      .eq("trans_ref", transRef)
      .maybeSingle();
    if (error) throw error;
    if (!data) return "unknown";
    return data.registration_id === registrationId ? "ours" : "taken";
  } catch (error) {
    console.error("[hackathon slip] slip reference check failed", error instanceof Error ? error.message : error);
    return "unknown";
  }
}

export async function recordSlip(
  registrationId: string,
  update: {
    status: "pending" | "review" | "paid";
    slipPath: string;
    slipCheck: unknown;
    transRef?: string;
    /** Which checker confirmed the payment: "rdcw" or "slipok". */
    paidBy?: string;
  },
): Promise<"saved" | "already_paid" | "duplicate"> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("hackathon_event_registrations")
    .update({
      status: update.status,
      slip_path: update.slipPath,
      slip_check: update.slipCheck as object,
      slip_trans_ref: update.transRef ?? null,
      paid_at: update.status === "paid" ? new Date().toISOString() : null,
      paid_by: update.status === "paid" ? (update.paidBy ?? "slipok") : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", registrationId)
    .neq("status", "paid")
    .select("id");
  if (error) {
    if ((error as { code?: string }).code === "23505") return "duplicate";
    throw error;
  }
  return data && data.length > 0 ? "saved" : "already_paid";
}

export async function listRegistrations(eventSlug: string): Promise<AdminRegistration[]> {
  const db = createAdminClient();
  const { data, error } = await db
    .from("hackathon_event_registrations")
    .select("*, hackathon_event_registration_members(*)")
    .eq("event_slug", eventSlug)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;

  const paths = (data ?? []).map((r) => r.slip_path).filter((p): p is string => Boolean(p));
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data: urls } = await db.storage.from(SLIP_BUCKET).createSignedUrls(paths, 60 * 60);
    for (const u of urls ?? []) if (u.path && u.signedUrl) signed.set(u.path, u.signedUrl);
  }

  return (data ?? []).map((r) => ({
    id: r.id,
    status: r.status,
    teamName: r.team_name,
    memberCount: r.member_count,
    amountBaht: r.amount_baht,
    contactEmail: r.contact_email,
    contactPhone: r.contact_phone,
    contactLineId: r.contact_line_id,
    wantsTeamMatching: r.wants_team_matching,
    contactAfterConsent: r.contact_after_consent,
    source: r.source,
    slipUrl: r.slip_path ? (signed.get(r.slip_path) ?? null) : null,
    slipCheck: r.slip_check,
    paidAt: r.paid_at,
    paidBy: r.paid_by,
    adminNote: r.admin_note,
    discord: r.linked_at
      ? { username: r.discord_username, joinedAt: r.discord_joined_at, error: r.discord_error }
      : null,
    buddyPassFromId: r.buddy_pass_from_registration_id ?? null,
    buddyPassOwe: r.buddy_pass_owe ?? null,
    createdAt: r.created_at,
    members: [...(r.hackathon_event_registration_members ?? [])]
      .sort((a: { position: number }, b: { position: number }) => a.position - b.position)
      .map((m: Record<string, unknown>) => ({
        position: m.position as number,
        fullName: m.full_name as string,
        nickname: (m.nickname as string | null) ?? null,
        age: m.age as number,
        grade: (m.grade as string | null | undefined) ?? null,
        school: m.school as string,
        parentName: (m.parent_name as string | null) ?? null,
        parentPhone: (m.parent_phone as string | null) ?? null,
        parentConsent: Boolean(m.parent_consent),
      })),
  }));
}

/**
 * Admin decision on a registration: mark paid, send back to pending, or cancel.
 * Returns true when this call turned an unpaid sign-up into a paid one.
 */
export async function setRegistrationStatus(
  id: string,
  status: RegistrationStatus,
  adminUserId: string,
  note?: string,
): Promise<boolean> {
  const db = createAdminClient();
  const { data: before } = await db
    .from("hackathon_event_registrations")
    .select("status")
    .eq("id", id)
    .maybeSingle();
  const { error } = await db
    .from("hackathon_event_registrations")
    .update({
      status,
      paid_at: status === "paid" ? new Date().toISOString() : null,
      paid_by: status === "paid" ? `admin:${adminUserId}` : null,
      ...(note !== undefined ? { admin_note: note } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);
  if (error) throw error;
  return status === "paid" && before?.status !== "paid";
}

/**
 * Totals-only rows for the Elemental progress page: status, group size,
 * tracked link and two timestamps (sign-up and payment) for the per-day pace.
 * No names, contacts or slips leave the database.
 */
export async function listRegistrationTotals(eventSlug: string): Promise<RegistrationTotalsRow[]> {
  const db = createAdminClient();
  const PAGE = 1000;
  const out: RegistrationTotalsRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("hackathon_event_registrations")
      .select("id, status, member_count, source, created_at, paid_at")
      .eq("event_slug", eventSlug)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    for (const r of data ?? []) {
      out.push({
        status: r.status as RegistrationStatus,
        memberCount: r.member_count,
        source: r.source,
        createdAt: r.created_at ?? null,
        paidAt: r.paid_at ?? null,
      });
    }
    if (!data || data.length < PAGE) return out;
  }
}

/** What a "paid" Discord ping shows: first names, team, group size and amount. */
export async function getRegistrationForNotice(id: string): Promise<{
  status: RegistrationStatus;
  names: string[];
  memberCount: number;
  amountBaht: number;
  teamName: string | null;
} | null> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("status, team_name, member_count, amount_baht, hackathon_event_registration_members(position, nickname, full_name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    status: data.status as RegistrationStatus,
    names: [...(data.hackathon_event_registration_members ?? [])]
      .sort((a, b) => a.position - b.position)
      .map(firstName),
    memberCount: data.member_count,
    amountBaht: data.amount_baht,
    teamName: data.team_name,
  };
}

/** Every sign-up with its members' ages, for the admin audience charts. Pages past Supabase's 1000-row cap. */
export async function listAudienceRows(eventSlug: string): Promise<AudienceRow[]> {
  const db = createAdminClient();
  const PAGE = 1000;
  const out: AudienceRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from("hackathon_event_registrations")
      .select("id, status, source, heard_from, hackathon_event_registration_members(age)")
      .eq("event_slug", eventSlug)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    for (const r of data ?? []) {
      const members = (r.hackathon_event_registration_members ?? []) as { age: number }[];
      out.push({ status: r.status, source: r.source, heardFrom: r.heard_from, ages: members.map((m) => m.age) });
    }
    if (!data || data.length < PAGE) return out;
  }
}

/**
 * The pay token of the signed-in student's paid sign-up, for the hackathon
 * home: linked to this account (user_id), or to this account's Discord
 * (discord_user_id, when Discord came in as a second account after the email
 * code). Newest first. Null when there is none.
 */
/**
 * A paid sign-up made with this account's email but held by another account
 * (usually the one the student made with Discord, while this browser is signed
 * in with Google). The home uses it to say "sign in with Discord" instead of
 * "not found". Only the signed-in user's own email is matched.
 */
export async function paidSeatOnOtherAccount(
  eventSlug: string,
  user: { id: string; email?: string | null },
): Promise<{ discordUsername: string | null; discordLinked: boolean } | null> {
  const email = user.email?.trim();
  if (!email) return null;
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("discord_username, discord_user_id")
    .eq("event_slug", eventSlug)
    .eq("status", "paid")
    // ilike for case only: _ and % in an email must match themselves.
    .ilike("contact_email", email.replace(/[\\%_]/g, (c) => `\\${c}`))
    .not("user_id", "is", null)
    .neq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  return {
    discordUsername: (data.discord_username as string | null) ?? null,
    discordLinked: Boolean(data.discord_user_id),
  };
}

export async function homePayTokenFor(
  eventSlug: string,
  userId: string,
  discordUserId: string | null,
): Promise<string | null> {
  const match = [`user_id.eq.${userId}`];
  if (discordUserId && /^\d{5,25}$/.test(discordUserId)) match.push(`discord_user_id.eq.${discordUserId}`);
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("pay_token")
    .eq("event_slug", eventSlug)
    .eq("status", "paid")
    .or(match.join(","))
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const token = data?.pay_token as string | undefined;
  return token && isPayToken(token) ? token : null;
}
