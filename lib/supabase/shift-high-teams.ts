import type { SupabaseClient } from "@supabase/supabase-js";

import { MAX_MEMBERS, type Submission, type SubmissionStatus, type Team } from "@/lib/shift-high/teams";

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
export async function submitAnswer(
  client: SupabaseClient,
  input: { teamId: string; userId: string; boardId: string; elements: unknown[] },
): Promise<Submission> {
  const { data, error } = await client.rpc("shift_high_submit", {
    p_team: input.teamId,
    p_user: input.userId,
    p_board: input.boardId,
    p_elements: input.elements,
  });
  if (error) throw error;
  const row = (Array.isArray(data) ? data[0] : data) as SubmissionRow & { elements?: unknown };
  return toSubmission(row);
}

export type SubmissionWithElements = Submission & { elements: unknown[] };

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
  return (data as (SubmissionRow & { elements: unknown[] })[]).map((row) => ({ ...toSubmission(row), elements: row.elements }));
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
  latest: AnswerStatus | null;
};

export type AnswerStatus = Pick<Submission, "id" | "status" | "station" | "note" | "submittedAt">;

export function answerStatus(answer: Submission): AnswerStatus {
  return { id: answer.id, status: answer.status, station: answer.station, note: answer.note, submittedAt: answer.submittedAt };
}

/** The board's team as its member sees it; null when the board has no team or the caller is not in it. */
export async function boardTeamFor(client: SupabaseClient, boardId: string, userId: string): Promise<BoardTeam | null> {
  const team = await teamByBoard(client, boardId);
  if (!team) return null;
  const [members, answers] = await Promise.all([memberIds(client, team.id), listSubmissions(client, team.id, 5)]);
  if (!members.includes(userId)) return null;
  const latest = answers.find((a) => a.status !== "withdrawn") ?? null;
  return {
    teamId: team.id,
    name: team.name,
    station: team.station,
    latest: latest && answerStatus(latest),
  };
}
