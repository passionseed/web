import { ELEMENT_CHAPTERS, type ElementKey } from "@/components/hackathon/elemental/media";

/**
 * The element-select page (/hackathon/elemental/home/element): a team sees
 * the five elements and their problems, and any member picks or changes the
 * team's element until hand-in (Big, 2026-12-04: "let them change until
 * submission"). Students were asking "เลือกธาตุยังไงครับ": 90 of 124 paid
 * teams had an element staff picked for them, and the only picker was on the
 * pay page.
 */
export type ElementSelectData = {
  /** The registration's pay token: the save route's key. */
  token: string;
  teamName: string | null;
  element: ElementKey | null;
  /** Who set it last: the team, or staff (the balanced assignment). */
  setBy: "team" | "staff" | null;
  /** Paid teams on each element now (totals only). */
  counts: Record<ElementKey, number>;
  /** The team is on the island: a change moves its Discord room and its board link. */
  onIsland: boolean;
  /** No more changes from the page: past hand-in, or the team handed in. */
  locked: "open" | "deadline" | "handedIn";
};

export const ELEMENT_ORDER: readonly ElementKey[] = ELEMENT_CHAPTERS.map((c) => c.key);

/** The next element round the row, either way. */
export function stepElement(from: ElementKey, by: 1 | -1): ElementKey {
  const i = ELEMENT_ORDER.indexOf(from);
  return ELEMENT_ORDER[(i + by + ELEMENT_ORDER.length) % ELEMENT_ORDER.length];
}

/** How many of `slots` pixel blocks a count fills, against the busiest element (at least one when any team is there). */
export function crowdBlocks(n: number, max: number, slots = 6): number {
  if (n <= 0 || max <= 0) return 0;
  return Math.max(1, Math.round((n / max) * slots));
}

export type ElementSelectQuery = Partial<Record<"element" | "by" | "locked" | "island" | "name", string>>;

/**
 * Made-up data for /hackathon/elemental/home/element/demo:
 * &element=fire|water|earth|air|aether|none (default earth), &by=team|staff
 * (default staff), &locked=deadline|handedIn, &island=0, &name=.
 */
export function demoElementSelect(q: ElementSelectQuery): ElementSelectData {
  const picked = q.element === "none" ? null : (ELEMENT_ORDER.find((k) => k === q.element) ?? "earth");
  return {
    token: "demo",
    teamName: q.name ?? "ทีมตัวอย่าง",
    element: picked,
    setBy: picked ? (q.by === "team" ? "team" : "staff") : null,
    counts: { earth: 22, water: 24, air: 23, fire: 21, aether: 23 },
    onIsland: q.island !== "0",
    locked: q.locked === "deadline" || q.locked === "handedIn" ? q.locked : "open",
  };
}
