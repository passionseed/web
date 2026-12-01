import "server-only";

import type { User } from "@supabase/supabase-js";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { getRegistrationByToken, homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";
import { readBoardName } from "@/lib/supabase/hackathon-team-style";

import { loadBeforeStart } from "./before-start";
import { elementalCommunityLinks, elementalIslandUrl, elementalMentorsUrl, elementalTeamUpUrl } from "./community-links";
import type { HomeData } from "./home-facts";
import { shareOpen } from "./share";
import { loadTeamElement } from "./team-element";
import { teamStyleEditable } from "./team-style-phase";

/** The signed-in student's hackathon home, or null when they have no paid sign-up. */
export async function loadHome(user: User): Promise<HomeData | null> {
  const token = await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null);
  if (!token) return null;
  const reg = await getRegistrationByToken(token, ELEMENTAL.maxGroupSize);
  if (!reg || reg.status !== "paid") return null;
  const owner = { id: reg.id, teamId: reg.team?.id ?? null };
  const editable = teamStyleEditable();
  const [named, beforeStart, element] = await Promise.all([
    // Before the board columns exist, or on a hiccup: no name step rather than a broken page.
    editable ? readBoardName(owner).then((name) => ({ ok: true, name }), () => ({ ok: false, name: null })) : { ok: false, name: null },
    loadBeforeStart(token),
    loadTeamElement({ registrationId: reg.id, teamId: owner.teamId }),
  ]);
  return {
    token,
    reg,
    links: elementalCommunityLinks(),
    teamUpUrl: elementalTeamUpUrl(),
    shareHref: shareOpen() ? `/hackathon/join/${token}/share` : null,
    islandUrl: elementalIslandUrl(),
    mentorsUrl: elementalMentorsUrl(),
    boardName: named.name,
    canName: named.ok,
    beforeStart,
    element,
  };
}
