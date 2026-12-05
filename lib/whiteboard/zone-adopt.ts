import { isShiftCardKind, zoneNoteOf } from "./shift-cards";

/**
 * Stickies a person puts in a column that carries its own note (an Elemental
 * team board column): from the sticky tool, pasted, or dragged in from
 * elsewhere. Each one joins the column it sits in, the way "+ เพิ่ม" notes do:
 * it takes the column's colour and card kind and becomes part of the canvas.
 * A blank one is marked to become the column's fill-in note. SHIFT canvases,
 * whose zones carry no note, are left alone. Pure: the caller applies it.
 */

type Bound = { id: string; type: string };
export type AdoptElement = {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  isDeleted?: boolean;
  locked?: boolean;
  frameId?: string | null;
  containerId?: string | null;
  backgroundColor?: string;
  strokeColor?: string;
  boundElements?: readonly Bound[] | null;
  text?: string;
  originalText?: string;
  customData?: Record<string, unknown> | null;
};

export type Adoption = {
  id: string;
  zoneId: string;
  /** What the sticky changes to: the column's colour, its card kind, the canvas it is on. */
  change: { backgroundColor: string; strokeColor: string; frameId: string; customData: Record<string, unknown> };
  /** Its bound text, which moves into the canvas with it. */
  textIds: string[];
  /** Nothing written on it yet: it can become the column's fill-in note. */
  blank: boolean;
};

/** Bigger than this is a background shape, not a sticky (isPlacementObstacle's limit). */
const MAX_STICKY_AREA = 500 * 500;
/** Starters that stay what they are in whichever column they sit (the prototype and before → after notes). */
const OWN_KIND_STARTERS = new Set(["prototype", "change"]);

const centre = (el: AdoptElement) => ({ x: el.x + el.width / 2, y: el.y + el.height / 2 });
const inside = (p: { x: number; y: number }, box: AdoptElement) =>
  p.x >= box.x && p.x <= box.x + box.width && p.y >= box.y && p.y <= box.y + box.height;

function isSticky(el: AdoptElement): boolean {
  const cd = el.customData ?? {};
  if (el.type !== "rectangle" || el.isDeleted || el.locked || el.containerId) return false;
  if (!el.backgroundColor || el.backgroundColor === "transparent") return false;
  if (el.width * el.height > MAX_STICKY_AREA) return false;
  // Layout, bot-written notes and the starters that keep their own kind.
  if (cd.zone || cd.zoneLabel || cd.canvasHint || cd.elementalDivider || cd.source) return false;
  return !OWN_KIND_STARTERS.has(String(cd.elementalStarter ?? ""));
}

/** The changes that bring every sticky in the canvas `frameId`'s note-carrying columns into its column. */
export function zoneAdoptions(elements: readonly AdoptElement[], frameId: string): Adoption[] {
  const live = elements.filter((el) => !el.isDeleted);
  const frame = live.find((el) => el.id === frameId && el.type === "frame" && typeof el.customData?.project === "string");
  if (!frame) return [];
  const zones = live
    .filter((el) => el.type === "rectangle" && el.frameId === frameId && typeof el.customData?.zone === "string" && zoneNoteOf(el))
    // A zone may keep its notes as they are (the problem map, whose notes are causes, a problem and effects).
    .filter((el) => el.customData?.adopt !== false)
    .sort((a, b) => a.width * a.height - b.width * b.height);
  if (zones.length === 0) return [];
  const byId = new Map(live.map((el) => [el.id, el]));

  const out: Adoption[] = [];
  for (const el of live) {
    if (!isSticky(el)) continue;
    // In this canvas, or dropped on it without joining it (the sticky tool places stickies outside any frame).
    if (el.frameId !== frameId && (el.frameId || !inside(centre(el), frame))) continue;
    const zone = zones.find((z) => inside(centre(el), z));
    if (!zone) continue;
    const note = zoneNoteOf(zone)!;
    const kind = zone.customData!.zone;
    const cd = el.customData ?? {};
    const { card: _card, ...rest } = cd;
    const customData = isShiftCardKind(kind) ? { ...rest, card: kind } : rest;
    const texts = (el.boundElements ?? []).filter((b) => b.type === "text").map((b) => byId.get(b.id)).filter((t): t is AdoptElement => Boolean(t));
    const blank = !("template" in cd) && texts.every((t) => !(t.originalText ?? t.text ?? "").trim());
    const joined = el.frameId === frameId && el.backgroundColor === note.color && cd.card === customData.card;
    if (joined && !blank) continue;
    out.push({
      id: el.id,
      zoneId: zone.id,
      change: {
        backgroundColor: note.color,
        // A sticky's border is its fill; a deliberate border stays.
        strokeColor: el.strokeColor === el.backgroundColor ? note.color : (el.strokeColor ?? note.color),
        frameId,
        customData,
      },
      textIds: texts.map((t) => t.id),
      blank,
    });
  }
  return out;
}
