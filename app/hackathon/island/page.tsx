import type { Metadata, Viewport } from "next";

import { ISLAND_COPY } from "@/components/hackathon/elemental/island/copy";
import { ElementalIslandView } from "@/components/hackathon/elemental/island/ElementalIslandView";
import { trirong } from "@/components/hackathon/elemental/fonts";
import { LEARN_PATH, lessonPath, withEdition } from "@/components/hackathon/elemental/lessons/model";
import type { SpeakerSession } from "@/lib/elemental/web/sessions";
import { LESSON_GROUPS, LESSONS, lessonsOpen } from "@/lib/elemental/web/lessons";
import { loadIslandViewer } from "@/lib/hackathon/elemental/island-viewer";
import { ELEMENTAL_EVENT_EDITION, getElementalPublicIsland, resolvePublicEdition } from "@/lib/supabase/elemental";
import { getElementalIslandRanking } from "@/lib/supabase/elemental-island-rank";
import { loadSessions } from "@/lib/supabase/elemental-sessions";
import { createClient } from "@/utils/supabase/server";

/**
 * /hackathon/island: the Elemental island, for everyone and signed out. Every
 * live team's plot on the living island (tap one for its board columns),
 * five element level bars and the legend (plot number, project, element).
 * A signed-in Elemental student also gets their own plot highlighted, its
 * empty columns and a link to their team board (lib/hackathon/elemental/
 * island-viewer.ts). Below them, each team's rank and the onsite cut (HAC-118,
 * lib/hackathon/elemental/island-rank.ts). Two more sheets: the lessons of
 * /hackathon/island/learn (only while lessonsOpen()) and the event board (the
 * guidebook's schedule, today marked in Bangkok time, and the speaker
 * sessions; the schedule alone if they cannot be read). ?screen=1 is the shared-screen layout, refreshed every
 * 60 s, never personal; ?edition=elemental-dryrun shows the rehearsal guild's island.
 *
 * Read at request time with the service role (lib/supabase/elemental.ts), so
 * the build never reaches the database. Not indexed: project names of
 * students' teams are shown, not promoted.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: ISLAND_COPY.title,
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  // The sea's own blue (island.module.css --sea), so the browser's bars match the island.
  themeColor: "#438eac",
  colorScheme: "dark",
  // The island fills the screen edge to edge; the title card and controls keep clear of the notch with env(safe-area-inset-*).
  viewportFit: "cover",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** The signed-in student's own plot, or null (signed out, not a student, or any error). */
async function readViewer(edition: string) {
  try {
    const {
      data: { user },
    } = await (await createClient()).auth.getUser();
    return await loadIslandViewer(user, edition);
  } catch {
    return null;
  }
}

/** The speaker sessions for the event board; never throws (the board then shows the schedule alone). */
async function readSessions(): Promise<SpeakerSession[]> {
  try {
    return (await loadSessions()).sessions;
  } catch {
    return [];
  }
}

export default async function ElementalIslandPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const edition = resolvePublicEdition(first(params.edition));
  const screen = first(params.screen) === "1";
  const [island, viewer, sessions] = await Promise.all([
    getElementalPublicIsland(edition),
    screen ? null : readViewer(edition),
    screen ? [] : readSessions(),
  ]);
  // Rank and the onsite cut (HAC-118): slots and ranks only, null on any error.
  const ranking = await getElementalIslandRanking(island);
  return (
    <div className={trirong.variable}>
      <ElementalIslandView
        island={island}
        screen={screen}
        viewer={viewer}
        ranking={ranking}
        learn={
          !screen && lessonsOpen()
            ? {
                lessons: LESSONS,
                groups: LESSON_GROUPS,
                lessonHref: (id) => withEdition(lessonPath(id), edition, ELEMENTAL_EVENT_EDITION),
                learnHref: withEdition(LEARN_PATH, edition, ELEMENTAL_EVENT_EDITION),
              }
            : null
        }
        board={screen ? null : { sessions, now: new Date() }}
      />
    </div>
  );
}
