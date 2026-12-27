import type { Metadata } from "next";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { teamStyleFonts } from "@/components/hackathon/elemental/team-style/fonts";
import { HomeNotFound, HomeSignedOut } from "@/components/hackathon/elemental/home/HomeGate";
import { HomeView } from "@/components/hackathon/elemental/home/HomeView";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { parseElementalDiscordOutcome } from "@/lib/hackathon/elemental/discordLink";
import { loadHome, loadSeatElsewhere } from "@/lib/hackathon/elemental/home-data";
import { lobbyPayload } from "@/lib/supabase/hackathon-leaderboard";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `หน้าหลัก ${ELEMENTAL.edition} Hackathon`,
  robots: { index: false, follow: false },
};

/**
 * The hackathon home (Big, 2026-11-30): a signed-in page, found by the
 * account (user_id, or its Discord), not by a pay link. Signed out: Discord
 * one-tap or a code to the email they paid with. No paid sign-up on the
 * account: a short "not found".
 */
export default async function ElementalHomePage({ searchParams }: { searchParams: Promise<{ discord?: string | string[] }> }) {
  const { discord } = await searchParams;
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user || user.is_anonymous) {
    return (
      <div className={`${trirong.variable} ${teamStyleFonts}`}>
        <HomeSignedOut />
      </div>
    );
  }
  // The side panel's room; on any error the home loads without it.
  const [data, lobby] = await Promise.all([loadHome(user), lobbyPayload(ELEMENTAL.slug).catch(() => null)]);
  const elsewhere = data ? null : await loadSeatElsewhere(user);
  return (
    <div className={`${trirong.variable} ${teamStyleFonts}`}>
      {data ? (
        <HomeView data={data} now={new Date()} lobby={lobby} discordOutcome={parseElementalDiscordOutcome(Array.isArray(discord) ? discord[0] : discord)} />
      ) : (
        <HomeNotFound elsewhere={elsewhere} />
      )}
    </div>
  );
}
