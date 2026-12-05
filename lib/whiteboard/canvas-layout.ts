import { FRAME_TAG } from "@/lib/elemental/board/contract";

import { ZONE_PAD } from "./shift-cards";

/**
 * The layout of an Elemental team board stays where the board builder put it
 * (lib/elemental/board/frame.ts): the columns, their titles and lines, the
 * plot label, the flow line and the parked-ideas bar. They are locked, but
 * Excalidraw's "Unlock all" unlocks them for anyone, and then a click on a
 * column's background selects it, so Delete removes it and every note in it
 * stops counting. This puts them back: locked again, and brought back if
 * deleted (a column at its title, level with the other columns). Elemental
 * canvases only; SHIFT canvases are left alone. Pure: the caller applies it.
 */

export type LayoutElement = {
  id: string;
  type: string;
  x: number;
  y: number;
  isDeleted?: boolean;
  locked?: boolean;
  frameId?: string | null;
  containerId?: string | null;
  customData?: Record<string, unknown> | null;
};

export type LayoutRepair = { id: string; locked: true; isDeleted?: false; x?: number; y?: number };

const LAYOUT_KEYS = ["zone", "zoneLabel", FRAME_TAG.header, "canvasHint", "elementalDivider"] as const;

const isZone = (el: LayoutElement) => el.type === "rectangle" && typeof el.customData?.zone === "string";

/** One of the board builder's layout elements in the canvas `frameId` (its ids start with the frame's). */
function isBuilderLayout(el: LayoutElement, frameId: string): boolean {
  if (el.frameId !== frameId || el.containerId || !el.id.startsWith(`${frameId}-`)) return false;
  const cd = el.customData ?? {};
  return LAYOUT_KEYS.some((key) => Boolean(cd[key]));
}

/** The changes that lock and restore the layout of the Elemental canvas `frameId`. */
export function layoutRepairs(elements: readonly LayoutElement[], frameId: string): LayoutRepair[] {
  const frame = elements.find((el) => el.id === frameId && el.type === "frame" && !el.isDeleted);
  if (!frame || typeof frame.customData?.[FRAME_TAG.team] !== "string") return [];
  const layout = elements.filter((el) => isBuilderLayout(el, frameId));
  const byId = new Map(elements.map((el) => [el.id, el]));
  // All columns share one top edge, so a column brought back lines up with the ones still there.
  const liveZoneTop = layout.find((el) => isZone(el) && !el.isDeleted)?.y;

  const out: LayoutRepair[] = [];
  for (const el of layout) {
    if (!el.isDeleted) {
      if (el.locked !== true) out.push({ id: el.id, locked: true });
      continue;
    }
    const repair: LayoutRepair = { id: el.id, locked: true, isDeleted: false };
    if (isZone(el)) {
      // It may have been dragged before it was deleted: back under its title.
      const title = byId.get(`${el.id}-title`);
      if (title && !title.isDeleted) repair.x = title.x - ZONE_PAD;
      if (liveZoneTop !== undefined) repair.y = liveZoneTop;
    }
    out.push(repair);
  }
  return out;
}
