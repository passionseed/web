import { CANAL_HALF, GATE_Y, SEA_Y, TOWN_H, canalHalf, canalX } from "./layout";
import { dither, hash, noise, rect, type Ctx } from "./pen";

const GRASS = "#8fae69";
const GRASS_DARK = "#7b9c5c";
const GRASS_LIGHT = "#a6c17a";
const EARTH = "#c8b080";
const PATH = "#dccda9";
const PATH_EDGE = "#b7a47c";
const WALL = "#7a6850";
const WALL_DARK = "#574a3c";
export const WATER = "#4d9893";
const WATER_DEEP = "#3d8186";
const WATER_LIGHT = "#74b7aa";

/** Where a building's front path starts, and which way the canal is. */
export interface Door {
  x: number;
  y: number;
  left: boolean;
}

/** Everything that never changes: land, canal, paths and trees. */
export function drawGround(ctx: Ctx, width: number, solid: (x: number, y: number) => boolean, doors: readonly Door[]): void {
  for (let y = 0; y < TOWN_H; y += 1) {
    const middle = canalX(width, y);
    const half = canalHalf(y);
    for (let x = 0; x < width; x += 1) {
      const away = Math.abs(x - middle);
      let fill: string;
      if (y > SEA_Y + 14 + 5 * Math.sin(x / 23) || away < half) {
        const deep = noise(x, y, 18, 4) * 0.7 + (1 - Math.min(1, away / Math.max(1, half))) * 0.45;
        fill = dither(x, y, deep - 0.25) ? WATER_DEEP : away > half - 4 && dither(x, y, 0.45) ? WATER_LIGHT : WATER;
      } else if (y > SEA_Y - 2 + 5 * Math.sin(x / 23)) {
        fill = dither(x, y, 0.35) ? PATH : "#e9ddbd";
      } else if (away < half + 2) {
        fill = x < middle ? WALL_DARK : WALL;
      } else if (away < half + 7) {
        fill = away < half + 3 ? PATH_EDGE : hash(x, y, 7) > 0.94 ? PATH_EDGE : PATH;
      } else {
        const patch = noise(x, y, 26, 1);
        const fine = noise(x, y, 7, 2);
        fill = GRASS;
        if (dither(x, y, (patch - 0.52) * 2.4)) fill = GRASS_DARK;
        else if (dither(x, y, (0.42 - patch) * 2.2)) fill = GRASS_LIGHT;
        if (dither(x, y, (fine - 0.72) * 3)) fill = EARTH;
        const paddy = paddyAt(x, y, width, solid);
        if (paddy) fill = paddy;
      }
      ctx.fillStyle = fill;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  for (const door of doors) frontYard(ctx, width, door);
  lotus(ctx, width);
  // Tufts and small flowers
  for (let i = 0; i < width * 2; i += 1) {
    const x = Math.floor(hash(i, 1, 11) * width);
    const y = Math.floor(hash(i, 2, 11) * (SEA_Y - 10));
    if (Math.abs(x - canalX(width, y)) < CANAL_HALF + 10 || solid(x, y) || paddyAt(x, y, width, solid)) continue;
    if (i % 9 === 0) rect(ctx, x, y, 1, 1, i % 2 ? "#f4e9c8" : "#e5a59a");
    else rect(ctx, x, y - 1, 1, 2, i % 3 ? GRASS_DARK : GRASS_LIGHT);
  }
  drawTrees(ctx, width, solid);
}

function drawTrees(ctx: Ctx, width: number, solid: (x: number, y: number) => boolean): void {
  const spots: { x: number; y: number; kind: number }[] = [];
  for (let gy = 10; gy < SEA_Y - 8; gy += 13) {
    for (let gx = -4; gx < width + 8; gx += 14) {
      const x = gx + Math.floor(hash(gx, gy, 21) * 11);
      const y = gy + Math.floor(hash(gx, gy, 22) * 10);
      if (Math.abs(x - canalX(width, y)) < CANAL_HALF + 14) continue;
      if (Math.abs(y - GATE_Y) < 14 && Math.abs(x - canalX(width, y)) < CANAL_HALF + 24) continue;
      if (solid(x, y) || solid(x - 7, y) || solid(x + 7, y) || solid(x, y - 14)) continue;
      if (hash(gx, gy, 23) < 0.08 || paddyAt(x, y, width, solid) || paddyAt(x, y - 3, width, solid)) continue;
      spots.push({ x, y, kind: hash(gx, gy, 24) });
    }
  }
  for (const { x, y, kind } of spots.sort((a, b) => a.y - b.y)) (kind > 0.72 ? palm : kind > 0.16 ? tree : bush)(ctx, x, y);
}

/** Flooded rice fields on the wide sides of the town: they only show on bigger screens. */
function paddyAt(x: number, y: number, width: number, solid: (x: number, y: number) => boolean): string | null {
  const away = Math.abs(x - canalX(width, y)) - 104;
  if (away < 0 || y > SEA_Y - 24 || solid(x, y)) return null;
  const cellX = Math.floor(away / 46);
  const cellY = Math.floor((y + (cellX % 2) * 17) / 38);
  if (hash(cellX + (x < width / 2 ? 9 : 0), cellY, 71) < 0.38) return null;
  const inX = away % 46;
  const inY = (y + (cellX % 2) * 17) % 38;
  if (inX < 3 || inY < 3) return dither(x, y, 0.4) ? "#a98f5f" : "#b9a06e";
  if (inY % 5 === 2 && (inX + inY) % 3 !== 0) return hash(cellX, cellY, 72) > 0.5 ? "#a9c763" : "#7fae5a";
  return dither(x, y, 0.3) ? "#8dbfae" : "#79ad9f";
}

/** A path from the front door to the canal, a small pier for the boat, and a lamp. */
function frontYard(ctx: Ctx, width: number, { x, y, left }: Door): void {
  const edge = canalX(width, y) + (left ? -CANAL_HALF - 6 : CANAL_HALF + 6);
  const from = left ? x + 6 : edge;
  const to = left ? edge : x + 50;
  for (let px = from; px < to; px += 1) {
    for (let row = 0; row < 9; row += 1) {
      const rough = row === 0 || row === 8 ? 0.45 : 0.95;
      if (dither(px, y + 5 + row, rough)) rect(ctx, px, y + 5 + row, 1, 1, hash(px, row, 73) > 0.9 ? PATH_EDGE : PATH);
    }
  }
  const pier = left ? canalX(width, y + 14) - CANAL_HALF - 2 : canalX(width, y + 14) + CANAL_HALF - 7;
  rect(ctx, pier, y + 15, 9, 4, "#a07a50");
  rect(ctx, pier, y + 16, 9, 1, "#7c5a36");
  rect(ctx, pier, y + 19, 1, 3, "#5a422c");
  rect(ctx, pier + 8, y + 19, 1, 3, "#5a422c");
  const lamp = left ? canalX(width, y - 10) - CANAL_HALF - 4 : canalX(width, y - 10) + CANAL_HALF + 4;
  rect(ctx, lamp, y - 22, 1, 13, "#3d3a3c");
  rect(ctx, lamp - 1, y - 25, 3, 3, "#f3e6cb");
  rect(ctx, lamp - 1, y - 26, 3, 1, "#3d3a3c");
}

/** Lotus pads close to the banks. */
function lotus(ctx: Ctx, width: number): void {
  for (let i = 0; i < 64; i += 1) {
    const group = Math.floor(i / 5);
    const y = Math.floor(hash(group, 1, 81) * (SEA_Y - 60)) + Math.floor(hash(i, 2, 81) * 16);
    const side = hash(group, 3, 81) > 0.5 ? 1 : -1;
    if (Math.abs(y - GATE_Y) < 34) continue;
    const x = canalX(width, y) + side * (CANAL_HALF - 4 - Math.floor(hash(i, 4, 81) * 9));
    rect(ctx, x, y, 3, 2, "#5f9a5a");
    rect(ctx, x, y, 2, 1, "#86b872");
    if (i % 5 === 0) {
      rect(ctx, x + 1, y - 2, 2, 2, "#eaa3b4");
      rect(ctx, x + 1, y - 2, 1, 1, "#fbe3e4");
    }
  }
}

function blob(ctx: Ctx, cx: number, cy: number, r: number, dark: string, base: string, light: string): void {
  for (let y = -r; y <= r; y += 1) {
    for (let x = -r; x <= r; x += 1) {
      const wobble = r * (0.86 + 0.2 * hash(cx + x, cy + y, 31));
      if (x * x + y * y * 1.25 > wobble * wobble) continue;
      const lit = (x - y * 1.4) / (r * 2.2) + 0.42;
      rect(ctx, cx + x, cy + y, 1, 1, dither(cx + x, cy + y, lit * 1.5 - 0.7) ? light : dither(cx + x, cy + y, 0.95 - lit * 1.6) ? dark : base);
    }
  }
}
function tree(ctx: Ctx, x: number, y: number): void {
  rect(ctx, x - 7, y, 13, 2, "rgba(38,42,52,0.25)");
  rect(ctx, x - 1, y - 5, 2, 6, "#6d5138");
  const cool = hash(x, y, 41) > 0.5;
  blob(ctx, x, y - 11, 7, cool ? "#3f6f55" : "#547a3f", cool ? "#558a62" : "#6f964c", cool ? "#7dab78" : "#98b765");
}
function bush(ctx: Ctx, x: number, y: number): void {
  blob(ctx, x, y - 3, 4, "#4f7444", "#668c50", "#8dae68");
}
function palm(ctx: Ctx, x: number, y: number): void {
  rect(ctx, x - 5, y, 9, 1, "rgba(38,42,52,0.25)");
  for (let step = 0; step < 17; step += 1) rect(ctx, x + Math.round(Math.sin(step / 9) * 2), y - step, 2, 1, step % 4 ? "#93744f" : "#78593c");
  const top = y - 18;
  const cx = x + 2;
  for (const [dx, dy, fill] of [[-1, -0.35, "#4c7d4e"], [1, -0.35, "#6b9c57"], [-1, 0.25, "#3f6b46"], [1, 0.25, "#558a52"], [-0.4, -0.9, "#6b9c57"], [0.5, -0.9, "#86b068"]] as const) {
    for (let step = 0; step < 9; step += 1) {
      const px = Math.round(cx + dx * step);
      const py = Math.round(top + dy * step + (step * step) / 16);
      rect(ctx, px, py, 1, 2, fill);
      if (step > 1 && step < 8) rect(ctx, px, py + 2, 1, 1, "#3f6b46");
    }
  }
  rect(ctx, cx - 1, top + 1, 1, 2, "#a9743c");
  rect(ctx, cx + 1, top + 2, 1, 2, "#8c5c30");
}
