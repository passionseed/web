import "server-only";

import { buildStandings, type Standing, type StandingInput } from "@/lib/hackathon/elemental/team-standings";
import { ELEMENTAL_EVENT_EDITION, getElementalPublicIsland } from "@/lib/supabase/elemental";
import { loadAllTeamEvidence } from "@/lib/supabase/elemental-team-evidence";
import { createAdminClient } from "@/utils/supabase/admin";

const PAGE = 1000;
const MAX_SCORE_ROWS = 50_000;

/**
 * Every live team's standing for staff (lib/hackathon/elemental/team-standings.ts).
 * Callers must have checked staff access first (checkMentorAccess): this reads
 * every team's onsite scores with the service role. Rank uses the island's
 * evidence count, so the order matches what students see on the island.
 * Null on any error; logs codes only.
 */
export async function loadTeamStandings(now: Date = new Date()): Promise<Standing[] | null> {
  try {
    const [all, island] = await Promise.all([
      loadAllTeamEvidence({ edition: ELEMENTAL_EVENT_EDITION, audience: "mentor", now }),
      getElementalPublicIsland(ELEMENTAL_EVENT_EDITION),
    ]);
    const countedOfSlot = new Map((island?.plots ?? []).map((p) => [p.slot, p.counted]));
    const ids = [...new Set(all.map((t) => t.team.hackathonTeamId).filter((id): id is string => Boolean(id)))];
    const scoresOf = new Map<string, number[]>();
    if (ids.length) {
      const db = createAdminClient();
      for (let from = 0; from < MAX_SCORE_ROWS; from += PAGE) {
        const res = await db
          .from("elemental_team_onsite_scores")
          .select("hackathon_team_id, score")
          .in("hackathon_team_id", ids)
          .order("hackathon_team_id")
          .order("staff_user_id")
          .range(from, from + PAGE - 1);
        if (res.error) throw res.error;
        const rows = (res.data ?? []) as { hackathon_team_id: string; score: number }[];
        for (const row of rows) scoresOf.set(row.hackathon_team_id, [...(scoresOf.get(row.hackathon_team_id) ?? []), row.score]);
        if (rows.length < PAGE) break;
      }
    }
    const inputs: StandingInput[] = all.map(({ team, evidence }) => ({
      slot: team.slot,
      element: team.element,
      plot: evidence.plot,
      label: evidence.label,
      teamId: team.hackathonTeamId,
      counted: countedOfSlot.get(team.slot) ?? evidence.filled,
      scores: team.hackathonTeamId ? (scoresOf.get(team.hackathonTeamId) ?? []) : [],
      lastEdited: evidence.lastEdited,
      boardHref: evidence.boardHref,
    }));
    return buildStandings(inputs, now.getTime());
  } catch (error) {
    const code = (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.name : "unknown");
    console.error("[elemental standings] load failed", { code });
    return null;
  }
}
