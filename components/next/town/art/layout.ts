import type { Place } from "@/lib/next/types";

/** The town's own coordinates, in art pixels. The sea is at the bottom, the water gate near the top. */
export const TOWN_H = 800;
export const SEA_Y = 668;
export const GATE_Y = 206;
export const MIST_Y = 158;
export const CANAL_HALF = 24;
const PATH = 7;

export const canalX = (width: number, y: number): number => Math.round(width / 2 + 5 * Math.sin(y / 74) + 2 * Math.sin(y / 29));
/** Half the canal's width; it opens out where it meets the sea. */
export const canalHalf = (y: number): number => (y < SEA_Y - 40 ? CANAL_HALF : CANAL_HALF + Math.round(((y - SEA_Y + 40) / 12) ** 2 * 1.6));

export interface Spot {
  /** Left edge and ground line of the building. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Where its boat lies, and where people stand. */
  dockX: number;
  dockY: number;
  standX: number;
  standY: number;
}

export const BUILDING_W = 56;

const baseline = (place: Place): number => (place.row === 4 ? 146 : 616 - place.row * 104) - (place.side === "left" ? 18 : 0);

export function spotOf(place: Place, width: number): Spot {
  if (place.kind === "foodboat") {
    // She floats where the canal meets the sea.
    const x = canalX(width, SEA_Y) + 14;
    return { x, y: SEA_Y + 26, w: BUILDING_W, h: 40, dockX: x - 34, dockY: SEA_Y + 30, standX: x + 20, standY: SEA_Y + 20 };
  }
  const y = baseline(place);
  const middle = canalX(width, y);
  const left = place.side === "left";
  const x = left ? middle - CANAL_HALF - PATH - BUILDING_W : middle + CANAL_HALF + PATH;
  return {
    x, y, w: BUILDING_W, h: 58,
    dockX: left ? canalX(width, y + 6) - CANAL_HALF + 2 : canalX(width, y + 6) + CANAL_HALF - 24,
    dockY: y + 8,
    standX: left ? x + BUILDING_W - 18 : x + 10,
    standY: y + 11,
  };
}

/** The part of the town around one building, for the picture at the top of its pages. */
export function frameOf(place: Place, width: number, frameW: number, frameH: number): { x: number; y: number } {
  const spot = spotOf(place, width);
  const middle = spot.x + spot.w / 2 + (place.side === "left" ? 12 : -12);
  return {
    x: Math.round(Math.max(0, Math.min(width - frameW, middle - frameW / 2))),
    y: Math.round(Math.max(0, Math.min(TOWN_H - frameH, spot.y + 26 - frameH))),
  };
}
