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
 * - Close (the default everywhere): about CLOSE_TILES tiles across the
 *   screen, so the island feels like a place you stand in rather than a map,
 *   and never under CLOSE_SCALE, where the plot buttons' 48px floors never
 *   overlap; the world pans by native scroll (a mouse drags it).
 * - The world is never smaller than the screen; a bigger island adds a strip
 *   of sea on every side so no plot has to sit under the controls.
 */
import { TILE } from "@/bot/src/quests/island/scene";
import { HUD_RESERVE, type Insets, type WorldLayout } from "@/lib/shift-island/live/world";

/** Room kept clear for the overlays, CSS px on top of the safe-area insets. */
export interface Room {
  top: number;
  bottom: number;
  side: number;
  /** Extra room on the right only (the shared screen's ranking panel). */
  right?: number;
}

/** The page: the title card (collapsed) above, the control bar below. */
export const HUD_ROOM: Room = { top: 72, bottom: 80, side: 12 };
/** A signed-in student's page: the folded title card also holds the 48px "your plot" button. */
export const HUD_ROOM_MINE: Room = { ...HUD_ROOM, top: 136 };
/** ?screen=1: only the level strip below. */
export const SCREEN_ROOM: Room = { top: 16, bottom: 96, side: 16 };
/** ?screen=1 with the ranking: its panel (SCREEN_RANKING_W wide) stands at the right, beside the island. */
export const SCREEN_RANKING_W = 560;
export const SCREEN_ROOM_RANKED: Room = { ...SCREEN_ROOM, right: SCREEN_RANKING_W + 16 };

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
  const availW = Math.max(1, input.viewW - input.safe.left - input.safe.right - 2 * room.side - (room.right ?? 0));
  const availH = Math.max(1, input.viewH - input.safe.top - input.safe.bottom - room.top - room.bottom);
  return Math.min(availW / input.sceneW, availH / input.sceneH);
}

/** True when the close-up is bigger than the whole island, so the toggle between them means something. */
export function canZoom(input: ImmersiveInput): boolean {
  return fitScale(input) < closeScale(input) * 0.95;
}

/**
 * Tiles across the screen close up: a phone (24 tiles at CLOSE_SCALE) and a
 * desktop (about 36) both see the plaza and the plots round it, not the map.
 */
export const CLOSE_TILES = 36;

/**
 * The close-up scale: CLOSE_TILES tiles across the screen, rounded down to
 * whole device pixels per native pixel so the pixel art stays even, never
 * under CLOSE_SCALE (or the whole island's fit, on a screen bigger than that).
 */
export function closeScale(input: ImmersiveInput): number {
  const dpr = finite(input.dpr, 1);
  const across = Math.max(1, input.viewW - input.safe.left - input.safe.right);
  const even = Math.floor((across / (CLOSE_TILES * TILE)) * dpr) / dpr;
  // CLOSE_SCALE itself is rounded up to the grid too: 1 CSS px is 2.625 device px on some phones.
  const close = Math.ceil(Math.max(CLOSE_SCALE, even) * dpr - 1e-9) / dpr;
  return Math.max(close, fitScale(input));
}

/**
 * The point in the middle of the view, percent of the island: the inverse of
 * SHIFT's scrollToCentre (unclamped), so a resize or a zoom change can keep
 * what the player was looking at instead of jumping back to the plaza.
 */
export function viewCentre(
  layout: WorldLayout,
  view: { w: number; h: number },
  scroll: { left: number; top: number },
  safe: Insets
): { x: number; y: number } {
  const top = safe.top + HUD_RESERVE.top;
  const bottom = safe.bottom + HUD_RESERVE.bottom;
  const roomMid = top + (view.h - top - bottom) / 2;
  const clamp = (v: number) => Math.min(100, Math.max(0, v));
  return {
    x: clamp(((scroll.left + view.w / 2 - layout.island.x) / Math.max(1, layout.island.w)) * 100),
    y: clamp(((scroll.top + roomMid - layout.island.y) / Math.max(1, layout.island.h)) * 100),
  };
}

export function immersiveLayout(input: ImmersiveInput): WorldLayout {
  const room = input.room ?? HUD_ROOM;
  const dpr = finite(input.dpr, 1);
  const viewW = Math.max(1, input.viewW);
  const viewH = Math.max(1, input.viewH);
  const fit = fitScale(input);
  const scale = input.whole ? fit : closeScale(input);
  const iw = input.sceneW * scale;
  const ih = input.sceneH * scale;

  const left = input.safe.left + room.side;
  const right = input.safe.right + room.side + (room.right ?? 0);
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
