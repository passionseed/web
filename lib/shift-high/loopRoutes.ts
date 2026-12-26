import type { BlockId } from "@/lib/content/shift-high/blocks";

/** Every page of the loop preview. Link through these, so a page can move without breaking the others. */
const BASE = "/shift-high/loop";

export const LOOP_ROUTES = {
  team: BASE,
  /** What has happened so far. */
  story: `${BASE}/story`,
  /** The foundation check; `block` opens one of its blocks. */
  foundation: (block?: BlockId) => `${BASE}/foundation${block ? `?block=${block}` : ""}`,
  stop: (n: number) => `${BASE}/stop/${n}`,
  /** The team's board, opened from a stop; `sheet` puts that stop's helper sheet on it. */
  board: (n: number, sheet = false) => `${BASE}/board?stop=${n}${sheet ? "&sheet=1" : ""}`,
  send: `${BASE}/send`,
  book: `${BASE}/book`,
  queue: `${BASE}/mentor`,
  /** The mentors' messages on Discord, as they would look. */
  pings: `${BASE}/mentor/pings`,
  /** Makes the mentor side an app on the phone's home screen. */
  manifest: `${BASE}/mentor/manifest.webmanifest`,
  /** A made-up product to open from the brief. A real team's link goes to its own site. */
  product: (teamId: string) => `${BASE}/product/${teamId}`,
  brief: (teamId: string) => `${BASE}/mentor/${teamId}`,
  /** The mentor's note after a talk. */
  note: (teamId: string) => `${BASE}/mentor/${teamId}/note`,
  /** The adult's check of the place a team wants to visit. */
  place: (teamId: string) => `${BASE}/mentor/${teamId}/place`,
} as const;
