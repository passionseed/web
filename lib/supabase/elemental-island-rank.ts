import "server-only";

import { rankIslandTeams, type IslandRanking, type RankInput } from "@/lib/hackathon/elemental/island-rank";
import type { ElementalPublicIsland } from "@/lib/supabase/elemental";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Rank for the public island (HAC-118). Reads, with the service role, each
 * live plot's web team (elemental_teams.hackathon_team_id) and that team's
 * staff scores (elemental_team_onsite_scores), then ranks with
 * rankIslandTeams. Returns slots and ranks only: no score, no note, no staff
 * name or id ever leaves this function. Null on any error, so the island
 * still shows without a ranking.
 */
export async function getElementalIslandRanking(island: ElementalPublicIsland | null): Promise<IslandRanking | null> {
  if (!island || island.plots.length === 0) return island ? { ranked: [], unrated: [] } : null;
  try {
    const db = createAdminClient();
    const slots = island.plots.map((p) => p.slot);
    const teams = await db
      .from("elemental_teams")
      .select("slot, hackathon_team_id")
      .eq("edition", island.edition)
      .in("status", ["channel_pending", "active"])
      .in("slot", slots);
    if (teams.error) throw teams.error;
    const teamOfSlot = new Map<number, string>();
    for (const row of (teams.data ?? []) as { slot: number | null; hackathon_team_id: string | null }[]) {
      if (typeof row.slot === "number" && row.hackathon_team_id) teamOfSlot.set(row.slot, row.hackathon_team_id);
    }
    const ids = [...new Set(teamOfSlot.values())];
    const scoresOf = new Map<string, number[]>();
    if (ids.length) {
      const scores = await db.from("elemental_team_onsite_scores").select("hackathon_team_id, score").in("hackathon_team_id", ids);
      if (scores.error) throw scores.error;
      for (const row of (scores.data ?? []) as { hackathon_team_id: string; score: number }[]) {
        scoresOf.set(row.hackathon_team_id, [...(scoresOf.get(row.hackathon_team_id) ?? []), row.score]);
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
