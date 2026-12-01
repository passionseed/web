import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

/**
 * The team's element: a soft preference any member can change at any time,
 * never a blocking step (Big, 2026-11-30). The data and API live on
 * hackathon_event_teams and come in a separate pull request. Until then the
 * home builds against this interface with a stub, and the chip shows only on
 * the demo (TEAM_ELEMENT_READY is false).
 *
 * To wire it: set TEAM_ELEMENT_READY to true, read the element in
 * loadTeamElement, and point ELEMENT_SAVE_PATH at the real endpoint.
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

/** The team's (or a solo sign-up's) element. Stub: always "not picked" until the data lands. */
export async function loadTeamElement(_owner: { registrationId: string; teamId: string | null }): Promise<ElementKey | null> {
  return null;
}
