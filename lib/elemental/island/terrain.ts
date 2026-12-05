/**
 * Paints the Elemental country's terrain over SHIFT's ground tiles: each
 * element's ground (layout.terrain), then the pieces that stand on it,
 * back to front: mountain peaks, a volcano per crater, pines and oaks, reeds, rocks,
 * heather and hay. Pieces never stand on a drawn plot's footprint (its tree,
 * soil and tag row), so an empty plot fills with its ground's forest, reeds
 * or rocks and a team's tree always stands on clear ground.
 *
 * Every Elemental renderer calls it: the plain PNG (render.ts) after the
 * tiles, and both GIFs on their baked land layer (gif.ts, before the live
 * trees are drawn). SHIFT's own pictures never do. Pure and deterministic.
 */
import { groundAt, spotFor, terrainAt, type ElementalLayout } from "./layout";
import { bitmap } from "./surface";

/** Pixels to paint on: packed RGBA words (SHIFT's packing), row-major. */
export interface PaintTarget {
  px: Uint32Array;
  width: number;
  height: number;
}

export interface Decor {
  sprite: string;
  x: number;
  y: number;
}

function rnd(x: number, y: number, s: number): number {
  let h = Math.imul(x + 3, 374761393) ^ Math.imul(y + 11, 668265263) ^ Math.imul(s + 5, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function blit(target: PaintTarget, name: string, x: number, y: number): void {
  const b = bitmap(name);
  for (let j = 0; j < b.h; j++) {
    const ty = y + j;
    if (ty < 0 || ty >= target.height) continue;
    const row = ty * target.width;
    for (let i = 0; i < b.w; i++) {
      const tx = x + i;
      const v = b.px[j * b.w + i];
      if (v !== 0 && tx >= 0 && tx < target.width) target.px[row + tx] = v;
    }
  }
}

/** The tiles a drawn plot covers (its 4 x 4 footprint), as row-major indexes in this layout. */
function occupied(layout: ElementalLayout, slots: Iterable<number>): Set<number> {
  const out = new Set<number>();
  for (const slot of slots) {
    const s = spotFor(slot, layout.orientation);
    // spotFor's portrait spot puts this same footprint on the transposed tiles.
    for (let y = s.y - 2; y <= s.y + 1; y++) for (let x = s.x - 1; x <= s.x + 2; x++) out.add((layout.pcy + y) * layout.cols + layout.pcx + x);
  }
  return out;
}

/** Which piece stands on a tile of this terrain, if any (by a fixed roll per tile). */
function pieceFor(terrain: string, roll: number, alt: number): string | null {
  switch (terrain) {
    case "forest":
      return roll < 0.42 ? (alt < 0.65 ? "decor_pine" : "decor_oak") : null;
    case "farm":
      return roll < 0.035 ? "decor_hay" : null;
    case "marsh":
      return roll < 0.14 ? "decor_reed" : null;
    case "alpine":
      return roll < 0.1 ? "decor_rock" : null;
    case "ash":
      return roll < 0.1 ? "decor_ashrock" : null;
    case "highland":
      return roll < 0.1 ? "decor_heather" : null;
    default:
      return null;
  }
}

/** The pieces on the land, back to front (by their base row, then column), leaving the drawn plots clear. */
export function decorFor(layout: ElementalLayout, drawnSlots: Iterable<number>): Decor[] {
  const t = layout.tile;
  const taken = occupied(layout, drawnSlots);
  const list: (Decor & { base: number })[] = [];
  const portrait = layout.orientation === "portrait";
  const volcanoTiles = new Set<number>();
  for (let y = 0; y < layout.rows; y++) {
    for (let x = 0; x < layout.cols; x++) {
      const terrain = terrainAt(layout, x, y);
      if (!terrain) continue;
      // Rolls keyed by the country tile, so both orientations grow the same pieces.
      const [cx, cy] = portrait ? [y, x] : [x, y];
      if (terrain === "volcano") {
        volcanoTiles.add(y * layout.cols + x);
        continue;
      }
      if (terrain === "mountain") {
        // Peaks on every other tile of a staggered grid, so they read as a range.
        if ((cx + cy) % 2 === 0 && rnd(cx, cy, 1) < 0.85) {
          const p = bitmap("decor_peak");
          list.push({ sprite: "decor_peak", x: x * t + 8 - Math.floor(p.w / 2), y: y * t + t - p.h + 2, base: y * t + t + 2 });
        }
        continue;
      }
      if (taken.has(y * layout.cols + x)) continue;
      const piece = pieceFor(terrain, rnd(cx, cy, 2), rnd(cx, cy, 3));
      if (!piece) continue;
      const b = bitmap(piece);
      const jx = Math.floor(rnd(cx, cy, 4) * 7) - 3;
      const jy = Math.floor(rnd(cx, cy, 5) * 5) - 2;
      list.push({ sprite: piece, x: x * t + 8 - Math.floor(b.w / 2) + jx, y: y * t + t - b.h + jy, base: y * t + t + jy });
    }
  }
  // One volcano sprite per crater: each group of touching volcano tiles, at its centre.
  const v = bitmap("decor_volcano");
  for (const start of volcanoTiles) {
    const stack = [start];
    volcanoTiles.delete(start);
    let sx = 0;
    let sy = 0;
    let n = 0;
    while (stack.length) {
      const k = stack.pop()!;
      const x = k % layout.cols;
      const y = (k - x) / layout.cols;
      sx += x;
      sy += y;
      n++;
      for (const nb of [k - 1, k + 1, k - layout.cols, k + layout.cols]) {
        if (volcanoTiles.delete(nb)) stack.push(nb);
      }
    }
    const mx = ((sx / n + 0.5) * t) | 0;
    const base = (((sy / n + 0.5) * t) | 0) + 30;
    list.push({ sprite: "decor_volcano", x: mx - Math.floor(v.w / 2), y: base - v.h, base });
  }
  list.sort((a, b) => a.base - b.base || a.x - b.x);
  return list.map(({ sprite, x, y }) => ({ sprite, x, y }));
}

/** Paints each element's ground tiles over the SHIFT tiles, then the pieces. */
export function paintTerrain(target: PaintTarget, layout: ElementalLayout, drawnSlots: Iterable<number>): void {
  const t = layout.tile;
  for (let y = 0; y < layout.rows; y++) {
    for (let x = 0; x < layout.cols; x++) {
      if (terrainAt(layout, x, y)) blit(target, groundAt(layout, x, y), x * t, y * t);
    }
  }
  for (const d of decorFor(layout, drawnSlots)) blit(target, d.sprite, d.x, d.y);
}
