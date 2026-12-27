import "server-only";

import type { User } from "@supabase/supabase-js";

import type { IslandViewer } from "@/components/hackathon/elemental/island/model";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { loadOwnTeamBoardHref } from "@/lib/supabase/elemental-boards";
import { loadIslandTeam } from "@/lib/supabase/elemental-team-element";
import { getRegistrationByToken, homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";

/**
 * The signed-in student's own plot on /hackathon/island: their team's slot
 * and their team board link, found the way the hackathon home finds them
 * (home-data.ts loadHome: paid sign-up, its web team, that team's island
 * row; loadOwnTeamBoardHref for the board). Null for anyone else, for the
 * rehearsal edition, and on any error, so the public island never breaks
 * because of it. Logs an error code only.
 */
export async function loadIslandViewer(user: User | null, edition: string): Promise<IslandViewer | null> {
  if (!user || edition !== ELEMENTAL_EVENT_EDITION) return null;
  try {
    const token = await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null);
    if (!token) return null;
    const reg = await getRegistrationByToken(token, ELEMENTAL.maxGroupSize);
    const teamId = reg && reg.status === "paid" ? (reg.team?.id ?? null) : null;
    if (!teamId) return null;
    const [team, boardHref] = await Promise.all([loadIslandTeam(teamId), loadOwnTeamBoardHref(user.id, edition)]);
    return team ? { slot: team.slot, boardHref } : null;
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code: unknown }).code) : "unknown";
    console.error(`[elemental-island] viewer read failed: ${code}`);
    return null;
  }
}
