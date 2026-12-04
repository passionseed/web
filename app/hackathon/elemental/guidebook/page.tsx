import type { Metadata } from "next";

import { trirong } from "@/components/hackathon/elemental/fonts";
import { GuidebookNotFound, GuidebookSignedOut } from "@/components/hackathon/elemental/guidebook/GuidebookGate";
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
 * The guidebook (Angpao, 2026-12-04): the orientation deck as one page, for
 * paid participants only, found by the account like the home. Signed in
 * because it carries the event's Discord invite, which is shown only to paid
 * participants (lib/hackathon/elemental/community-links.ts).
 */
export default async function ElementalGuidebookPage() {
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  let body;
  if (!user || user.is_anonymous) {
    body = <GuidebookSignedOut />;
  } else {
    const token = await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null);
    body = token ? <GuidebookView discordUrl={elementalCommunityLinks().discord} /> : <GuidebookNotFound />;
  }
  return <div className={trirong.variable}>{body}</div>;
}
