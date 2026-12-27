import "server-only";

import type { User } from "@supabase/supabase-js";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { loadElementCounts, loadIslandTeam, loadWebTeamElement, teamElementNow } from "@/lib/supabase/elemental-team-element";
import { getRegistrationByToken, homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";

import type { ElementSelectData } from "./element-select";
import { teamElementLocked } from "./teamElementLock";

export type ElementSelectLoad = { kind: "ok"; data: ElementSelectData } | { kind: "not_found" } | { kind: "no_team" };

/**
 * The element-select page's data for the signed-in student, found the way the
 * home finds them (the account, or its Discord). A paid sign-up on a team
 * only: alone, there is no team element to pick yet.
 */
export async function loadElementSelect(user: User): Promise<ElementSelectLoad> {
  const token = await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null);
  if (!token) return { kind: "not_found" };
  const reg = await getRegistrationByToken(token, ELEMENTAL.maxGroupSize);
  if (!reg || reg.status !== "paid") return { kind: "not_found" };
  if (!reg.team) return { kind: "no_team" };
  const [island, web, counts] = await Promise.all([loadIslandTeam(reg.team.id), loadWebTeamElement(reg.team.id), loadElementCounts()]);
  const element = teamElementNow(island, web);
  // A change on the island (the room panel, or staff) is the team's latest word unless the web row agrees.
  const setBy = island && island.element !== web.element ? "team" : web.setBy;
  return {
    kind: "ok",
    data: {
      token,
      teamName: reg.team.name ?? null,
      element,
      setBy: element ? setBy : null,
      counts,
      onIsland: Boolean(island),
      locked: teamElementLocked() ? "deadline" : island?.handedIn ? "handedIn" : "open",
    },
  };
}
