import type { Metadata } from "next";

import { SheetGallery, type SheetSearchParams, isRenderMode } from "@/components/shift/poster/SheetGallery";
import { FEED_H, STORY_H, W } from "@/components/hackathon/poster/elemental/qa/ElementalQaPoster";
import { ElementalWinnerPoster, ElementalWinnersSummary, WINNERS } from "@/components/hackathon/poster/elemental/winners/ElementalWinnersPoster";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * Elemental Hackathon winner posters: one sheet with every winner (feed and
 * Story) and one feed sheet per winner. ?s=<id> shows one winner
 * (overall-1, overall-2, overall-3, earth, fire, water, air, aether).
 * Visitors see the exported images; ?render=1 shows the live sheets.
 * Export: node scripts/render-poster.mjs --route /hackathon/poster/elemental/winners
 *         --ids winners-all,winners-all-story,winner-overall-1,... --out <dir> --publish public/hackathon/poster/elemental/winners/sheets
 */

export const metadata: Metadata = {
  title: `${ELEMENTAL.edition} Hackathon: winner posters`,
  description: `${ELEMENTAL.edition} Hackathon: the winners`,
  robots: { index: false, follow: false },
};

export default async function ElementalWinnersPosterPage({ searchParams }: { searchParams: SheetSearchParams }) {
  const { s } = await searchParams;
  const one = typeof s === "string" ? WINNERS.filter((w) => w.id === s) : [];
  const summary = one.length
    ? []
    : [
        { id: "winners-all", width: W, height: FEED_H, alt: `${ELEMENTAL.edition} Hackathon winners`, live: <ElementalWinnersSummary id="winners-all" /> },
        { id: "winners-all-story", width: W, height: STORY_H, alt: `${ELEMENTAL.edition} Hackathon winners, Story`, live: <ElementalWinnersSummary id="winners-all-story" story /> },
      ];
  return (
    <SheetGallery
      dir="/hackathon/poster/elemental/winners/sheets"
      render={await isRenderMode(searchParams)}
      sheets={[
        ...summary,
        ...(one.length ? one : WINNERS).map((w) => ({
          id: `winner-${w.id}`,
          width: W,
          height: FEED_H,
          alt: `${ELEMENTAL.edition} Hackathon ${w.prize}: ทีม ${w.team}`,
          live: <ElementalWinnerPoster winner={w} id={`winner-${w.id}`} />,
        })),
      ]}
    />
  );
}
