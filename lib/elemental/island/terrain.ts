/**
 * Paints the Elemental country's terrain over SHIFT's ground tiles: each
 * element's ground (layout.terrain, its edges made ragged at pixel level so
 * no zone reads as tile steps or squares), then the pieces that stand on it,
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

/** Smooth value noise in [0, 1) on a grid of `cell` px. */
function smoothNoise(x: number, y: number, cell: number, s: number): number {
  const gx = x / cell;
  const gy = y / cell;
  const xi = Math.floor(gx);
  const yi = Math.floor(gy);
  const fx = gx - xi;
  const fy = gy - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = rnd(xi, yi, s);
  const b = rnd(xi + 1, yi, s);
  const c = rnd(xi, yi + 1, s);
  const d = rnd(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const groundCache = new Map<string, Uint32Array>();

/**
 * Every terrain tile's ground pixels, with the edges between two grounds
 * drawn as smooth, ragged contours instead of tile steps: each pixel weighs
 * the grounds of the four tiles around it (bilinear, so corners are cut on
 * the diagonal), adds a little noise per ground (keyed by country pixel, so
 * both orientations match) and takes the heaviest. Only terrain tiles take
 * part: the sea, shores, beaches and the plaza keep their SHIFT tiles. Zero
 * where the SHIFT tile shows. Built once per orientation.
 */
function groundLayer(layout: ElementalLayout): Uint32Array {
  const cached = groundCache.get(layout.orientation);
  if (cached) return cached;
  const t = layout.tile;
  const { cols, rows, width } = layout;
  const out = new Uint32Array(layout.width * layout.height);
  const portrait = layout.orientation === "portrait";
  // Per tile: its ground sprite's pixels and a ground id (variants of one ground share it), or null off the terrain.
  const sprite: (Uint32Array | null)[] = new Array(cols * rows).fill(null);
  const ground = new Int16Array(cols * rows).fill(-1);
  const ids = new Map<string, number>();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!terrainAt(layout, x, y)) continue;
      const name = groundAt(layout, x, y);
      const base = name.replace(/_\d+$/, "");
      if (!ids.has(base)) ids.set(base, ids.size);
      ground[y * cols + x] = ids.get(base)!;
      sprite[y * cols + x] = bitmap(name).px;
    }
  }
  const weight = new Float32Array(ids.size + 1);
  const from = new Int32Array(ids.size + 1);
  for (let ty = 0; ty < rows; ty++) {
    for (let tx = 0; tx < cols; tx++) {
      const own = ty * cols + tx;
      if (ground[own] < 0) continue;
      for (let j = 0; j < t; j++) {
        for (let i = 0; i < t; i++) {
          const px = tx * t + i;
          const py = ty * t + j;
          const fx = (px + 0.5) / t - 0.5;
          const fy = (py + 0.5) / t - 0.5;
          const x0 = Math.floor(fx);
          const y0 = Math.floor(fy);
          const u = fx - x0;
          const v = fy - y0;
          weight.fill(0);
          const seen: number[] = [];
          const add = (x: number, y: number, w: number) => {
            if (x < 0 || y < 0 || x >= cols || y >= rows) return;
            const k = y * cols + x;
            const g = ground[k];
            if (g < 0) return;
            if (weight[g] === 0) {
              seen.push(g);
              from[g] = k;
            }
            weight[g] += w;
          };
          add(x0, y0, (1 - u) * (1 - v));
          add(x0 + 1, y0, u * (1 - v));
          add(x0, y0 + 1, (1 - u) * v);
          add(x0 + 1, y0 + 1, u * v);
          let pick = own;
          if (seen.length > 1) {
            const [cx, cy] = portrait ? [py, px] : [px, py];
            let best = -Infinity;
            for (const g of seen) {
              // Plus a pixel dither, so two grounds blend over a few pixels instead of meeting on a line.
              const n = smoothNoise(cx, cy, 12, 70 + g * 7) * 0.62 + smoothNoise(cx, cy, 5, 71 + g * 7) * 0.26 + rnd(cx, cy, 79 + g) * 0.3;
              if (weight[g] + n > best) {
                best = weight[g] + n;
                pick = g === ground[own] ? own : from[g];
              }
            }
          }
          out[py * width + px] = sprite[pick]![j * t + i];
        }
      }
    }
  }
  groundCache.set(layout.orientation, out);
  return out;
}

/** The terrain's ground colour at a native pixel (as paintTerrain draws it), or 0 where the SHIFT tile shows. */
export function groundPixel(layout: ElementalLayout, x: number, y: number): number {
  if (x < 0 || y < 0 || x >= layout.width || y >= layout.height) return 0;
  return groundLayer(layout)[y * layout.width + x];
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

/**
 * The pieces that soften the edge between two grounds: trees scattered out
 * from a forest's edge, hedgerows on farmland along rivers, lakes and the
 * coast, and rocks on the foothills below a range.
 */
function edgePiece(layout: ElementalLayout, x: number, y: number, terrain: string, roll: number, alt: number): string | null {
  const at = (dx: number, dy: number) => {
    const nx = x + dx;
    const ny = y + dy;
    return nx < 0 || ny < 0 || nx >= layout.cols || ny >= layout.rows ? null : terrainAt(layout, nx, ny);
  };
  const wet = (dx: number, dy: number) => layout.land[y + dy]?.[x + dx] === false;
  if (terrain === "farm" && (wet(-1, 0) || wet(1, 0) || wet(0, -1) || wet(0, 1)) && roll < 0.6) return alt < 0.5 ? "decor_oak" : "decor_pine";
  if (terrain !== "forest") {
    let forest = 0;
    let rock = 0;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const n = at(dx, dy);
        if (n === "forest" && Math.abs(dx) <= 1 && Math.abs(dy) <= 1) forest++;
        if (n === "mountain" || (n === "alpine" && terrain !== "alpine")) rock++;
      }
    }
    if (forest > 0 && roll < 0.07 + forest * 0.04) return alt < 0.65 ? "decor_pine" : "decor_oak";
    if (rock > 0 && terrain !== "alpine" && roll < 0.1) return "decor_rock";
  }
  return null;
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
      const piece = pieceFor(terrain, rnd(cx, cy, 2), rnd(cx, cy, 3)) ?? edgePiece(layout, x, y, terrain, rnd(cx, cy, 6), rnd(cx, cy, 3));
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
  const ground = groundLayer(layout);
  const w = Math.min(target.width, layout.width);
  const h = Math.min(target.height, layout.height);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = ground[y * layout.width + x];
      if (v !== 0) target.px[y * target.width + x] = v;
    }
  }
  for (const d of decorFor(layout, drawnSlots)) blit(target, d.sprite, d.x, d.y);
}
