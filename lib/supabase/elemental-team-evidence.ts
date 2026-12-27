import "server-only";

import { ELEMENT_KEYS, type ElementKey } from "@/lib/elemental/core/elements";
import { buildTeamEvidence, type EvidenceAudience, type TeamEvidence, type TesterRowInput } from "@/lib/hackathon/elemental/team-evidence";
import { createAdminClient } from "@/utils/supabase/admin";

import { chunk, isMissingSchema, loadLiveTeams, loadTeamBoardsMap, loadWhiteboardElements, type Db, type LiveTeam } from "./elemental-boards";
import { loadBoardNames } from "./elemental-owner-feed";

/**
 * Reads the team evidence view (lib/hackathon/elemental/team-evidence.ts) for
 * one element, with the service role. Server only. Callers decide who may read
 * it first: the org's signed link (owners and judges, their element only) or
 * the mentor check (lib/supabase/elemental-mentor-access.ts).
 *
 * Reuses the staff boards loaders (elemental-boards.ts) and the owner feed's
 * board names. Selects only:
 *   elemental_teams           id, element, slot, status, hackathon_team_id
 *   elemental_boards          board_id, team_id
 *   whiteboards               id, elements      (the team boards of this element)
 *   hackathon_event_teams     board_name, leaderboard_hidden
 *   elemental_tester_entries  team_id, created_at, tried, changed   (not removed)
 * Never project_name, members, Discord ids, "who" or "quote".
 */

export type TeamEvidenceLoad =
  | { status: "ok"; element: ElementKey; teams: TeamEvidence[]; counts: Record<ElementKey, number> }
  | { status: "not_set_up" }
  | { status: "failed" };

type TesterRow = { team_id: string; created_at: string; tried: string | null; changed: string | null };

async function loadTesterRows(db: Db, teamIds: readonly string[]): Promise<Map<string, TesterRowInput[]>> {
  const out = new Map<string, TesterRowInput[]>();
  for (const batch of chunk(teamIds, 100)) {
    const { data, error } = await db
      .from("elemental_tester_entries")
      .select("team_id, created_at, tried, changed")
      .in("team_id", batch)
      .is("removed_at", null)
      .order("created_at", { ascending: false })
      .range(0, 4999);
    if (error) {
      if (isMissingSchema(error)) return out;
      throw error;
    }
    for (const row of (data ?? []) as TesterRow[]) {
      if (typeof row.team_id !== "string" || typeof row.created_at !== "string") continue;
      const list = out.get(row.team_id) ?? [];
      list.push({ at: row.created_at, tried: row.tried, changed: row.changed });
      out.set(row.team_id, list);
    }
  }
  return out;
}

/** The evidence view of these teams: their boards' notes and tester entries, redacted for the audience. */
async function evidenceFor(db: Db, edition: string, teams: readonly LiveTeam[], audience: EvidenceAudience, nowMs: number): Promise<TeamEvidence[]> {
  const hackathonIds = teams.map((t) => t.hackathonTeamId).filter((id): id is string => Boolean(id));
  const [{ byTeamId }, names, testers] = await Promise.all([
    loadTeamBoardsMap(db, edition),
    loadBoardNames(db, hackathonIds),
    loadTesterRows(
      db,
      teams.map((t) => t.id),
    ),
  ]);
  const boardIds = [...new Set(teams.map((t) => byTeamId.get(t.id)).filter((id): id is string => Boolean(id)))];
  const elementsByBoard = await loadWhiteboardElements(db, boardIds);
  return teams.map((team) => {
    const boardId = byTeamId.get(team.id) ?? null;
    const name = team.hackathonTeamId ? names.get(team.hackathonTeamId) : undefined;
    return buildTeamEvidence({
      team,
      boardName: name?.name ?? null,
      boardHidden: name?.hidden ?? false,
      elements: boardId ? (elementsByBoard.get(boardId) ?? []) : [],
      testers: testers.get(team.id) ?? [],
      boardId,
      audience,
      nowMs,
    });
  });
}

export async function loadTeamEvidence(opts: {
  edition: string;
  element: ElementKey;
  /** Who reads it: decides the board link and note text (EVIDENCE_POLICY). */
  audience: EvidenceAudience;
  now?: Date;
}): Promise<TeamEvidenceLoad> {
  try {
    const db = createAdminClient();
    let all;
    try {
      all = await loadLiveTeams(db, opts.edition);
    } catch (error) {
      if (isMissingSchema(error as { code?: string; message?: string })) return { status: "not_set_up" };
      throw error;
    }

    const counts = Object.fromEntries(ELEMENT_KEYS.map((k) => [k, 0])) as Record<ElementKey, number>;
    for (const t of all) counts[t.element] += 1;
    const teams = all.filter((t) => t.element === opts.element);
    if (teams.length === 0) return { status: "ok", element: opts.element, teams: [], counts };

    return { status: "ok", element: opts.element, counts, teams: await evidenceFor(db, opts.edition, teams, opts.audience, (opts.now ?? new Date()).getTime()) };
  } catch (error) {
    // Codes only: an error message could quote a row.
    const code = (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.name : "unknown");
    console.error("[elemental team evidence] load failed", { element: opts.element, code });
    return { status: "failed" };
  }
}

export type OneTeamEvidenceLoad = { status: "ok"; team: TeamEvidence; element: ElementKey } | { status: "not_found" } | { status: "failed" };

/**
 * One live team's evidence view, by island team id. The caller has already
 * decided this reader may see this team (a mentor the team booked:
 * elemental-mentor-board.ts).
 */
export async function loadOneTeamEvidence(opts: { edition: string; teamId: string; audience: EvidenceAudience; now?: Date }): Promise<OneTeamEvidenceLoad> {
  try {
    const db = createAdminClient();
    const team = (await loadLiveTeams(db, opts.edition)).find((t) => t.id === opts.teamId);
    if (!team) return { status: "not_found" };
    const [evidence] = await evidenceFor(db, opts.edition, [team], opts.audience, (opts.now ?? new Date()).getTime());
    return { status: "ok", team: evidence, element: team.element };
  } catch (error) {
    const code = (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.name : "unknown");
    console.error("[elemental team evidence] one team load failed", { code });
    return { status: "failed" };
  }
}

/** Every live team (all elements) with its evidence view, for the staff standings page. Throws on failure. */
export async function loadAllTeamEvidence(opts: {
  edition: string;
  audience: EvidenceAudience;
  now?: Date;
  /** The live teams, when the caller already read them (saves a round trip). */
  teams?: readonly LiveTeam[];
}): Promise<{ team: LiveTeam; evidence: TeamEvidence }[]> {
  const db = createAdminClient();
  const teams = opts.teams ?? (await loadLiveTeams(db, opts.edition));
  if (teams.length === 0) return [];
  const evidence = await evidenceFor(db, opts.edition, teams, opts.audience, (opts.now ?? new Date()).getTime());
  return teams.map((team, i) => ({ team, evidence: evidence[i] }));
}
