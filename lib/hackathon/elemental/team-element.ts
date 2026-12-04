import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * The team's element: a soft preference any member can change at any time,
 * never a blocking step (Big, 2026-11-30). The data and API live on
 * hackathon_event_teams and come in a separate pull request. Until then the
 * home builds against this interface with a stub, and the chip shows only on
 * the demo (TEAM_ELEMENT_READY is false).
 *
 * The home reads the element in home-data.ts (loadHomeElement, island
 * first) and links to the element-select page (/hackathon/elemental/home/element);
 * the chip stays off.
 */

export type ElementKey = (typeof ELEMENTAL.elements)[number]["key"];

export const ELEMENT_KEYS = ELEMENTAL.elements.map((e) => e.key) as readonly ElementKey[];

export function parseElement(value: unknown): ElementKey | null {
  return ELEMENT_KEYS.find((k) => k === value) ?? null;
}

export function elementTh(key: ElementKey): string {
  return ELEMENTAL.elements.find((e) => e.key === key)?.th ?? key;
}

/** Off until the team-element data and API land. */
export const TEAM_ELEMENT_READY = false;

/** Where the chip saves a change: POST { element } (the other pull request's route). */
export const ELEMENT_SAVE_PATH = (token: string) => `/api/hackathon/elemental/${token}/element`;
