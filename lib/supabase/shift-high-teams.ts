import type { SupabaseClient } from "@supabase/supabase-js";

import type { CoachAnswer, CoachTeam } from "@/lib/shift-high/coachPrompt";
import { seedFromId } from "@/lib/shift-high/rocket";
import type { TeamShipRow } from "@/lib/shift-high/teamShips";
import { answerText, MAX_MEMBERS, type Submission, type SubmissionStatus, type Team } from "@/lib/shift-high/teams";

/**
 * Database access for SHIFT High teams and their station answers
 * (supabase/migrations/20261221120000_shift_high_teams.sql).
 * Every table is service-role only: callers check who is asking first.
 */

/** Missing until the migration reaches this database; reads then show nothing instead of failing. */
const MISSING = new Set(["42P01", "PGRST205", "PGRST202", "42883"]);
const isMissing = (error: { code?: string } | null) => Boolean(error && MISSING.has(error.code ?? ""));

const TEAM_COLUMNS = "id, name, project, whiteboard_id, station, danger_since, danger_note, invite_token, created_at";

type TeamRow = {
  id: string;
  name: string;
  project: string | null;
  whiteboard_id: string | null;
  station: number;
  danger_since: string | null;
  danger_note: string | null;
  invite_token: string;
  created_at: string;
};

const toTeam = (row: TeamRow): Team => ({
  id: row.id,
  name: row.name,
  project: row.project,
  whiteboardId: row.whiteboard_id,
  station: row.station,
  dangerSince: row.danger_since,
  dangerNote: row.danger_note,
  inviteToken: row.invite_token,
  createdAt: row.created_at,
});

const SUBMISSION_COLUMNS = "id, team_id, station, whiteboard_id, submitted_by, submitted_at, status, reviewed_by, reviewed_at, note";

type SubmissionRow = {
  id: string;
  team_id: string;
  station: number;
  whiteboard_id: string | null;
  submitted_by: string | null;
  submitted_at: string;
  status: SubmissionStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  note: string | null;
};

const toSubmission = (row: SubmissionRow): Submission => ({
  id: row.id,
  teamId: row.team_id,
  station: row.station,
  whiteboardId: row.whiteboard_id,
  submittedBy: row.submitted_by,
  submittedAt: row.submitted_at,
  status: row.status,
  reviewedBy: row.reviewed_by,
  reviewedAt: row.reviewed_at,
  note: row.note,
});

async function oneTeam(query: PromiseLike<{ data: unknown; error: { code?: string } | null }>): Promise<Team | null> {
  const { data, error } = await query;
  if (isMissing(error)) return null;
  if (error) throw error;
  return data ? toTeam(data as TeamRow) : null;
}

/** The team this person is in, or null. */
export async function teamForUser(client: SupabaseClient, userId: string): Promise<Team | null> {
  const { data, error } = await client.from("shift_high_team_members").select("team_id").eq("user_id", userId).maybeSingle();
  if (isMissing(error)) return null;
  if (error) throw error;
  if (!data) return null;
  return teamById(client, (data as { team_id: string }).team_id);
}

export async function teamById(client: SupabaseClient, teamId: string): Promise<Team | null> {
  return oneTeam(client.from("shift_high_teams").select(TEAM_COLUMNS).eq("id", teamId).maybeSingle());
}

export async function teamByToken(client: SupabaseClient, token: string): Promise<Team | null> {
  return oneTeam(client.from("shift_high_teams").select(TEAM_COLUMNS).eq("invite_token", token).maybeSingle());
}

/** The team whose whiteboard this is, or null. */
export async function teamByBoard(client: SupabaseClient, boardId: string): Promise<Team | null> {
  return oneTeam(client.from("shift_high_teams").select(TEAM_COLUMNS).eq("whiteboard_id", boardId).maybeSingle());
}

export async function memberIds(client: SupabaseClient, teamId: string): Promise<string[]> {
  const { data, error } = await client
    .from("shift_high_team_members")
    .select("user_id")
    .eq("team_id", teamId)
    .order("joined_at", { ascending: true });
  if (isMissing(error)) return [];
  if (error) throw error;
  return (data ?? []).map((r) => (r as { user_id: string }).user_id);
}

/** Every team with how many people are in it, newest first. For mentors. */
export async function listTeams(client: SupabaseClient): Promise<(Team & { memberCount: number })[]> {
  const { data, error } = await client
    .from("shift_high_teams")
    .select(`${TEAM_COLUMNS}, shift_high_team_members(count)`)
    .order("created_at", { ascending: false });
  if (isMissing(error)) return [];
  if (error) throw error;
  return (data ?? []).map((row) => {
    const r = row as TeamRow & { shift_high_team_members: { count: number }[] | null };
    return { ...toTeam(r), memberCount: r.shift_high_team_members?.[0]?.count ?? 0 };
  });
}

/** Makes a team with its maker as the first member. Null when the maker is already in a team. */
export async function createTeam(
  client: SupabaseClient,
  input: { name: string; project: string | null; createdBy: string },
): Promise<Team | null> {
  const { data, error } = await client
    .from("shift_high_teams")
    .insert({ name: input.name, project: input.project, created_by: input.createdBy })
    .select(TEAM_COLUMNS)
    .single();
  if (error) throw error;
  const team = toTeam(data as TeamRow);
  const joined = await client.from("shift_high_team_members").insert({ team_id: team.id, user_id: input.createdBy });
  if (joined.error) {
    // Undo: the maker was already in a team (23505 on the one-team-per-person index), or something else failed.
    await client.from("shift_high_teams").delete().eq("id", team.id);
    if (joined.error.code === "23505") return null;
    throw joined.error;
  }
  return team;
}

export type JoinOutcome = "joined" | "already" | "other-team" | "full";

export async function joinTeam(client: SupabaseClient, teamId: string, userId: string): Promise<JoinOutcome> {
  const current = await client.from("shift_high_team_members").select("team_id").eq("user_id", userId).maybeSingle();
  if (current.error) throw current.error;
  if (current.data) return (current.data as { team_id: string }).team_id === teamId ? "already" : "other-team";
  const { count, error: countError } = await client
    .from("shift_high_team_members")
    .select("user_id", { count: "exact", head: true })
    .eq("team_id", teamId);
  if (countError) throw countError;
  if ((count ?? 0) >= MAX_MEMBERS) return "full";
  const { error } = await client.from("shift_high_team_members").insert({ team_id: teamId, user_id: userId });
  if (error?.code === "23505") {
    // Joined somewhere in the meantime: a double tap on this team's link, or another team.
    const now = await client.from("shift_high_team_members").select("team_id").eq("user_id", userId).maybeSingle();
    return (now.data as { team_id: string } | null)?.team_id === teamId ? "already" : "other-team";
  }
  if (error) throw error;
  return "joined";
}

export async function leaveTeam(client: SupabaseClient, teamId: string, userId: string): Promise<void> {
  const { error } = await client.from("shift_high_team_members").delete().eq("team_id", teamId).eq("user_id", userId);
  if (error) throw error;
}

/** A new invite link: the old one stops working. People already in the team stay. */
export async function rotateInvite(client: SupabaseClient, teamId: string): Promise<string> {
  const token = crypto.randomUUID().replace(/-/g, "");
  const { error } = await client.from("shift_high_teams").update({ invite_token: token, updated_at: new Date().toISOString() }).eq("id", teamId);
  if (error) throw error;
  return token;
}

export type TeamPatch = {
  name?: string;
  project?: string | null;
  whiteboardId?: string | null;
  station?: number;
  danger?: { on: true; note: string | null } | { on: false };
};

/** Returns false when the board already belongs to another team. */
export async function updateTeam(client: SupabaseClient, teamId: string, patch: TeamPatch): Promise<boolean> {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.project !== undefined) row.project = patch.project;
  if (patch.whiteboardId !== undefined) row.whiteboard_id = patch.whiteboardId;
  if (patch.station !== undefined) row.station = patch.station;
  if (patch.danger) {
    row.danger_since = patch.danger.on ? new Date().toISOString() : null;
    row.danger_note = patch.danger.on ? patch.danger.note : null;
  }
  const { error } = await client.from("shift_high_teams").update(row).eq("id", teamId);
  if (error?.code === "23505") return false;
  if (error) throw error;
  return true;
}

/**
 * Lets every team member draw on the team's board: adds them as editors, and raises viewers
 * to editors. Owners and editors are left as they are.
 */
export async function shareBoardWithTeam(client: SupabaseClient, boardId: string, userIds: string[]): Promise<void> {
  if (userIds.length === 0) return;
  const [{ data: board, error: boardError }, { data: members, error: membersError }] = await Promise.all([
    client.from("whiteboards").select("owner_id").eq("id", boardId).maybeSingle(),
    client.from("whiteboard_members").select("user_id, role").eq("whiteboard_id", boardId).in("user_id", userIds),
  ]);
  if (boardError) throw boardError;
  if (membersError) throw membersError;
  if (!board) return;
  const role = new Map((members ?? []).map((m) => [m.user_id as string, m.role as string]));
  const rows = userIds
    .filter((id) => id !== board.owner_id && role.get(id) !== "editor")
    .map((id) => ({ whiteboard_id: boardId, user_id: id, role: "editor" }));
  if (rows.length === 0) return;
  const { error } = await client.from("whiteboard_members").upsert(rows, { onConflict: "whiteboard_id,user_id" });
  if (error) throw error;
}

/** The ids of the elements each answer held (for updating an answer from the board). */
async function answerElementIds(client: SupabaseClient, submissionIds: string[]): Promise<Map<string, string[]>> {
  if (submissionIds.length === 0) return new Map();
  const { data, error } = await client.from("shift_high_submissions").select("id, elements").in("id", submissionIds);
  if (error) throw error;
  return new Map(
    (data ?? []).map((row) => [
      row.id as string,
      ((row.elements as { id?: unknown }[]) ?? []).map((el) => el?.id).filter((id): id is string => typeof id === "string"),
    ]),
  );
}

/** A team's answers without their elements, newest first. */
export async function listSubmissions(client: SupabaseClient, teamId: string, limit = 30): Promise<Submission[]> {
  const { data, error } = await client
    .from("shift_high_submissions")
    .select(SUBMISSION_COLUMNS)
    .eq("team_id", teamId)
    .order("submitted_at", { ascending: false })
    .limit(limit);
  if (isMissing(error)) return [];
  if (error) throw error;
  return (data as SubmissionRow[]).map(toSubmission);
}

/** Sends an answer for the team's current station, replacing one still waiting. */
/** Working one station ahead needs migration 20261221150000; until then only the current station can be answered. */
export class WorkAheadUnavailable extends Error {}

/**
 * Sends an answer for `station`: the team's current one, or the next while the current one waits
 * (shift_high_submit checks both). Replaces a waiting answer for the same station.
 */
export async function submitAnswer(
  client: SupabaseClient,
  input: { teamId: string; userId: string; boardId: string; elements: unknown[]; station: number; current: number },
): Promise<Submission> {
  const base = { p_team: input.teamId, p_user: input.userId, p_board: input.boardId, p_elements: input.elements };
  let { data, error } = await client.rpc("shift_high_submit", { ...base, p_station: input.station });
  if (error?.code === "PGRST202") {
    // The 5-argument function is not on this database yet.
    if (input.station !== input.current) throw new WorkAheadUnavailable("work ahead is not available yet");
    ({ data, error } = await client.rpc("shift_high_submit", base));
  }
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as SubmissionRow & { elements?: unknown };
  return toSubmission(row);
}

export type SubmissionWithElements = Submission & {
  elements: unknown[];
  /** How many times the team has sent an answer for this station, this one included (2+ = updated). */
  attempt?: number;
};

/** Answers waiting for a mentor, oldest first, with their elements. */
export async function pendingQueue(client: SupabaseClient, limit = 40): Promise<SubmissionWithElements[]> {
  const { data, error } = await client
    .from("shift_high_submissions")
    .select(`${SUBMISSION_COLUMNS}, elements`)
    .eq("status", "pending")
    .order("submitted_at", { ascending: true })
    .limit(limit);
  if (isMissing(error)) return [];
  if (error) throw error;
  const rows = (data as (SubmissionRow & { elements: unknown[] })[]).map((row) => ({ ...toSubmission(row), elements: row.elements }));
  // A team that worked ahead has two waiting; mentors review them in station order, so only the
  // lower one shows. Approving it moves the ship, and the next one shows on the next load.
  const lowest = new Map<string, number>();
  for (const r of rows) lowest.set(r.teamId, Math.min(lowest.get(r.teamId) ?? Infinity, r.station));
  const shown = rows.filter((r) => r.station === lowest.get(r.teamId));
  // Every answer is kept: count earlier ones for the same station, so mentors see it was updated.
  const teams = [...new Set(shown.map((r) => r.teamId))];
  const counts = new Map<string, number>();
  if (teams.length) {
    const { data: all, error: countError } = await client.from("shift_high_submissions").select("team_id, station").in("team_id", teams);
    if (countError) throw countError;
    for (const a of all ?? []) {
      const key = `${a.team_id}:${a.station}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return shown.map((r) => ({ ...r, attempt: counts.get(`${r.teamId}:${r.station}`) ?? 1 }));
}

export async function getSubmission(client: SupabaseClient, id: string): Promise<SubmissionWithElements | null> {
  const { data, error } = await client
    .from("shift_high_submissions")
    .select(`${SUBMISSION_COLUMNS}, elements`)
    .eq("id", id)
    .maybeSingle();
  if (isMissing(error)) return null;
  if (error) throw error;
  if (!data) return null;
  const row = data as SubmissionRow & { elements: unknown[] };
  return { ...toSubmission(row), elements: row.elements };
}

export type ReviewOutcome = { teamId: string; station: number; status: "approved" | "returned" } | null;

/** Approves (the ship moves on) or sends back with a note. Null when the answer was no longer waiting. */
export async function reviewSubmission(
  client: SupabaseClient,
  input: { id: string; reviewerId: string; approve: boolean; note: string | null },
): Promise<ReviewOutcome> {
  const { data, error } = await client.rpc("shift_high_review_submission", {
    p_submission: input.id,
    p_reviewer: input.reviewerId,
    p_approve: input.approve,
    p_note: input.note,
  });
  if (error) throw error;
  const row = (data as { team_id: string; station: number; status: "approved" | "returned" }[] | null)?.[0];
  return row ? { teamId: row.team_id, station: row.station, status: row.status } : null;
}

/** What a team member sees on the team's board: the team, its station, and its newest answer. */
export type BoardTeam = {
  teamId: string;
  name: string;
  station: number;
  /** The newest answer for the team's current station (not one that was replaced). */
  current: BoardAnswer | null;
  /** The newest answer for the next station, sent while the current one waits for a mentor. */
  ahead: BoardAnswer | null;
  /** The team's rocket design, for the ship on the board's minimap. */
  shipSeed: number;
  /** The team's own project line and newest answers, for the ถาม AI prompt (never names or emails). */
  coach: CoachTeam;
};

export type AnswerStatus = Pick<Submission, "id" | "status" | "station" | "note" | "submittedAt">;

/** An answer as the board needs it: which elements it held, so the team can update it in place. */
export type BoardAnswer = AnswerStatus & { elementIds: string[] };

export function answerStatus(answer: Submission): AnswerStatus {
  return { id: answer.id, status: answer.status, station: answer.station, note: answer.note, submittedAt: answer.submittedAt };
}

/** The board's team as its member sees it; null when the board has no team or the caller is not in it. */
export async function boardTeamFor(client: SupabaseClient, boardId: string, userId: string): Promise<BoardTeam | null> {
  const team = await teamByBoard(client, boardId);
  if (!team) return null;
  const [members, answers, shipSeed] = await Promise.all([
    memberIds(client, team.id),
    listSubmissions(client, team.id, 10),
    teamShipSeed(client, team.id),
  ]);
  if (!members.includes(userId)) return null;
  // Newest first: the first live answer for each station is the one that counts.
  const newest = (station: number) => answers.find((a) => a.status !== "withdrawn" && a.station === station) ?? null;
  const current = newest(team.station);
  const ahead = newest(team.station + 1);
  const ids = await answerElementIds(client, [current?.id, ahead?.id].filter((id): id is string => Boolean(id)));
  const withIds = (a: Submission | null): BoardAnswer | null => a && { ...answerStatus(a), elementIds: ids.get(a.id) ?? [] };
  return {
    teamId: team.id,
    name: team.name,
    station: team.station,
    current: withIds(current),
    ahead: withIds(ahead),
    shipSeed,
    coach: { project: team.project, station: team.station, answers: await coachAnswers(client, answers) },
  };
}

/**
 * The newest live answer per station, with its words, for the ถาม AI prompt. `answers` is the
 * team's own list, newest first; only those few rows' elements are read.
 */
export async function coachAnswers(client: SupabaseClient, answers: readonly Submission[]): Promise<CoachAnswer[]> {
  const newest = new Map<number, Submission>();
  for (const a of answers) if (a.status !== "withdrawn" && !newest.has(a.station)) newest.set(a.station, a);
  const ids = [...newest.values()].map((a) => a.id);
  const texts = new Map<string, string>();
  if (ids.length > 0) {
    const { data, error } = await client.from("shift_high_submissions").select("id, elements").in("id", ids);
    // Without the words the prompt still works, so a failed read only leaves them out.
    if (!error) for (const row of (data ?? []) as { id: string; elements: unknown }[]) {
      texts.set(row.id, Array.isArray(row.elements) ? answerText(row.elements) : "");
    }
  }
  return [...newest.values()].map((a) => ({ station: a.station, status: a.status, note: a.note, text: texts.get(a.id) || null }));
}

/** The ถาม AI context for a team, from its own row and answers. */
export async function coachTeamFor(client: SupabaseClient, team: Pick<Team, "id" | "project" | "station">): Promise<CoachTeam> {
  return { project: team.project, station: team.station, answers: await coachAnswers(client, await listSubmissions(client, team.id, 10)) };
}

/**
 * The team's rocket seed (lib/shift-high/rocket.ts). Until the team rolls one, or while the
 * ship_seed column is missing (migration 20261221130000 not applied), its id picks the look.
 */
export async function teamShipSeed(client: SupabaseClient, teamId: string): Promise<number> {
  const { data, error } = await client.from("shift_high_teams").select("ship_seed").eq("id", teamId).maybeSingle();
  const seed = !error ? (data as { ship_seed: number | null } | null)?.ship_seed : null;
  return seed ?? seedFromId(teamId);
}

/**
 * Every team's public ship for the shared map: id, name, station and rocket seed, one query.
 * Only these columns are read, so a board, answers, notes, members or the black hole never leave
 * here (lib/shift-high/teamShips.ts narrows them again). Without ship_seed (migration
 * 20261221130000 not applied) it reads the rest and the ids pick the looks.
 */
export async function listTeamShipRows(client: SupabaseClient): Promise<TeamShipRow[]> {
  const first = await client.from("shift_high_teams").select("id, name, station, ship_seed");
  const { data, error } = first.error?.code === "42703" ? await client.from("shift_high_teams").select("id, name, station") : first;
  if (isMissing(error)) return [];
  if (error) throw error;
  return (data ?? []) as TeamShipRow[];
}

/** Saves a rolled design. False while the column is missing. */
export async function setTeamShipSeed(client: SupabaseClient, teamId: string, seed: number): Promise<boolean> {
  const { error } = await client.from("shift_high_teams").update({ ship_seed: seed }).eq("id", teamId);
  if (error?.code === "42703" || error?.code === "PGRST204") return false;
  if (error) throw error;
  return true;
}

/**
 * Board access follows the team (Big, 21 Dec: "will teammates always have access to the team's
 * board?"). Joining makes someone an editor; this is the other half: after someone leaves, it
 * takes them off the team's board. If they owned it, the member who joined earliest becomes the
 * owner, so the board stays with the team. With nobody left, it stays with them and leaves the team.
 */
export async function leaveTeamBoard(client: SupabaseClient, boardId: string, userId: string, remaining: string[]): Promise<void> {
  const { data: board, error } = await client.from("whiteboards").select("owner_id").eq("id", boardId).maybeSingle();
  if (error) throw error;
  if (!board) return;
  if (board.owner_id !== userId) {
    const { error: removeError } = await client.from("whiteboard_members").delete().eq("whiteboard_id", boardId).eq("user_id", userId);
    if (removeError) throw removeError;
    return;
  }
  const heir = remaining[0];
  if (!heir) {
    // Nobody left: the board stays with them, but it is no longer a team board.
    const { error: unlinkError } = await client.from("shift_high_teams").update({ whiteboard_id: null }).eq("whiteboard_id", boardId);
    if (unlinkError) throw unlinkError;
    return;
  }
  const { error: ownerError } = await client.from("whiteboards").update({ owner_id: heir }).eq("id", boardId).eq("owner_id", userId);
  if (ownerError) throw ownerError;
  // The owner has no member row; the old owner keeps no seat.
  const { error: seatError } = await client.from("whiteboard_members").delete().eq("whiteboard_id", boardId).eq("user_id", heir);
  if (seatError) throw seatError;
}

/**
 * Why a change to a team board is refused, or null. While a board belongs to a team, nobody can
 * delete it, and a teammate can't be made a viewer or leave the board on their own: leaving the
 * team is the way. (The owner removing a teammate in Share takes them out of the team too.)
 */
export async function teamBoardLock(
  client: SupabaseClient,
  boardId: string,
  change: { kind: "delete-board" } | { kind: "member"; userId: string },
): Promise<string | null> {
  const team = await teamByBoard(client, boardId);
  if (!team) return null;
  if (change.kind === "delete-board") return "บอร์ดนี้เป็นบอร์ดของทีม ลบไม่ได้ขณะที่ทีมยังอยู่";
  const members = await memberIds(client, team.id);
  return members.includes(change.userId) ? "คนในทีมออกจากบอร์ดทีมได้ด้วยการออกจากทีมเท่านั้น" : null;
}
