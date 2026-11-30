/**
 * Which of the island's side places have a way in this week. Off (false):
 * no menu line, no plaza spot and no coin row leads to it; the sheets and
 * their code stay, so turning one back on is flipping its value here.
 *
 * 2026-11-29 (founder, Season 1's extra week): no coins and no shop, and the
 * home screen keeps only the next step, the team's plot, the campfire, the
 * festival and its lanterns, and the peer check. Prizes, the island news and
 * the deep fire went quiet with them.
 */
export type IslandEntry = "shop" | "wallet" | "prizes" | "news" | "deepfire";

export const ISLAND_ENTRIES: Readonly<Record<IslandEntry, boolean>> = {
  shop: false,
  wallet: false,
  prizes: false,
  news: false,
  deepfire: false,
};
