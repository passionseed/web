import type { ElementKey } from "@/lib/elemental/core/elements";

import type { IslandRanking } from "./island-rank";

/**
 * The live hackathon ranking as the public team board shows it
 * (/hackathon/elemental/leaderboard, Big 2026-12-07). Pure: the server reads
 * the island and its ranking (lib/supabase/elemental-island-rank-board.ts),
 * this turns them into what the page and its JSON may carry. Same privacy as
 * the island: ranks 1-30 with project name and element only, and counts for
 * everyone else. Never a score, a note or a staff name.
 */

export interface PublicRankRow {
  rank: number;
  slot: number;
  projectName: string;
  element: ElementKey;
}

export type IslandRankPayload =
  | {
      state: "live";
      updatedAt: string;
      /** Ranks 1-20 (more on a tie at the edge): Demo Day if it stays this way. */
      onsite: PublicRankRow[];
      /** Ranks 21-30: open, 10 more teams are picked after judging. */
      open: PublicRankRow[];
      /** Ranked below 30: a count only, never listed. */
      rest: number;
      /** Live teams fewer than MIN_SCORERS people have scored. */
      unrated: number;
    }
  | { state: "unavailable"; updatedAt: string };

/** Only the fields the public payload may carry, whatever else a plot holds. */
interface PlotLike {
  slot: number;
  projectName: string;
  element: ElementKey;
}

/**
 * island null: the island read failed. ranking null with live plots: the rank
 * read failed. Both say "unavailable" so the page keeps its last good list.
 * An island with no plots yet is a live, empty ranking.
 */
export function islandRankPayload(
  island: { plots: readonly PlotLike[] } | null,
  ranking: IslandRanking | null,
  now: Date = new Date(),
): IslandRankPayload {
  const updatedAt = now.toISOString();
  if (!island) return { state: "unavailable", updatedAt };
  if (island.plots.length === 0) return { state: "live", updatedAt, onsite: [], open: [], rest: 0, unrated: 0 };
  if (!ranking) return { state: "unavailable", updatedAt };

  const plotOf = new Map(island.plots.map((p) => [p.slot, p]));
  const onsite: PublicRankRow[] = [];
  const open: PublicRankRow[] = [];
  let rest = 0;
  for (const team of ranking.ranked) {
    const plot = plotOf.get(team.slot);
    if (!plot) continue;
    if (team.zone === "rest") {
      rest += 1;
      continue;
    }
    const row: PublicRankRow = { rank: team.rank, slot: plot.slot, projectName: plot.projectName, element: plot.element };
    (team.zone === "onsite" ? onsite : open).push(row);
  }
  const unrated = ranking.unrated.filter((slot) => plotOf.has(slot)).length;
  return { state: "live", updatedAt, onsite, open, rest, unrated };
}
