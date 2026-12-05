import type { Metadata } from "next";

import { SheetGallery, type SheetSearchParams, isRenderMode } from "@/components/shift/poster/SheetGallery";
import { ElementalQaPoster, FEED_H, QA_SESSIONS, STORY_H, W } from "@/components/hackathon/poster/elemental/qa/ElementalQaPoster";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * Elemental Hackathon, one poster per owner Q&A session: a feed sheet
 * (1080x1350) and a Story (1080x1920) each. ?s=<org> shows one session
 * (enlaw, breath-council-cm, airgradient, panthipa, waraporn-cmu). ?v=B shows
 * variant B (element colour fill, feed only); A (sky and ground) is the default.
 * Visitors see the exported images; ?render=1 shows the live sheets.
 * Export: node scripts/render-poster.mjs --route /hackathon/poster/elemental/qa
 *         --ids qa-enlaw,qa-enlaw-story,... --out <dir> --publish public/hackathon/poster/elemental/qa/sheets
 */

export const metadata: Metadata = {
  title: `${ELEMENTAL.edition} Hackathon: owner Q&A posters`,
  description: `${ELEMENTAL.edition} Hackathon: group Q&A sessions with the problem owners`,
  robots: { index: false, follow: false },
};

export default async function ElementalQaPosterPage({ searchParams }: { searchParams: SheetSearchParams }) {
  const { s, v } = await searchParams;
  const variant = v === "B" ? "B" : "A";
  const sessions = typeof s === "string" ? QA_SESSIONS.filter((q) => q.org === s) : QA_SESSIONS;
  const list = sessions.length ? sessions : QA_SESSIONS;
  return (
    <SheetGallery
      dir="/hackathon/poster/elemental/qa/sheets"
      render={await isRenderMode(searchParams)}
      sheets={list.flatMap((q) =>
        variant === "B"
          ? [
              {
                id: `qa-${q.org}-B`,
                width: W,
                height: FEED_H,
                alt: `${ELEMENTAL.edition} Hackathon Q&A: ${q.name}, ${q.sub}, ${q.day} ${q.time}`,
                live: <ElementalQaPoster session={q} variant="B" id={`qa-${q.org}-B`} />,
              },
            ]
          : [
              {
                id: `qa-${q.org}`,
                width: W,
                height: FEED_H,
                alt: `${ELEMENTAL.edition} Hackathon Q&A: ${q.name}, ${q.sub}, ${q.day} ${q.time}`,
                live: <ElementalQaPoster session={q} id={`qa-${q.org}`} />,
              },
              {
                id: `qa-${q.org}-story`,
                width: W,
                height: STORY_H,
                alt: `${ELEMENTAL.edition} Hackathon Q&A Story: ${q.name}, ${q.sub}, ${q.day} ${q.time}`,
                live: <ElementalQaPoster session={q} story id={`qa-${q.org}-story`} />,
              },
            ],
      )}
    />
  );
}
