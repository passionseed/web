import "server-only";

import { islandRankPayload, type IslandRankPayload } from "@/lib/hackathon/elemental/island-rank-board";
import { getElementalPublicIsland, resolvePublicEdition } from "@/lib/supabase/elemental";
import { getElementalIslandRanking } from "@/lib/supabase/elemental-island-rank";

/** The live event's ranking for the public team board: the island's plots and ranks, nothing more. */
export async function getElementalIslandRankPayload(): Promise<IslandRankPayload> {
  const island = await getElementalPublicIsland(resolvePublicEdition(undefined));
  const ranking = await getElementalIslandRanking(island);
  return islandRankPayload(island, ranking);
}
