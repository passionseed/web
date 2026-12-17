import type { Metadata } from "next";

import { SheetGallery, type SheetSearchParams, isRenderMode } from "@/components/shift/poster/SheetGallery";
import { ElementalQaDayPoster, ElementalQaOwnerDetail, ElementalQaPoster, FEED_H, QA_DAYS, QA_SESSIONS, STORY_H, W } from "@/components/hackathon/poster/elemental/qa/ElementalQaPoster";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * Elemental Hackathon, one poster per owner Q&A session: a feed sheet
 * (1080x1350) and a Story (1080x1920) each. ?s=<org> shows one session
 * (enlaw, breath-council-cm, mekong-school, airgradient, panthipa, waraporn-cmu),
 * ?s=day-<key> one day of sessions on one sheet (day-mon7).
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
  const { s } = await searchParams;
  const sessions = typeof s === "string" ? QA_SESSIONS.filter((q) => q.org === s) : QA_SESSIONS;
  const days = typeof s === "string" ? QA_DAYS.filter((d) => `day-${d.key}` === s) : QA_DAYS;
  const list = sessions.length || days.length ? sessions : QA_SESSIONS;
  const daySheets = days.flatMap((d) => [
    { id: `qa-day-${d.key}`, width: W, height: FEED_H, alt: `${ELEMENTAL.edition} Hackathon: talks and Q&A, ${d.label}`, live: <ElementalQaDayPoster dayKey={d.key} id={`qa-day-${d.key}`} /> },
    { id: `qa-day-${d.key}-story`, width: W, height: STORY_H, alt: `${ELEMENTAL.edition} Hackathon Story: talks and Q&A, ${d.label}`, live: <ElementalQaDayPoster dayKey={d.key} story id={`qa-day-${d.key}-story`} /> },
  ]);
  return (
    <SheetGallery
      dir="/hackathon/poster/elemental/qa/sheets"
      render={await isRenderMode(searchParams)}
      sheets={[...daySheets, ...list.flatMap((q) => [
        {
          id: `qa-${q.org}`,
          width: W,
          height: FEED_H,
          alt: `${ELEMENTAL.edition} Hackathon Q&A: ${q.name}, ${q.sub}, ${q.day} ${q.time}`,
          live: <ElementalQaPoster session={q} id={`qa-${q.org}`} />,
        },
        // A problem owner's carousel gets a second slide: her problem in her own words.
        ...(q.owner
          ? [
              {
                id: `qa-${q.org}-detail`,
                width: W,
                height: FEED_H,
                alt: `${ELEMENTAL.edition} Hackathon Q&A: ${q.name}'s problem, ${q.day} ${q.time}`,
                live: <ElementalQaOwnerDetail session={q} id={`qa-${q.org}-detail`} />,
              },
            ]
          : []),
        {
          id: `qa-${q.org}-story`,
          width: W,
          height: STORY_H,
          alt: `${ELEMENTAL.edition} Hackathon Q&A Story: ${q.name}, ${q.sub}, ${q.day} ${q.time}`,
          live: <ElementalQaPoster session={q} story id={`qa-${q.org}-story`} />,
        },
      ])]}
    />
  );
}
