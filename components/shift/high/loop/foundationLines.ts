import { FOUNDATION_COPY, LEVEL_COPY, REACTION_COPY } from "@/lib/content/shift-high/blocks";
import { type BlockState, isUntold } from "@/lib/shift-high/foundation";
import { lastSend, type LoopTeam } from "@/lib/shift-high/loop";

/** "ได้ยินจากคนจริง", with the mentor's doubt when there is one: that is what makes a block count as a guess. */
export function levelLine(state: BlockState): string {
  const { level, verdict } = state;
  const label = isUntold(state) ? FOUNDATION_COPY.untold : LEVEL_COPY[level].label;
  return verdict?.kind === "questioned" ? `${label} · ${FOUNDATION_COPY.questioned}` : label;
}

/** Why this block is the one shown. A team that never said how it knows is not told its evidence is thin. */
export const weakLabel = (state: BlockState): string => (isUntold(state) ? FOUNDATION_COPY.unsure : FOUNDATION_COPY.riskiest);

/** What people did the last time they tried it, in the team's own words. Null when it went well, or nobody tried it. */
export function resultLine(team: LoopTeam): string | null {
  const send = lastSend(team);
  if (!send || send.reaction === "good" || send.reaction === "none") return null;
  return `คนลองแล้ว ${REACTION_COPY[send.reaction]}: ${send.happened}`;
}
