import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { SCORE_FIELDS, type JudgeKey, type ScoreRow, type Scores, type ScoringTeamSource } from "@/lib/hackathon/elemental/final-score";
import { ownerTeamLabel } from "@/lib/hackathon/elemental/owner-feed";
import { parseOwnerElement, type OwnerElement } from "@/lib/hackathon/elemental/owner-link";
import { createAdminClient } from "@/utils/supabase/admin";

import { loadBoardNames } from "./elemental-owner-feed";

/**
 * Final scores storage (HAC-107), service role only. Server code calls these
 * after checking who the caller is: the judge route with the owner's signed
 * session, the staff page with requireAdmin.
 *
 * Reads only the columns the judge payload needs from the team and hand-in
 * tables (elemental_teams: id, hackathon_team_id, element, handin_url,
 * finalist_at;
 * hackathon_event_teams: board_name, leaderboard_hidden; hackathon_event_handins:
 * team_id, project_name, video_url, description, prototype_url). No member,
 * registration, note, memo, voice or rank table is read here.
 */

export const FINAL_SCORES_MIGRATION = "20261209000000_elemental_final_scores.sql";
export const FINALISTS_MIGRATION = "20261209170000_elemental_finalists.sql";
const EDITION = ELEMENTAL.slug;
const SCORE_COLUMNS = `team_id, judge, ${SCORE_FIELDS.join(", ")}, comment, entered_by, updated_at`;

type Db = ReturnType<typeof createAdminClient>;

export class FinalScoresLockedError extends Error {
  constructor() {
    super("elemental_final_scores_locked");
  }
}

export function isMissingRelation(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return ["42P01", "PGRST205", "42703"].includes(error.code ?? "") || /does not exist|could not find/i.test(error.message ?? "");
}

type TeamRow = { id: string; hackathon_team_id: string | null; element: string; handin_url: string | null; finalist_at?: string | null };
type HandinRow = { team_id: string | null; project_name: string | null; video_url: string | null; description: string | null; prototype_url: string | null };

export type ScoringTeam = ScoringTeamSource & { handedIn: boolean; finalist: boolean; /** When staff ticked it as a finalist; null when not one. */ finalistAt: string | null };

const TEAM_COLUMNS = "id, hackathon_team_id, element, handin_url";

/**
 * Live teams of these elements (or all) with their hand-in. `handedIn` is false
 * for a team with neither hand-in; `finalist` is true when staff marked it
 * (elemental_teams.finalist_at). Before the finalists migration is applied
 * every team reads as not a finalist, so judges see no team rather than all.
 */
export async function loadScoringTeams(elements: OwnerElement[] | "all", db: Db = createAdminClient()): Promise<ScoringTeam[]> {
  if (elements !== "all" && elements.length === 0) return [];
  const read = (columns: string) => {
    let query = db.from("elemental_teams").select(columns).eq("edition", EDITION).neq("status", "archived");
    if (elements !== "all") query = query.in("element", elements);
    return query.order("created_at", { ascending: true }).range(0, 499);
  };
  let { data, error } = await read(`${TEAM_COLUMNS}, finalist_at`);
  if (error && isMissingRelation(error)) ({ data, error } = await read(TEAM_COLUMNS));
  if (error) throw error;
  const teams = (data ?? []) as unknown as TeamRow[];
  const hackathonIds = teams.map((t) => t.hackathon_team_id).filter((id): id is string => Boolean(id));
  const [names, handins] = await Promise.all([loadBoardNames(db, hackathonIds), loadHandins(db, hackathonIds)]);
  return teams.flatMap((t) => {
    const element = parseOwnerElement(t.element);
    if (!element) return [];
    const board = t.hackathon_team_id ? names.get(t.hackathon_team_id) : undefined;
    const { label } = ownerTeamLabel({ id: t.id, hackathonTeamId: t.hackathon_team_id, boardName: board?.name ?? null, boardHidden: board?.hidden ?? false });
    const h = t.hackathon_team_id ? handins.get(t.hackathon_team_id) : undefined;
    const handin = h ? { projectName: h.project_name, videoUrl: h.video_url, description: h.description, prototypeUrl: h.prototype_url } : null;
    return [{ id: t.id, label, element, handin, botClipUrl: t.handin_url, handedIn: Boolean(h) || Boolean(t.handin_url), finalist: Boolean(t.finalist_at), finalistAt: t.finalist_at ?? null }];
  });
}

/** True once the finalists column exists in this database. */
export async function finalistsReady(db: Db = createAdminClient()): Promise<boolean> {
  const { error } = await db.from("elemental_teams").select("finalist_at").eq("edition", EDITION).range(0, 0);
  if (error && isMissingRelation(error)) return false;
  if (error) throw error;
  return true;
}

/** Marks (or unmarks) one live team of the edition as a finalist. Returns false when no such team. */
export async function setTeamFinalist(teamId: string, finalist: boolean, db: Db = createAdminClient()): Promise<boolean> {
  const { data, error } = await db
    .from("elemental_teams")
    .update({ finalist_at: finalist ? new Date().toISOString() : null })
    .eq("id", teamId)
    .eq("edition", EDITION)
    .neq("status", "archived")
    .select("id");
  if (error) throw error;
  return (data ?? []).length > 0;
}

async function loadHandins(db: Db, hackathonIds: string[]): Promise<Map<string, HandinRow>> {
  const out = new Map<string, HandinRow>();
  if (hackathonIds.length === 0) return out;
  const { data, error } = await db
    .from("hackathon_event_handins")
    .select("team_id, project_name, video_url, description, prototype_url")
    .eq("event_slug", EDITION)
    .in("team_id", hackathonIds);
  if (error) {
    if (isMissingRelation(error)) return out;
    throw error;
  }
  for (const r of (data ?? []) as HandinRow[]) if (r.team_id) out.set(r.team_id, r);
  return out;
}

type DbScoreRow = Record<(typeof SCORE_FIELDS)[number], number> & { team_id: string; judge: string; comment: string | null; entered_by: string | null; updated_at: string };

function toRow(r: DbScoreRow): ScoreRow {
  const scores = Object.fromEntries(SCORE_FIELDS.map((f) => [f, r[f]])) as Scores;
  return { teamId: r.team_id, judge: r.judge, scores, comment: r.comment, enteredBy: r.entered_by, updatedAt: r.updated_at };
}

/** One judge's own rows. Always filtered by the judge key from the server-checked identity. */
export async function loadJudgeScores(judge: JudgeKey, db: Db = createAdminClient()): Promise<ScoreRow[]> {
  const { data, error } = await db.from("elemental_final_scores").select(SCORE_COLUMNS).eq("edition", EDITION).eq("judge", judge).range(0, 999);
  if (error) throw error;
  return ((data ?? []) as unknown as DbScoreRow[]).map(toRow);
}

/** Every row of the edition, for the staff page. */
export async function loadAllScores(db: Db = createAdminClient()): Promise<ScoreRow[]> {
  const { data, error } = await db.from("elemental_final_scores").select(SCORE_COLUMNS).eq("edition", EDITION).range(0, 4999);
  if (error) throw error;
  return ((data ?? []) as unknown as DbScoreRow[]).map(toRow);
}

/** Saves (or replaces) the judge's row for one team. Throws FinalScoresLockedError while staff have locked judging. */
export async function saveScore(input: { teamId: string; judge: JudgeKey; scores: Scores; comment: string | null; enteredBy: string | null }, db: Db = createAdminClient()): Promise<string> {
  const { data, error } = await db
    .from("elemental_final_scores")
    .upsert(
      { edition: EDITION, team_id: input.teamId, judge: input.judge, ...input.scores, comment: input.comment, entered_by: input.enteredBy },
      { onConflict: "team_id,judge" },
    )
    .select("updated_at")
    .single();
  if (error) {
    if (/elemental_final_scores_locked/.test(error.message ?? "")) throw new FinalScoresLockedError();
    throw error;
  }
  return (data as { updated_at: string }).updated_at;
}

/** When staff locked judging, or null while it is open. */
export async function loadScoresLock(db: Db = createAdminClient()): Promise<string | null> {
  const { data, error } = await db.from("elemental_editions").select("final_scores_locked_at").eq("key", EDITION).maybeSingle();
  if (error) throw error;
  return (data as { final_scores_locked_at: string | null } | null)?.final_scores_locked_at ?? null;
}

export async function setScoresLock(locked: boolean, db: Db = createAdminClient()): Promise<void> {
  const { error } = await db.from("elemental_editions").update({ final_scores_locked_at: locked ? new Date().toISOString() : null }).eq("key", EDITION);
  if (error) throw error;
}
