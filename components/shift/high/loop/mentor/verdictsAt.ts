import { type BlockId, BLOCKS } from "@/lib/content/shift-high/blocks";
import type { Foundation, Verdict } from "@/lib/shift-high/foundation";

/** What the mentor said about blocks in the same moment as a note, roots first. */
export function verdictsAt(state: Foundation, at: string): { id: BlockId; name: string; verdict: Verdict }[] {
  return BLOCKS.flatMap(({ id, name }) => {
    const { verdict } = state[id];
    return verdict?.at === at ? [{ id, name, verdict }] : [];
  });
}
