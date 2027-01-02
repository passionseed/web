/** Every page of the voyage preview. Link through these, so a page can move without breaking the others. */
const BASE = "/shift-high/voyage";

export const VOYAGE_ROUTES = {
  sky: BASE,
  /** Plans the next loop, or changes the plan of the one being flown. */
  plan: `${BASE}/plan`,
  /** What the team learned from real people before it came to us. */
  before: `${BASE}/before`,
  /** The loop being flown. */
  loop: `${BASE}/loop`,
  /** What a real person did or said, which closes the loop. */
  land: `${BASE}/land`,
  /** The still screen right after a loop closes. */
  landed: `${BASE}/landed`,
  /** The ship on its way to the next planet, then the sky. */
  fly: `${BASE}/fly`,
  log: `${BASE}/log`,
  /** All seven on one map, then in a list. */
  planets: `${BASE}/planets`,
  planet: (n: number) => `${BASE}/planet/${n}`,
  /** Stuck: the black hole. */
  hole: `${BASE}/hole`,
  mentor: `${BASE}/mentor`,
  brief: (teamId: string) => `${BASE}/mentor/${teamId}`,
} as const;
