/**
 * The full-screen Elemental island: how big the island is drawn, where it
 * sits in the scrollable world, and what part of the (endless) sea the
 * canvas covers. Pure and client-safe; ElementalIslandMap feeds it the screen
 * (useScreenBox) and reads the answer back as CSS px and native px.
 *
 * The answer has SHIFT High Island's shape (lib/shift-island/live/world.ts
 * WorldLayout), so SHIFT's scrollToCentre and its canvas crop work on it
 * unchanged. Only the scale differs: SHIFT's art is small and drawn at whole
 * device pixels (2x and up), while the Elemental picture is 1152 x 1600
 * native px, so here the scale is continuous:
 *
 * - Whole: the island fits the screen between the floating controls.
 * - Close (phones, the default there): at least CLOSE_SCALE, where the plot
 *   buttons' 48px floors never overlap; the world pans by native scroll.
 * - The world is never smaller than the screen; a bigger island adds a strip
 *   of sea on every side so no plot has to sit under the controls.
 */
import type { Insets, WorldLayout } from "@/lib/shift-island/live/world";

/** Room kept clear for the overlays, CSS px on top of the safe-area insets. */
export interface Room {
  top: number;
  bottom: number;
  side: number;
}

/** The page: the title card (collapsed) above, the control bar below. */
export const HUD_ROOM: Room = { top: 72, bottom: 80, side: 12 };
/** A signed-in student's page: the folded title card also holds the 48px "your plot" button. */
export const HUD_ROOM_MINE: Room = { ...HUD_ROOM, top: 136 };
/** ?screen=1: only the level strip below. */
export const SCREEN_ROOM: Room = { top: 16, bottom: 96, side: 16 };

/**
 * CSS px per native pixel close up: the portrait island 1152 px wide, where
 * every plot button (at least 48 x 48 px) clears its neighbours.
 */
export const CLOSE_SCALE = 1;

export interface ImmersiveInput {
  /** The screen (the world's scroller), CSS px. */
  viewW: number;
  viewH: number;
  dpr: number;
  /** The island picture, native px. */
  sceneW: number;
  sceneH: number;
  safe: Insets;
  whole: boolean;
  room?: Room;
}

const finite = (v: number, fallback: number) => (Number.isFinite(v) && v > 0 ? v : fallback);

/** Rounds a CSS length to the device pixel grid. */
function snap(v: number, dpr: number): number {
  return Math.round(v * dpr) / dpr;
}

/** The scale at which the whole island fits between the overlays. */
export function fitScale(input: ImmersiveInput): number {
  const room = input.room ?? HUD_ROOM;
  const availW = Math.max(1, input.viewW - input.safe.left - input.safe.right - 2 * room.side);
  const availH = Math.max(1, input.viewH - input.safe.top - input.safe.bottom - room.top - room.bottom);
  return Math.min(availW / input.sceneW, availH / input.sceneH);
}

/** True when the close-up is bigger than the whole island, so the toggle between them means something. */
export function canZoom(input: ImmersiveInput): boolean {
  return fitScale(input) < CLOSE_SCALE * 0.95;
}

/**
 * The smallest plot target, CSS px, the whole island may start with: a finger
 * needs about 44px (touch screens start close up, where every plot button is
 * at least 48px), a mouse can aim at a much smaller box.
 */
export const START_TARGET = { coarse: 44, fine: 14 } as const;

/**
 * True when the page should open on the whole island rather than close up:
 * only when the smallest plot (native px, the shorter side of its box) would
 * still be an easy target at the fitted scale. A phone turned sideways is
 * 768px or wider but its plots would be about 6px wide, so it starts close up.
 */
export function startsWhole(input: ImmersiveInput, smallestPlot: number, coarse: boolean): boolean {
  if (!Number.isFinite(smallestPlot)) return true;
  return fitScale(input) * smallestPlot >= (coarse ? START_TARGET.coarse : START_TARGET.fine);
}

export function immersiveLayout(input: ImmersiveInput): WorldLayout {
  const room = input.room ?? HUD_ROOM;
  const dpr = finite(input.dpr, 1);
  const viewW = Math.max(1, input.viewW);
  const viewH = Math.max(1, input.viewH);
  const fit = fitScale(input);
  const scale = input.whole ? fit : Math.max(fit, CLOSE_SCALE);
  const iw = input.sceneW * scale;
  const ih = input.sceneH * scale;

  const left = input.safe.left + room.side;
  const right = input.safe.right + room.side;
  const top = input.safe.top + room.top;
  const bottom = input.safe.bottom + room.bottom;

  const fitsX = iw + left + right <= viewW + 0.5;
  const fitsY = ih + top + bottom <= viewH + 0.5;
  const worldW = fitsX ? viewW : Math.ceil(iw + left + right);
  const worldH = fitsY ? viewH : Math.ceil(ih + top + bottom);
  const x = snap(fitsX ? left + (viewW - left - right - iw) / 2 : left, dpr);
  const y = snap(fitsY ? top + (viewH - top - bottom - ih) / 2 : top, dpr);

  // Whole native pixels from the world's top-left corner to its bottom-right one (the canvas's crop).
  const fx = -Math.ceil(x / scale - 1e-9);
  const fy = -Math.ceil(y / scale - 1e-9);
  const fw = Math.ceil((worldW - x) / scale - 1e-9) - fx;
  const fh = Math.ceil((worldH - y) / scale - 1e-9) - fy;

  return {
    scale,
    world: { w: worldW, h: worldH },
    island: { x, y, w: iw, h: ih },
    frame: { x: fx, y: fy, w: fw, h: fh },
    canvas: { x: x + fx * scale, y: y + fy * scale, w: fw * scale, h: fh * scale },
    fits: fitsX && fitsY,
  };
}
