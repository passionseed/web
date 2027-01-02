/** The foundation check's rules (lib/content/shift-high/blocks.ts). Pure: no database, no React. */
import { type Block, BLOCK_IDS, BLOCKS, type BlockId, type Level, LEVELS } from "@/lib/content/shift-high/blocks";

export type Verdict = { kind: "confirmed" | "questioned"; why: string | null; mentor: string; at: string };

export type BlockState = {
  /** Set by the team. */
  level: Level;
  /** What the team points at, in its own words. Null: nothing yet, so the block is a guess. */
  evidence: { text: string; /** A piece on the team's board. */ item: string | null } | null;
  /** The latest mentor's view of it. New evidence from the team clears it. */
  verdict: Verdict | null;
};

export type Foundation = Record<BlockId, BlockState>;

export const EMPTY_BLOCK: BlockState = { level: "guess", evidence: null, verdict: null };

export function foundation(known: Partial<Foundation> = {}): Foundation {
  return Object.fromEntries(BLOCK_IDS.map((id) => [id, known[id] ?? EMPTY_BLOCK])) as Foundation;
}

/** How much a block can carry, 0 to 2. No evidence, or a mentor who questions it, counts as a guess. */
export function strength(state: BlockState): number {
  if (!state.evidence || state.verdict?.kind === "questioned") return 0;
  return LEVELS.indexOf(state.level);
}

/** The team has not said how it knows this. Nothing sent, or sent without saying: never call that a guess. */
export const isUntold = ({ level, evidence }: BlockState): boolean => level === "guess" && !evidence;

/** The blocks a team at `stop` already stands on, roots first. Later ones are not weak, only not reached. */
export function reached(stop: number): readonly Block[] {
  return BLOCKS.filter((block) => block.stop <= stop);
}

function weakest(blocks: readonly Block[], state: Foundation): Block {
  return blocks.reduce((worst, block) => (strength(state[block.id]) < strength(state[worst.id]) ? block : worst));
}

/** The riskiest block: the weakest one reached, and the deepest of equals, because the rest stand on it. */
export function riskiest(state: Foundation, stop: number): Block {
  return weakest(reached(stop), state);
}

/** After a poor reaction at `stop`: the blocks under it, from there down to the roots, and the one to fix. */
export function traceBack(state: Foundation, stop: number): { path: Block[]; fix: Block } {
  const under = BLOCKS.filter((block) => block.stop < stop);
  const blocks = under.length > 0 ? under : reached(stop);
  return { path: [...blocks].reverse(), fix: weakest(blocks, state) };
}

/** The team sets a block. Changed evidence needs a mentor's eyes again. A block with no evidence is a guess. */
export function setBlock(state: Foundation, id: BlockId, level: Level, evidence: BlockState["evidence"]): Foundation {
  return { ...state, [id]: { level: evidence ? level : "guess", evidence, verdict: null } };
}

export function judgeBlock(state: Foundation, id: BlockId, verdict: Verdict): Foundation {
  return { ...state, [id]: { ...state[id], verdict } };
}
