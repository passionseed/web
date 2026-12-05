import type { Metadata } from "next";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { LobbyView } from "@/components/hackathon/elemental/lobby/LobbyView";
import { teamStyleFonts } from "@/components/hackathon/elemental/team-style/fonts";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { loadLobbyYou } from "@/lib/hackathon/elemental/home-data";
import { parseDelayMinutes } from "@/lib/hackathon/elemental/lobby";
import { elementalRegistrationOpen } from "@/lib/hackathon/elemental/registration";
import type { BoardYou } from "@/lib/hackathon/elemental/team-style-phase";
import { lobbyPayload } from "@/lib/supabase/hackathon-leaderboard";
import { createClient } from "@/utils/supabase/server";

// Live names on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `ห้องรอ ${ELEMENTAL.edition} Hackathon`,
  description: `ทีมที่สมัคร ${ELEMENTAL.edition} Hackathon แล้ว รอเปิดงานด้วยกัน`,
  // Board names of students: fine to share, not for search results.
  robots: { index: false, follow: true },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * The waiting room: a countdown to the opening and every team's custom name.
 * "Coming soon" until sharing opens; it stays up through the opening and
 * Demo Day, then the names stay as a wall. ?tv=1 is the projector view for
 * the opening stream; with &delay=<minutes> it shows only names set at least
 * that long ago (default 0: staff can screen new names during the opening).
 * A signed-in student with a paid sign-up sees their own team pinned with
 * [คุณ] (loadLobbyYou); never on the projector.
 */
export default async function ElementalLobbyPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const tv = one(params.tv) === "1";
  // Only the projector holds names back.
  const delay = tv ? parseDelayMinutes(one(params.delay)) : 0;
  const [initial, you] = await Promise.all([lobbyPayload(ELEMENTAL.slug, new Date(), { delayMinutes: delay }), tv ? null : signedInYou()]);
  const poll = initial.state === "waiting" || initial.state === "started" || initial.state === "unavailable";
  return (
    <div className={`${trirong.variable} ${teamStyleFonts}`}>
      {/* Not signed in: undefined, so the view falls back to the pay page's note in this tab. */}
      <LobbyView initial={initial} poll={poll} tv={tv} delayMinutes={delay} signUpOpen={elementalRegistrationOpen()} you={you ?? undefined} />
    </div>
  );
}

/** The signed-in viewer's own team, or null (signed out, no paid sign-up, or any error: the room still loads). */
async function signedInYou(): Promise<BoardYou | null> {
  try {
    const {
      data: { user },
    } = await (await createClient()).auth.getUser();
    if (!user || user.is_anonymous) return null;
    return await loadLobbyYou(user);
  } catch {
    return null;
  }
}
