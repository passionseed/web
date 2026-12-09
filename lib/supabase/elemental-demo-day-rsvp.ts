import "server-only";

import { randomUUID, timingSafeEqual } from "node:crypto";

import type { User } from "@supabase/supabase-js";
import sharp from "sharp";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { demoDayParentToken } from "@/lib/hackathon/elemental/demo-day-parent-link";
import {
  GUEST_RELATIONSHIP_TH,
  isLate,
  normalisePhone,
  parseContact,
  rsvpState,
  strokesToSvg,
  validateStrokes,
  type RsvpForm,
  type RsvpState,
  type Stroke,
} from "@/lib/hackathon/elemental/demo-day-rsvp";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { issueLetter } from "@/lib/supabase/elemental-demo-day-letters";
import { listTesters, liveTesterById, testerToStudent } from "@/lib/supabase/elemental-demo-day-testers";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Demo Day RSVP data (Angpao, 2026-12-09). Everything goes through the service
 * role after the caller is checked: the student page with the signed-in user,
 * the parent page with the parent's link, the admin page with requireAdmin.
 * Logs carry codes only, never names, contacts or ids.
 */

const ED = ELEMENTAL_EVENT_EDITION;
export const SIGNATURE_BUCKET = "hackathon-demo-day-signatures";
const T = {
  regs: "hackathon_event_registrations",
  members: "hackathon_event_registration_members",
  teams: "elemental_teams",
  island: "elemental_members",
  invites: "elemental_demo_day_invites",
  rsvps: "elemental_demo_day_rsvps",
  guests: "elemental_demo_day_guests",
} as const;

export type InvitedStudent = {
  registrationId: string;
  memberId: string;
  fullName: string;
  nickname: string | null;
  /** Null for a test student (test link). */
  teamId: string | null;
  teamName: string;
  element: string;
  plot: string;
  /** A made-up student from a test link (elemental-demo-day-testers.ts): never counted. */
  test?: boolean;
};

export type RsvpRow = {
  registration_member_id: string;
  attending: boolean;
  late: boolean;
  letter_wanted: boolean;
  letter_school: string | null;
  letter_full_name_th: string | null;
  answered_at: string;
  updated_at: string;
  parent_name: string | null;
  parent_relationship: string | null;
  parent_phone: string | null;
  parent_signed_at: string | null;
  parent_sign_mode: "in_person" | "link" | null;
  parent_signature_path: string | null;
  parent_signature_strokes: Stroke[] | null;
  parent_photo_ok: boolean | null;
  guests: RsvpForm["guests"] | null;
};

type TeamRow = { id: string; element: string; slot: number; project_name: string | null };
type MemberRow = { id: string; registration_id: string; position: number; full_name: string | null; nickname: string | null };

const db = () => createAdminClient();
const plotOf = (t: Pick<TeamRow, "element" | "slot">) => `${t.element}-${String(t.slot).padStart(2, "0")}`;

function fail(where: string, error: unknown): never {
  const code = (error as { code?: string } | null)?.code ?? "error";
  throw new Error(`[demo day rsvp] ${where} failed (${code})`);
}

/** The island team of a student: their island row's team; the sign-up's web team only when there is no island row. */
async function islandTeamId(member: MemberRow, regTeamId: string | null): Promise<string | null> {
  const { data: island, error } = await db().from(T.island).select("team_id").eq("edition", ED).eq("registration_member_id", member.id).maybeSingle();
  if (error) fail("island member", error);
  if (island) return (island as { team_id: string | null }).team_id ?? null;
  if (!regTeamId) return null;
  const { data: team, error: teamError } = await db().from(T.teams).select("id").eq("edition", ED).eq("hackathon_team_id", regTeamId).maybeSingle();
  if (teamError) fail("web team", teamError);
  return (team as { id: string } | null)?.id ?? null;
}

async function liveInvite(teamId: string): Promise<boolean> {
  const { data, error } = await db().from(T.invites).select("id").eq("edition", ED).eq("team_id", teamId).is("revoked_at", null).maybeSingle();
  if (error) fail("invite", error);
  return Boolean(data);
}

async function teamRow(teamId: string): Promise<TeamRow | null> {
  const { data, error } = await db().from(T.teams).select("id, element, slot, project_name").eq("id", teamId).maybeSingle();
  if (error) fail("team", error);
  return (data as TeamRow | null) ?? null;
}

/** The student behind a registration member, if their island team has a live invite. */
async function resolve(member: MemberRow, regTeamId: string | null): Promise<InvitedStudent | null> {
  const teamId = await islandTeamId(member, regTeamId);
  if (!teamId || !(await liveInvite(teamId))) return null;
  const team = await teamRow(teamId);
  if (!team) return null;
  return {
    registrationId: member.registration_id,
    memberId: member.id,
    fullName: member.full_name?.trim() || "",
    nickname: member.nickname?.trim() || null,
    teamId,
    teamName: team.project_name?.trim() || plotOf(team),
    element: team.element,
    plot: plotOf(team),
  };
}

async function firstMember(registrationId: string): Promise<MemberRow | null> {
  const { data, error } = await db().from(T.members).select("id, registration_id, position, full_name, nickname").eq("registration_id", registrationId);
  if (error) fail("members", error);
  return ((data as MemberRow[] | null) ?? []).sort((a, b) => a.position - b.position)[0] ?? null;
}

/** The signed-in student, when their team is invited to Demo Day; null otherwise. */
export async function findInvitedStudent(user: User): Promise<InvitedStudent | null> {
  const match = [`user_id.eq.${user.id}`];
  const discordId = extractDiscordIdentity(user)?.userId ?? null;
  if (discordId && /^\d{5,25}$/.test(discordId)) match.push(`discord_user_id.eq.${discordId}`);
  const { data, error } = await db()
    .from(T.regs)
    .select("id, team_id")
    .eq("event_slug", ELEMENTAL.slug)
    .eq("status", "paid")
    .or(match.join(","))
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) fail("registration", error);
  const reg = data as { id: string; team_id: string | null } | null;
  if (!reg) return null;
  const member = await firstMember(reg.id);
  return member ? resolve(member, reg.team_id) : null;
}

/** The student behind a registration member id, if still invited. */
export async function invitedStudentByMember(memberId: string): Promise<InvitedStudent | null> {
  const { data, error } = await db().from(T.members).select("id, registration_id, position, full_name, nickname").eq("id", memberId).maybeSingle();
  if (error) fail("member", error);
  const member = data as MemberRow | null;
  if (!member) {
    const tester = await liveTesterById(memberId);
    return tester ? testerToStudent(tester) : null;
  }
  const { data: reg, error: regError } = await db().from(T.regs).select("id, team_id, status").eq("id", member.registration_id).maybeSingle();
  if (regError) fail("registration", regError);
  const r = reg as { team_id: string | null; status: string } | null;
  if (!r || r.status !== "paid") return null;
  return resolve(member, r.team_id);
}

export async function loadRsvp(memberId: string): Promise<RsvpRow | null> {
  const { data, error } = await db().from(T.rsvps).select("*").eq("edition", ED).eq("registration_member_id", memberId).maybeSingle();
  if (error) fail("rsvp", error);
  return (data as RsvpRow | null) ?? null;
}

/** Coming or not. Saves on its own, so the parent link works right after "มา". Parent fields are kept. */
export async function saveAttendance(student: InvitedStudent, attending: boolean, now: Date = new Date()): Promise<void> {
  const stamp = now.toISOString();
  const { error } = await db()
    .from(T.rsvps)
    .upsert(
      {
        edition: ED,
        registration_member_id: student.memberId,
        registration_id: student.registrationId,
        team_id: student.teamId,
        attending,
        late: isLate(now),
        updated_at: stamp,
      },
      { onConflict: "edition,registration_member_id" },
    );
  if (error) fail("attendance", error);
}

export type DetailsResult = { state: "saved"; guestsSaved: number; guestsAlreadyListed: number } | { state: "not_attending" };

const GUEST_TYPE = { parent: "family", teacher: "school", other: "other" } as const;

type GuestEntry = RsvpForm["guests"][number];

function contactKey(raw: string): ["email" | "phone", string] | null {
  const c = parseContact(raw);
  if (!c) return null;
  return "email" in c ? ["email", c.email] : ["phone", c.phone];
}

/**
 * The letter request and the guests. Only while coming. The student's own list is
 * kept on their answer (rsvps.guests), so a guest another student listed first
 * still shows on both lists. The shared guest list gets one row per contact: it is
 * added when the first student lists them, handed to another student who still
 * lists them when its inviter drops them, and deleted only when no student lists
 * them. Rows staff or the public form made are never deleted.
 */
export async function saveRsvpDetails(student: InvitedStudent, form: RsvpForm, now: Date = new Date()): Promise<DetailsResult> {
  const row = await loadRsvp(student.memberId);
  if (!row?.attending) return { state: "not_attending" };
  const guests: GuestEntry[] = form.guests.map((g) => ({ ...g, name: g.name.trim(), contact: g.contact.trim() }));
  const { error } = await db()
    .from(T.rsvps)
    .update({
      letter_wanted: form.letterWanted,
      letter_school: form.letterWanted ? form.letterSchool?.trim() || null : null,
      letter_full_name_th: form.letterWanted ? form.letterFullNameTh?.trim() || null : null,
      guests,
      late: row.late || isLate(now),
      updated_at: now.toISOString(),
    })
    .eq("edition", ED)
    .eq("registration_member_id", student.memberId);
  if (error) fail("details", error);

  const keep = new Set(guests.map((g) => contactKey(g.contact)?.join(":")).filter(Boolean));
  // Guest rows this student created that they no longer list: hand over or delete.
  const { data: mine, error: mineError } = await db()
    .from(T.guests)
    .select("id, email, phone")
    .eq("event_slug", ELEMENTAL.slug)
    .eq("invited_by_member_id", student.memberId);
  if (mineError) fail("my guest rows", mineError);
  const dropped = ((mine as { id: string; email: string | null; phone: string | null }[] | null) ?? []).filter(
    (g) => !keep.has(g.email ? `email:${g.email}` : `phone:${g.phone}`),
  );
  if (dropped.length) {
    const { data: others, error: othersError } = await db().from(T.rsvps).select("registration_member_id, attending, guests").eq("edition", ED);
    if (othersError) fail("other lists", othersError);
    const listers = new Map<string, string>();
    for (const r of (others as { registration_member_id: string; attending: boolean; guests: GuestEntry[] | null }[] | null) ?? []) {
      if (r.registration_member_id === student.memberId || !r.attending) continue;
      for (const g of r.guests ?? []) {
        const k = contactKey(g.contact)?.join(":");
        if (k && !listers.has(k)) listers.set(k, r.registration_member_id);
      }
    }
    for (const g of dropped) {
      const k = g.email ? `email:${g.email}` : `phone:${g.phone}`;
      const heir = listers.get(k);
      const q = heir
        ? db().from(T.guests).update({ invited_by_member_id: heir }).eq("id", g.id).eq("invited_by_member_id", student.memberId)
        : db().from(T.guests).delete().eq("id", g.id).eq("invited_by_member_id", student.memberId);
      const { error: dropError } = await q;
      if (dropError) fail("guest drop", dropError);
    }
  }

  let guestsSaved = 0;
  let guestsAlreadyListed = 0;
  for (const g of guests) {
    const key = contactKey(g.contact);
    if (!key) continue;
    const [col, val] = key;
    const { data: existing, error: findError } = await db().from(T.guests).select("id, invited_by_member_id").eq("event_slug", ELEMENTAL.slug).eq(col, val).maybeSingle();
    if (findError) fail("guest lookup", findError);
    if (existing) {
      if ((existing as { invited_by_member_id: string | null }).invited_by_member_id !== student.memberId) guestsAlreadyListed += 1;
      continue;
    }
    const { error: insertError } = await db()
      .from(T.guests)
      .insert({
        event_slug: ELEMENTAL.slug,
        full_name: g.name,
        organisation: null,
        guest_type: GUEST_TYPE[g.relationship],
        [col]: val,
        companions: [],
        photo_ok: false,
        relationship: g.relationship === "other" ? g.relationshipOther?.trim() || GUEST_RELATIONSHIP_TH.other : GUEST_RELATIONSHIP_TH[g.relationship],
        invited_by_member_id: student.memberId,
      });
    if (insertError) {
      // Another form took the same contact a moment ago: it's listed, so this one isn't lost.
      if ((insertError as { code?: string }).code === "23505") guestsAlreadyListed += 1;
      else fail("guest insert", insertError);
    } else guestsSaved += 1;
  }
  // The invitation letter for school (Angpao, 2026-12-09): made, or updated, as soon as they ask.
  // Last, and never failing the answer: staff can issue it by hand if this hiccups.
  if (form.letterWanted && form.letterSchool && form.letterFullNameTh) {
    await issueLetter({ memberId: student.memberId, teamName: student.teamName }, form.letterSchool, form.letterFullNameTh, now).catch((error: unknown) =>
      console.error("[demo day rsvp] letter not issued", error instanceof Error ? error.message : "error"),
    );
  }
  return { state: "saved", guestsSaved, guestsAlreadyListed };
}

/** The guests this student listed, back in the form's shape (their own list, kept on their answer). */
export async function loadMyGuests(memberId: string): Promise<RsvpForm["guests"]> {
  const row = await loadRsvp(memberId);
  return row?.guests ?? [];
}

export type SignResult = "ok" | "not_drawn" | "not_attending" | "not_invited";

/**
 * The parent's hand-drawn signature. Strokes only: the server checks they look
 * drawn, renders the PNG itself and keeps both. Signing again replaces it.
 */
export async function saveParentSignature(
  memberId: string,
  input: { parentName: string; relationship: string; parentPhone: string; photoOk: boolean; strokes: unknown; mode: "in_person" | "link"; ip: string | null; userAgent: string | null },
  now: Date = new Date(),
): Promise<SignResult> {
  const check = validateStrokes(input.strokes);
  if (!check.ok) return "not_drawn";
  const student = await invitedStudentByMember(memberId);
  if (!student) return "not_invited";
  const row = await loadRsvp(memberId);
  if (!row?.attending) return "not_attending";
  const previousPath = row.parent_signature_path;

  const png = await sharp(Buffer.from(strokesToSvg(check.strokes))).png().toBuffer();
  // Each signature gets its own file, so an image always matches the row that points at it.
  const path = `${ED}/${memberId}/${now.getTime()}-${randomUUID().slice(0, 8)}.png`;
  const bucket = db().storage.from(SIGNATURE_BUCKET);
  const { error: uploadError } = await bucket.upload(path, png, { contentType: "image/png", upsert: false });
  if (uploadError) fail("signature upload", uploadError);
  const { data: updated, error } = await db()
    .from(T.rsvps)
    .update({
      parent_name: input.parentName.trim(),
      parent_relationship: input.relationship.trim(),
      parent_phone: normalisePhone(input.parentPhone),
      parent_photo_ok: input.photoOk,
      parent_signed_at: now.toISOString(),
      parent_sign_mode: input.mode,
      parent_signature_path: path,
      parent_signature_strokes: check.strokes,
      parent_ip: input.ip?.slice(0, 64) ?? null,
      parent_user_agent: input.userAgent?.slice(0, 300) ?? null,
      updated_at: now.toISOString(),
    })
    .eq("edition", ED)
    .eq("registration_member_id", memberId)
    .eq("attending", true)
    .select("registration_member_id");
  if (error) {
    await bucket.remove([path]).catch(() => undefined);
    fail("signature", error);
  }
  // The student switched to "ไม่มา" in the meantime: nothing was signed.
  if (!(updated as unknown[] | null)?.length) {
    await bucket.remove([path]).catch(() => undefined);
    return "not_attending";
  }
  if (previousPath && previousPath !== path) {
    await bucket.remove([previousPath]).catch(() => undefined);
  }
  return "ok";
}

function sameToken(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** The student behind a parent's link: only members of invited teams can match. */
export async function findByParentToken(token: string): Promise<{ student: InvitedStudent; rsvp: RsvpRow | null } | null> {
  const { data: invites, error } = await db().from(T.invites).select("team_id").eq("edition", ED).is("revoked_at", null);
  if (error) fail("invites", error);
  const teamIds = ((invites as { team_id: string }[] | null) ?? []).map((i) => i.team_id);
  const { data: members, error: memberError } = teamIds.length
    ? await db().from(T.island).select("registration_member_id").eq("edition", ED).in("team_id", teamIds)
    : { data: [], error: null };
  if (memberError) fail("island members", memberError);
  const ids = ((members as { registration_member_id: string | null }[] | null) ?? []).map((m) => m.registration_member_id).filter((v): v is string => Boolean(v));
  ids.push(...(await listTesters()).map((t) => t.id));
  const memberId = ids.find((id) => sameToken(demoDayParentToken(id), token));
  if (!memberId) return null;
  const student = await invitedStudentByMember(memberId);
  if (!student) return null;
  return { student, rsvp: await loadRsvp(memberId) };
}

// ---------------------------------------------------------------------------
// Admin (callers run requireAdmin first).

export type InviteListItem = { teamId: string; plot: string; teamName: string; element: string; invitedAt: string; revokedAt: string | null };

export async function listInvites(): Promise<InviteListItem[]> {
  const { data, error } = await db().from(T.invites).select("team_id, invited_at, revoked_at").eq("edition", ED);
  if (error) fail("invites", error);
  const rows = (data as { team_id: string; invited_at: string; revoked_at: string | null }[] | null) ?? [];
  const teams = await teamsById(rows.map((r) => r.team_id));
  return rows
    .map((r) => {
      const t = teams.get(r.team_id);
      return { teamId: r.team_id, plot: t ? plotOf(t) : "?", teamName: t?.project_name?.trim() || "?", element: t?.element ?? "?", invitedAt: r.invited_at, revokedAt: r.revoked_at };
    })
    .sort((a, b) => a.plot.localeCompare(b.plot));
}

async function teamsById(ids: string[]): Promise<Map<string, TeamRow>> {
  if (!ids.length) return new Map();
  const { data, error } = await db().from(T.teams).select("id, element, slot, project_name").in("id", ids);
  if (error) fail("teams", error);
  return new Map(((data as TeamRow[] | null) ?? []).map((t) => [t.id, t]));
}

/** A team by its plot label ("fire-88"), for the admin's invite box. */
export async function findTeamByPlot(plot: string): Promise<TeamRow | null> {
  const m = /^(earth|water|fire|air|aether)-(\d{1,3})$/i.exec(plot.trim());
  if (!m) return null;
  const { data, error } = await db().from(T.teams).select("id, element, slot, project_name").eq("edition", ED).eq("element", m[1].toLowerCase()).eq("slot", Number(m[2])).maybeSingle();
  if (error) fail("team by plot", error);
  return (data as TeamRow | null) ?? null;
}

export async function inviteTeam(teamId: string, adminId: string, now: Date = new Date()): Promise<void> {
  const { error } = await db()
    .from(T.invites)
    .upsert({ edition: ED, team_id: teamId, invited_at: now.toISOString(), invited_by: adminId, revoked_at: null }, { onConflict: "edition,team_id" });
  if (error) fail("invite team", error);
}

export async function revokeInvite(teamId: string, now: Date = new Date()): Promise<void> {
  const { error } = await db().from(T.invites).update({ revoked_at: now.toISOString() }).eq("edition", ED).eq("team_id", teamId);
  if (error) fail("revoke", error);
}

export type AdminStudent = {
  memberId: string;
  fullName: string;
  nickname: string | null;
  state: RsvpState;
  late: boolean;
  parentName: string | null;
  parentRelationship: string | null;
  parentPhone: string | null;
  parentSignedAt: string | null;
  parentSignMode: "in_person" | "link" | null;
  photoOk: boolean | null;
  letterWanted: boolean;
  letterSchool: string | null;
  letterFullNameTh: string | null;
  guests: number;
  answeredAt: string | null;
};
export type AdminTeam = { teamId: string; plot: string; teamName: string; element: string; revoked: boolean; students: AdminStudent[] };
export type AdminTotals = { invitedTeams: number; invitedStudents: number; coming: number; notComing: number; noAnswer: number; waitingParent: number; signed: number; letters: number };

export async function listAnswersForAdmin(): Promise<{ teams: AdminTeam[]; totals: AdminTotals }> {
  const invites = await listInvites();
  const teamIds = invites.map((i) => i.teamId);
  const totals: AdminTotals = { invitedTeams: invites.filter((i) => !i.revokedAt).length, invitedStudents: 0, coming: 0, notComing: 0, noAnswer: 0, waitingParent: 0, signed: 0, letters: 0 };
  const testers = await listTesters();
  if (!teamIds.length && !testers.length) return { teams: [], totals };
  const [islandRes, rsvpRes] = await Promise.all([
    teamIds.length
      ? db().from(T.island).select("registration_member_id, team_id").eq("edition", ED).in("team_id", teamIds)
      : Promise.resolve({ data: [], error: null }),
    db()
      .from(T.rsvps)
      .select("registration_member_id, team_id, attending, late, letter_wanted, letter_school, letter_full_name_th, answered_at, parent_name, parent_relationship, parent_phone, parent_signed_at, parent_sign_mode, parent_photo_ok, guests")
      .eq("edition", ED),
  ]);
  for (const r of [islandRes, rsvpRes]) if (r.error) fail("admin list", r.error);
  const rsvpRows = (rsvpRes.data as (RsvpRow & { team_id: string | null })[] | null) ?? [];
  const island = ((islandRes.data as { registration_member_id: string | null; team_id: string }[] | null) ?? []).filter((m) => m.registration_member_id) as {
    registration_member_id: string;
    team_id: string;
  }[];
  // Students who answered through their sign-up's team because they have no island row (never linked Discord).
  const onIsland = new Set(island.map((m) => m.registration_member_id));
  const invited = new Set(teamIds);
  for (const r of rsvpRows) {
    if (r.team_id && invited.has(r.team_id) && !onIsland.has(r.registration_member_id)) {
      island.push({ registration_member_id: r.registration_member_id, team_id: r.team_id });
      onIsland.add(r.registration_member_id);
    }
  }
  const memberIds = island.map((m) => m.registration_member_id);
  const { data: memberData, error: memberError } = memberIds.length
    ? await db().from(T.members).select("id, full_name, nickname").in("id", memberIds)
    : { data: [], error: null };
  if (memberError) fail("admin members", memberError);
  const names = new Map(((memberData as { id: string; full_name: string | null; nickname: string | null }[] | null) ?? []).map((m) => [m.id, m]));
  const rsvps = new Map(rsvpRows.map((r) => [r.registration_member_id, r]));
  const teams: AdminTeam[] = invites.map((inv) => {
    const students = island
      .filter((m) => m.team_id === inv.teamId)
      .map((m) => {
        const id = m.registration_member_id;
        const r = rsvps.get(id) ?? null;
        const n = names.get(id);
        return {
          memberId: id,
          fullName: n?.full_name?.trim() || "",
          nickname: n?.nickname?.trim() || null,
          state: rsvpState(r),
          late: r?.late ?? false,
          parentName: r?.parent_name ?? null,
          parentRelationship: r?.parent_relationship ?? null,
          parentPhone: r?.parent_phone ?? null,
          parentSignedAt: r?.parent_signed_at ?? null,
          parentSignMode: r?.parent_sign_mode ?? null,
          photoOk: r?.parent_photo_ok ?? null,
          letterWanted: Boolean(r?.attending && r.letter_wanted),
          letterSchool: r?.letter_school ?? null,
          letterFullNameTh: r?.letter_full_name_th ?? null,
          guests: r?.attending ? (r.guests?.length ?? 0) : 0,
          answeredAt: r?.answered_at ?? null,
        } satisfies AdminStudent;
      })
      .sort((a, b) => a.memberId.localeCompare(b.memberId));
    if (!inv.revokedAt) {
      for (const s of students) {
        totals.invitedStudents += 1;
        if (s.state === "none") totals.noAnswer += 1;
        if (s.state === "not_coming") totals.notComing += 1;
        if (s.state === "waiting_parent") totals.waitingParent += 1;
        if (s.state === "waiting_parent" || s.state === "done") totals.coming += 1;
        if (s.state === "done") totals.signed += 1;
        if (s.letterWanted) totals.letters += 1;
      }
    }
    return { teamId: inv.teamId, plot: inv.plot, teamName: inv.teamName, element: inv.element, revoked: Boolean(inv.revokedAt), students };
  });
  // Test links, under "Test", never in the totals.
  if (testers.length) {
    teams.push({
      teamId: "test",
      plot: "test",
      teamName: "Test links",
      element: "test",
      revoked: false,
      students: testers.map((t) => {
        const r = rsvps.get(t.id) ?? null;
        return {
          memberId: t.id,
          fullName: t.full_name,
          nickname: null,
          state: rsvpState(r),
          late: r?.late ?? false,
          parentName: r?.parent_name ?? null,
          parentRelationship: r?.parent_relationship ?? null,
          parentPhone: r?.parent_phone ?? null,
          parentSignedAt: r?.parent_signed_at ?? null,
          parentSignMode: r?.parent_sign_mode ?? null,
          photoOk: r?.parent_photo_ok ?? null,
          letterWanted: Boolean(r?.attending && r.letter_wanted),
          letterSchool: r?.letter_school ?? null,
          letterFullNameTh: r?.letter_full_name_th ?? null,
          guests: r?.attending ? (r.guests?.length ?? 0) : 0,
          answeredAt: r?.answered_at ?? null,
        } satisfies AdminStudent;
      }),
    });
  }
  return { teams, totals };
}

/** A 5-minute link to one signature image, for admins. */
export async function signatureSignedUrl(memberId: string): Promise<string | null> {
  const row = await loadRsvp(memberId);
  if (!row?.parent_signature_path) return null;
  const { data, error } = await db().storage.from(SIGNATURE_BUCKET).createSignedUrl(row.parent_signature_path, 300);
  if (error) fail("signed url", error);
  return data?.signedUrl ?? null;
}

/** One CSV cell: quoted, and never opened as a formula. */
function cell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** The invitation letters staff need to write: school, full Thai name, team, plot. */
export async function lettersCsv(): Promise<string> {
  const { teams } = await listAnswersForAdmin();
  const lines = ["school,full_name_th,team,plot"];
  for (const t of teams) {
    if (t.revoked) continue;
    for (const s of t.students) {
      if (!s.letterWanted) continue;
      lines.push([s.letterSchool ?? "", s.letterFullNameTh ?? "", t.teamName, t.plot].map(cell).join(","));
    }
  }
  return "﻿" + lines.join("\n") + "\n";
}
