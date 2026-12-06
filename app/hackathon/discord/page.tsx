import type { Metadata } from "next";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { DiscordHub, DiscordPageSignedOut } from "@/components/hackathon/elemental/discord/DiscordHub";
import { HomeNotFound } from "@/components/hackathon/elemental/home/HomeGate";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { ELEMENTAL_DISCORD_PAGE, parseElementalDiscordOutcome } from "@/lib/hackathon/elemental/discordLink";
import { loadSeatElsewhere } from "@/lib/hackathon/elemental/home-data";
import { loadDiscordPage } from "@/lib/supabase/elemental-discord-roster";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `เข้า Discord ${ELEMENTAL.edition} Hackathon`,
  robots: { index: false, follow: false },
};

/**
 * The permanent Discord link (HAC-117): passionseed.org/hackathon/discord,
 * the same for every student on every day. Signed out: sign in (a Discord
 * sign-in here also finishes the link, app/auth/callback). Signed in: the
 * paid sign-up found by the account or its Discord, and the one thing still
 * missing. It replaced a redirect left from the 2026 healthcare hackathon.
 */
export default async function ElementalDiscordPage({ searchParams }: { searchParams: Promise<{ discord?: string | string[] }> }) {
  const { discord } = await searchParams;
  const outcome = parseElementalDiscordOutcome(Array.isArray(discord) ? discord[0] : discord);
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!user || user.is_anonymous) {
    return (
      <div className={trirong.variable}>
        <DiscordPageSignedOut outcome={outcome} />
      </div>
    );
  }
  const data = await loadDiscordPage(user).catch((error: unknown) => {
    console.error("[elemental-discord] page load failed:", error instanceof Error ? error.message : error);
    return null;
  });
  if (!data) {
    const elsewhere = await loadSeatElsewhere(user);
    return (
      <div className={trirong.variable}>
        <HomeNotFound elsewhere={elsewhere} next={ELEMENTAL_DISCORD_PAGE} />
      </div>
    );
  }
  return (
    <div className={trirong.variable}>
      <DiscordHub data={data} outcome={outcome} />
    </div>
  );
}
