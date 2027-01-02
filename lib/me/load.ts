import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { teamKey } from "@/lib/hackathon/elemental/research";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { isMentorRole } from "@/lib/shift-high/progress";
import { firstName, teamNow } from "@/lib/shift-high/teamPage";
import type { Submission, Team } from "@/lib/shift-high/teams";
import { ROUND_DISCORD_INVITE } from "@/lib/shift/discordInvite";
import { loadCertificateOwner } from "@/lib/supabase/elemental-feedback";
import { homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";
import { getRegistrationForResearch } from "@/lib/supabase/hackathon-research";
import { getAlumniMember } from "@/lib/supabase/shift-alumni-members";
import { enrollmentsFor } from "@/lib/supabase/shift-high-enrollments";
import { listSubmissions, teamForUser, teamShipSeed } from "@/lib/supabase/shift-high-teams";
import { listBoards, profilesById } from "@/lib/supabase/whiteboards";
import { type AppliedGrade, knownTcasYear, savedTcasYear } from "@/lib/tcas/year";
import { createServiceRoleClient } from "@/utils/supabase/server";

import type { TeamFacts } from "./high";
import type { MentorFacts } from "./mentor";
import { NO_FACTS, type MeFacts, type ShiftSeat } from "./programs";
import type { Board, Certificate, Project } from "./types";
import { ago } from "./when";

const reason = (error: unknown) =>
  (error as { code?: string } | null)?.code || (error instanceof Error ? error.message : "unknown");

/** An extra the page is fine without: logged, never counted as a failure. */
async function optional<T>(what: string, read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    console.error(`[me] ${what} unavailable`, reason(error));
    return fallback;
  }
}

/**
 * Everything /me needs to know about someone. Never throws: each lookup fails on its own, and
 * `incomplete` says so, so nobody is told "no program" because a table was unreachable.
 *
 * These tables are service-role only. Previews and staging have no service key on purpose
 * (docs/operations/DEPLOYMENT_SETUP.md): there only the roles, read with the session, are known.
 */
export async function loadMeFacts(user: User, session: SupabaseClient, now: Date): Promise<MeFacts> {
  let incomplete = false;
  const attempt = async <T>(what: string, read: () => Promise<T>, fallback: T): Promise<T> => {
    try {
      return await read();
    } catch (error) {
      incomplete = true;
      console.error(`[me] ${what} unavailable`, reason(error));
      return fallback;
    }
  };

  const rolesRead = attempt("roles", () => rolesOf(session, user.id), []);
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return { ...NO_FACTS, roles: await rolesRead, tcasYear: savedTcasYear(user.user_metadata), incomplete: true };
  }

  const db = createServiceRoleClient();
  const mentorRead = rolesRead.then((roles) => (roles.some(isMentorRole) ? attempt("review queue", () => mentorFacts(db), null) : null));
  const elementalRead = attempt("elemental", () => homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null), null);
  const [roles, mentor, team, enrollment, applications, alumni, payToken, hackathonMentor, boards, projects, certificates] = await Promise.all([
    rolesRead,
    mentorRead,
    attempt("shift high team", () => teamForUser(db, user.id), null),
    attempt("shift high enrolment", async () => (await enrollmentsFor(db, [user.id])).get(user.id) ?? null, null),
    attempt("shift applications", () => applicationsOf(db, user.id), []),
    attempt("shift alumni", () => alumniSeat(user.id), []),
    elementalRead,
    attempt("hackathon mentor", () => isHackathonMentor(db, user.id), false),
    attempt("whiteboards", () => boardsOf(user.id, now), []),
    elementalRead.then((token) => (token ? attempt("projects", () => projectsOf(db, token), []) : [])),
    elementalRead.then((token) => (token ? attempt("certificate", () => certificatesOf(user), []) : [])),
  ]);

  const high = team && (await teamFacts(db, team, user.id));
  return {
    roles,
    high,
    highEnrolled: enrollment !== null,
    contestWinner: enrollment === "free_contest",
    discord: high || enrollment !== null || mentor ? ROUND_DISCORD_INVITE : null,
    shift: [...applications.map(({ seat }) => seat), ...alumni],
    tcasYear: knownTcasYear(user.user_metadata, applications.map(({ applied }) => applied)),
    elemental: payToken !== null,
    hackathonMentor,
    mentor,
    things: {
      // The team's board is opened from the team's own block.
      boards: boards.filter((board) => board.href !== `/whiteboard/${team?.whiteboardId}`),
      projects,
      certificates,
    },
    incomplete,
  };
}

async function rolesOf(session: SupabaseClient, userId: string): Promise<string[]> {
  const { data, error } = await session.from("user_roles").select("role").eq("user_id", userId);
  if (error) throw error;
  return (data ?? []).map((row) => row.role as string);
}

/** The team's page, short: each part may be missing without losing the team. */
async function teamFacts(db: SupabaseClient, team: Team, viewerId: string): Promise<TeamFacts> {
  const [answers, shipSeed, people, boardEdits] = await Promise.all([
    optional("shift high answers", () => listSubmissions(db, team.id), []),
    teamShipSeed(db, team.id),
    optional("shift high people", () => peopleOf(db, team.id), []),
    optional("shift high board activity", () => boardEditsOf(db, team.whiteboardId), []),
  ]);
  const { sentBack } = teamNow(team, people.length, answers);
  return {
    team,
    shipSeed,
    viewerId,
    people,
    answers,
    sentBackElement: sentBack && (await optional("shift high answer", () => firstElementOf(db, sentBack), null)),
    boardEdits,
    discord: ROUND_DISCORD_INVITE,
  };
}

/** First names only: students are minors. */
async function peopleOf(db: SupabaseClient, teamId: string): Promise<TeamFacts["people"]> {
  const { data, error } = await db.from("shift_high_team_members").select("user_id, joined_at").eq("team_id", teamId).order("joined_at", { ascending: true });
  if (error) throw error;
  const rows = (data ?? []) as { user_id: string; joined_at: string }[];
  const profiles = await profilesById(rows.map((r) => r.user_id));
  return rows.map((r) => ({
    id: r.user_id,
    name: firstName(profiles[r.user_id]?.name),
    avatarUrl: profiles[r.user_id]?.avatarUrl ?? null,
    joinedAt: r.joined_at,
  }));
}

/** When each person last changed the board, from its newest changes. Never what they changed. */
async function boardEditsOf(db: SupabaseClient, boardId: string | null): Promise<TeamFacts["boardEdits"]> {
  if (!boardId) return [];
  const { data, error } = await db
    .from("whiteboard_changes")
    .select("user_id, created_at")
    .eq("whiteboard_id", boardId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  const latest = new Map<string, string>();
  for (const row of (data ?? []) as { user_id: string | null; created_at: string }[]) {
    if (row.user_id && !latest.has(row.user_id)) latest.set(row.user_id, row.created_at);
  }
  return [...latest].map(([userId, at]) => ({ userId, at }));
}

async function firstElementOf(db: SupabaseClient, answer: Submission): Promise<string | null> {
  const { data, error } = await db.from("shift_high_submissions").select("first:elements->0->>id").eq("id", answer.id).maybeSingle();
  if (error) throw error;
  return (data as { first: string | null } | null)?.first ?? null;
}

async function mentorFacts(db: SupabaseClient): Promise<MentorFacts> {
  const [teams, pending] = await Promise.all([
    db.from("shift_high_teams").select("id, name, station, danger_since, danger_note"),
    db.from("shift_high_submissions").select("team_id, station, submitted_at").eq("status", "pending").order("submitted_at", { ascending: true }),
  ]);
  if (teams.error) throw teams.error;
  if (pending.error) throw pending.error;
  return {
    teams: (teams.data ?? []).map((t) => ({ id: t.id, name: t.name, station: t.station, dangerSince: t.danger_since, dangerNote: t.danger_note })),
    pending: (pending.data ?? []).map((p) => ({ teamId: p.team_id, station: p.station, submittedAt: p.submitted_at })),
    discord: ROUND_DISCORD_INVITE,
  };
}

/** SHIFT applications linked to the account, except declined ones: the seat, and the grade they gave. */
async function applicationsOf(db: SupabaseClient, userId: string): Promise<{ seat: ShiftSeat; applied: AppliedGrade }[]> {
  const { data, error } = await db
    .from("shift_applications")
    .select("cohort, status, paid_at, join_token, grade, created_at")
    .eq("user_id", userId)
    .neq("status", "declined");
  if (error) throw error;
  return (data ?? []).map((row) => ({
    seat: {
      cohort: row.cohort as string,
      joinToken: (row.join_token as string | null) ?? null,
      confirmed: row.status === "accepted" || Boolean(row.paid_at),
    },
    applied: { grade: row.grade, createdAt: row.created_at as string },
  }));
}

/** The round someone told the alumni page they did, whether or not staff confirmed it. */
async function alumniSeat(userId: string): Promise<ShiftSeat[]> {
  const member = await getAlumniMember(userId);
  if (!member || member.status === "declined") return [];
  const confirmed = member.status === "confirmed";
  return [{ cohort: member.cohort, joinToken: null, confirmed, claimed: !confirmed }];
}

async function isHackathonMentor(db: SupabaseClient, userId: string): Promise<boolean> {
  const { data, error } = await db.from("mentor_profiles").select("id").eq("user_id", userId).eq("is_approved", true).limit(1);
  if (error) throw error;
  return Boolean(data?.length);
}

async function boardsOf(userId: string, now: Date): Promise<Board[]> {
  // listBoards reads only the id.
  const boards = await listBoards({ id: userId, name: "", avatarUrl: null, isAdmin: false });
  return boards.map((b) => ({ href: `/whiteboard/${b.id}`, title: b.title, when: `แก้ล่าสุด ${ago(b.updatedAt, now)}`, thumbnail: b.thumbnail }));
}

/** The hackathon project the person's team handed in. */
async function projectsOf(db: SupabaseClient, payToken: string): Promise<Project[]> {
  const reg = await getRegistrationForResearch(payToken);
  if (!reg) return [];
  const { data, error } = await db
    .from("hackathon_event_handins")
    .select("id, project_name, problem_th, description, cover_image_url, prototype_url, is_published")
    .eq("event_slug", ELEMENTAL.slug)
    .eq("team_key", teamKey(reg.teamId, reg.id))
    .maybeSingle();
  if (error) throw error;
  if (!data) return [];
  return [
    {
      key: data.id,
      name: data.project_name,
      about: data.problem_th || data.description || "",
      cover: data.cover_image_url,
      gallery: data.is_published ? `/hackathon/elemental/gallery/${data.id}` : null,
      prototype: webLink(data.prototype_url),
    },
  ];
}

/** Students typed this address: only a web page may become a link. */
function webLink(raw: string | null): string | null {
  try {
    const url = new URL(raw ?? "");
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

/** The certificate, or what is left to do for it. None when the team never handed in. */
async function certificatesOf(user: User): Promise<Certificate[]> {
  const state = (await loadCertificateOwner(user))?.state;
  if (!state || state.gate === "no_handin") return [];
  const ready = state.gate === "open" && Boolean(state.feedback?.submittedAt && state.feedback.certificateName);
  const todo = state.gate === "parent" ? "รอผู้ปกครองยืนยันก่อน แล้วจะเปิดได้" : "ตอบแบบสอบถามสั้นๆ แล้วรับได้เลย";
  return [
    {
      name: `เกียรติบัตร ${ELEMENTAL.edition} Hackathon`,
      todo: ready ? null : todo,
      href: "/hackathon/elemental/certificate",
      image: ready ? "/hackathon/elemental/certificate/image/print" : null,
    },
  ];
}
