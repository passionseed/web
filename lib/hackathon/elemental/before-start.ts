import "server-only";

import type { BeforeStartData } from "@/components/hackathon/elemental/research/BeforeStart";
import { getHandIn, getRegistrationForResearch } from "@/lib/supabase/hackathon-research";

import { maskEmail, parentLinkLive, parentState, researchCounts, soloSignUp, teamKey } from "./research";

/** The paid page's "before you start" card, for one sign-up. Null when it can't be read. */
export async function loadBeforeStart(payToken: string): Promise<BeforeStartData | null> {
  try {
    const reg = await getRegistrationForResearch(payToken);
    if (!reg || reg.status !== "paid") return null;
    const handIn = await getHandIn(reg.eventSlug, teamKey(reg.teamId, reg.id));
    // A group's questionnaire and research choices aren't the account's to give or to read.
    const solo = soloSignUp(reg);
    return {
      solo,
      members: reg.members.map((m) => ({
        id: m.id,
        position: m.position,
        name: (m.nickname || m.full_name || "").trim().split(/\s+/)[0] ?? "",
        parent: parentState(m),
        parentEmailMasked: maskEmail(m.parent_email),
        parentLinkExpired: Boolean(m.parent_email) && !parentLinkLive(m.parent_token_expires_at),
        answered: solo && Boolean(m.start_answered_at),
        needsAnswers: solo,
        researchCounts: researchCounts(m, solo),
      })),
      handedIn: Boolean(handIn),
    };
  } catch (error) {
    // Before the migration runs, or a database hiccup: the rest of the page still works.
    console.error("[elemental-research] before-start load failed:", error);
    return null;
  }
}
