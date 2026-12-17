import type { Metadata } from "next";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { LeaderboardView } from "@/components/hackathon/elemental/leaderboard/LeaderboardView";
import { LiveRanking } from "@/components/hackathon/elemental/leaderboard/LiveRanking";
import { teamStyleFonts } from "@/components/hackathon/elemental/team-style/fonts";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { boardPhase } from "@/lib/hackathon/elemental/team-style-phase";
import { getElementalIslandRankPayload } from "@/lib/supabase/elemental-island-rank-board";
import { leaderboardPayload } from "@/lib/supabase/hackathon-leaderboard";

// Live numbers on every request, never at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `กระดานทีม ${ELEMENTAL.edition} Hackathon`,
  description: `อันดับทีมระหว่าง ${ELEMENTAL.edition} Hackathon และกระดานชวนเพื่อนก่อนงาน`,
  // Board and school names of students: fine to share, not for search results.
  robots: { index: false, follow: true },
};

/**
 * The public team board. On top, the live hackathon ranking (the island's
 * ranks and onsite cut, HAC-118), refreshed every 60 s. Below it, the
 * pre-event board: "coming soon" until sharing opens, live while it's open,
 * final (frozen) after close.
 */
export default async function ElementalLeaderboardPage() {
  const phase = boardPhase();
  const [initial, rank] = await Promise.all([leaderboardPayload(ELEMENTAL.slug, phase), getElementalIslandRankPayload()]);
  return (
    <div className={`${trirong.variable} ${teamStyleFonts}`}>
      <LeaderboardView initial={initial} poll={phase === "live"} live={<LiveRanking initial={rank} />} />
    </div>
  );
}
