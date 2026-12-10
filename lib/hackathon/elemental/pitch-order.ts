import { OWNER_ELEMENTS, type OwnerElement } from "./owner-link";

/**
 * The order finalists pitch in on judging day (Fri 11 Dec, on Google Meet),
 * so the judge page walks teams in the order the judge hears them (Big,
 * 2026-12-10: "follow pitch order"). Staff set it per element on the staff
 * scores page; each element pitches in its own judging hour. Pure: the store
 * is pitch-order-store.ts.
 */

export type PitchOrder = Partial<Record<OwnerElement, string[]>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_PER_ELEMENT = 200;

export const isTeamId = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** Team ids, deduplicated, at most 200; anything else is dropped. */
export function cleanIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.filter(isTeamId))].slice(0, MAX_PER_ELEMENT);
}

/** Reads the stored file ({ byElement: { fire: [ids] } }); a bad file reads as no order. */
export function parsePitchOrder(raw: unknown): PitchOrder {
  const by = raw && typeof raw === "object" ? (raw as { byElement?: unknown }).byElement : null;
  if (!by || typeof by !== "object") return {};
  const order: PitchOrder = {};
  for (const element of OWNER_ELEMENTS) {
    const ids = cleanIds((by as Record<string, unknown>)[element]);
    if (ids.length > 0) order[element] = ids;
  }
  return order;
}

/**
 * Elements in the order they are judged: by each element's earliest judging
 * slot, then the rest in the usual element order.
 */
export function elementsBySlot(slots: readonly { element: OwnerElement | null; startsAt: string }[]): OwnerElement[] {
  const first = new Map<OwnerElement, string>();
  for (const s of slots) {
    if (!s.element) continue;
    const seen = first.get(s.element);
    if (!seen || s.startsAt < seen) first.set(s.element, s.startsAt);
  }
  return [...OWNER_ELEMENTS].sort((a, b) => {
    const ta = first.get(a);
    const tb = first.get(b);
    if (ta && tb) return ta.localeCompare(tb);
    if (ta) return -1;
    if (tb) return 1;
    return OWNER_ELEMENTS.indexOf(a) - OWNER_ELEMENTS.indexOf(b);
  });
}

/**
 * Teams by element (in `elementOrder`), then by the staff pitch order. Teams
 * staff have not placed yet follow, in the order staff ticked them as
 * finalists, then in their original order.
 */
export function sortByPitch<T extends { id: string; element: OwnerElement; finalistAt?: string | null }>(
  teams: readonly T[],
  order: PitchOrder,
  elementOrder: readonly OwnerElement[] = OWNER_ELEMENTS
): T[] {
  const original = new Map(teams.map((t, i) => [t.id, i]));
  const elementRank = (e: OwnerElement) => {
    const i = elementOrder.indexOf(e);
    return i === -1 ? elementOrder.length + OWNER_ELEMENTS.indexOf(e) : i;
  };
  const place = (t: T) => {
    const i = order[t.element]?.indexOf(t.id) ?? -1;
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...teams].sort(
    (a, b) =>
      elementRank(a.element) - elementRank(b.element) ||
      place(a) - place(b) ||
      (a.finalistAt ?? "~").localeCompare(b.finalistAt ?? "~") ||
      (original.get(a.id) ?? 0) - (original.get(b.id) ?? 0)
  );
}

/** Moves one id up (-1) or down (+1); unchanged at either end or when missing. */
export function moveId(ids: readonly string[], id: string, delta: -1 | 1): string[] {
  const from = ids.indexOf(id);
  const to = from + delta;
  if (from === -1 || to < 0 || to >= ids.length) return [...ids];
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
