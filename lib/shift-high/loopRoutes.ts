import type { BlockId } from "@/lib/content/shift-high/blocks";

/** Every page of the loop preview. Link through these, so a page can move without breaking the others. */
const BASE = "/shift-high/loop";

export const LOOP_ROUTES = {
  team: BASE,
  /** The foundation check; `block` opens one of its blocks. */
  foundation: (block?: BlockId) => `${BASE}/foundation${block ? `?block=${block}` : ""}`,
  stop: (n: number) => `${BASE}/stop/${n}`,
  send: `${BASE}/send`,
  book: `${BASE}/book`,
  queue: `${BASE}/mentor`,
  /** A made-up product to open from the brief. A real team's link goes to its own site. */
  product: (teamId: string) => `${BASE}/product/${teamId}`,
  brief: (teamId: string) => `${BASE}/mentor/${teamId}`,
} as const;
