import { type Block, type BlockId, BLOCKS } from "@/lib/content/shift-high/blocks";
import { type Foundation, riskiest, traceBack, type Verdict } from "@/lib/shift-high/foundation";
import { lastSend, type LoopTeam, poorReaction, type Send } from "@/lib/shift-high/loop";

export type Weakest = {
  block: Block;
  /** Set when people's reaction to the newest work was poor: the way from the product down to the root. */
  poor: { send: Send; path: Block[] } | null;
};

/** The block a mentor should look at first. */
export function weakestOf(team: LoopTeam): Weakest {
  const send = lastSend(team);
  if (!send || !poorReaction(send.reaction)) return { block: riskiest(team.foundation, team.stop), poor: null };
  const { path, fix } = traceBack(team.foundation, team.stop);
  return { block: fix, poor: { send, path } };
}

/** What the mentor said about blocks in the same moment as a note, roots first. */
export function verdictsAt(state: Foundation, at: string): { id: BlockId; name: string; verdict: Verdict }[] {
  return BLOCKS.flatMap(({ id, name }) => {
    const { verdict } = state[id];
    return verdict?.at === at ? [{ id, name, verdict }] : [];
  });
}
