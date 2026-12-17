import "server-only";

import { rankIslandTeams, type IslandRanking, type RankInput } from "@/lib/hackathon/elemental/island-rank";
import type { ElementalPublicIsland } from "@/lib/supabase/elemental";
import { createAdminClient } from "@/utils/supabase/admin";

const PAGE = 1000;
/** 200 plots times far more staff than Elemental has. */
const MAX_SCORE_ROWS = 50_000;

/**
 * Rank for the public island (HAC-118). Reads, with the service role, each
 * live plot's web team (elemental_teams.hackathon_team_id) and that team's
 * staff scores (elemental_team_onsite_scores), then ranks with
 * rankIslandTeams. Returns slots and ranks only: no score, no note, no staff
 * name or id ever leaves this function. Null on any error, so the island
 * still shows without a ranking.
 */
export async function getElementalIslandRanking(island: ElementalPublicIsland | null): Promise<IslandRanking | null> {
  // No plots: the legend already says the island is empty, so no ranking at all.
  if (!island || island.plots.length === 0) return null;
  try {
    const db = createAdminClient();
    const slots = island.plots.map((p) => p.slot);
    const teams = await db
      .from("elemental_teams")
      .select("slot, hackathon_team_id, project_name")
      .eq("edition", island.edition)
      .in("status", ["channel_pending", "active"])
      .in("slot", slots);
    if (teams.error) throw teams.error;
    // The island and this read are two queries: a slot only counts when it still holds the same project,
    // so a team archived in between can never show its successor's rank (it reads as unrated until the next load).
    const nameOfSlot = new Map(island.plots.map((p) => [p.slot, p.projectName]));
    const teamOfSlot = new Map<number, string>();
    for (const row of (teams.data ?? []) as { slot: number | null; hackathon_team_id: string | null; project_name: string | null }[]) {
      if (typeof row.slot !== "number" || !row.hackathon_team_id) continue;
      if (nameOfSlot.get(row.slot) !== row.project_name) continue;
      teamOfSlot.set(row.slot, row.hackathon_team_id);
    }
    const ids = [...new Set(teamOfSlot.values())];
    const scoresOf = new Map<string, number[]>();
    if (ids.length) {
      // Every score, a page at a time: PostgREST caps a read at 1,000 rows, and a partial read would move teams across the cut.
      for (let from = 0; from < MAX_SCORE_ROWS; from += PAGE) {
        const scores = await db
          .from("elemental_team_onsite_scores")
          .select("hackathon_team_id, score")
          .in("hackathon_team_id", ids)
          .order("hackathon_team_id")
          .order("staff_user_id")
          .range(from, from + PAGE - 1);
        if (scores.error) throw scores.error;
        const rows = (scores.data ?? []) as { hackathon_team_id: string; score: number }[];
        for (const row of rows) {
          scoresOf.set(row.hackathon_team_id, [...(scoresOf.get(row.hackathon_team_id) ?? []), row.score]);
        }
        if (rows.length < PAGE) break;
      }
    }
    const inputs: RankInput[] = island.plots.map((p) => {
      const team = teamOfSlot.get(p.slot);
      return { slot: p.slot, counted: p.counted, scores: team ? (scoresOf.get(team) ?? []) : [] };
    });
    return rankIslandTeams(inputs);
  } catch (error) {
    console.error(`[elemental-island] rank read failed: ${(error as { code?: string } | null)?.code ?? "unknown"}`);
    return null;
  }
}
