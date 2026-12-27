import type { Metadata } from "next";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { GuidebookView } from "@/components/hackathon/elemental/guidebook/GuidebookView";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { elementalCommunityLinks } from "@/lib/hackathon/elemental/community-links";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";
import { createClient } from "@/utils/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: `คู่มือ ${ELEMENTAL.edition} Hackathon`,
  robots: { index: false, follow: false },
};

/**
 * The guidebook (Angpao, 2026-12-04): the orientation deck as one page, open
 * to anyone, signed in or not, registered or not (Angpao, 2026-12-04). Only
 * the event's Discord invite stays for paid participants, signed in
 * (lib/hackathon/elemental/community-links.ts); everyone else sees the page
 * without that button.
 */
export default async function ElementalGuidebookPage() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  let discordUrl: string | null = null;
  if (user && !user.is_anonymous) {
    const token = await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null);
    if (token) discordUrl = elementalCommunityLinks().discord;
  }
  return (
    <div className={trirong.variable}>
      <GuidebookView discordUrl={discordUrl} />
    </div>
  );
}
