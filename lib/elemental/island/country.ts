/**
 * The Elemental island as a made-up country: a ragged coast with bays,
 * peninsulas and a few islets, and real-geography terrain, one region per
 * element (founder decision, 2026-12-05):
 *
 * - Air (north-west): a mountain range with alpine meadows and a river to the
 *   north coast.
 * - Fire (north-east): a volcano with lava running to the sea, on dark ash.
 * - Water (south-west): two lakes and the main river's delta.
 * - Earth (south-east): forest and farmland, with a river to the south coast.
 * - Aether (centre): the highland that holds the plaza and its campfire.
 *
 * Built on SHIFT's 100 x 56 tile grid (landscape), so the portrait transpose,
 * the land box and the card keep working. Pure and deterministic: a fixed
 * seed, integer hashing, no Math.random and no clock. Computed once.
 *
 * Plots: every slot number keeps the element slot-pool.json gives it (the
 * database stores the number, never a place), and gets a spot inside that
 * element's region: a staggered lattice point (SHIFT's spacing) whose 4 x 4
 * tree footprint is all buildable land in the region. Each element's numbers,
 * lowest first, take its region's spots nearest the region's heart first.
 *
 * Pure TypeScript with no imports outside lib/elemental, so the bot and the
 * web share it.
 */
import { ELEMENTAL_SLOTS, SECTOR_ORDER, SLOT_POOL, type SectorElement } from "./sectors";

export const COUNTRY_COLS = 100;
export const COUNTRY_ROWS = 56;
/** The plaza centre's tile corner (SHIFT's 200-slot island centre). */
export const COUNTRY_PCX = 50;
export const COUNTRY_PCY = 28;
/** The plaza: 10 x 5 tiles, two rows above the centre row (SHIFT's plaza). */
export const COUNTRY_PLAZA = { x: COUNTRY_PCX - 5, y: COUNTRY_PCY - 2, w: 10, h: 5 } as const;

/** What a tile is. */
export const TERRAIN = {
  sea: 0,
  lake: 1,
  river: 2,
  highland: 3,
  marsh: 4,
  forest: 5,
  farm: 6,
  alpine: 7,
  mountain: 8,
  ash: 9,
  lava: 10,
  volcano: 11,
  plaza: 12,
} as const;
export type TerrainKind = (typeof TERRAIN)[keyof typeof TERRAIN];

/** Tiles a plot's footprint may cover. */
const BUILDABLE = new Set<number>([TERRAIN.highland, TERRAIN.marsh, TERRAIN.forest, TERRAIN.farm, TERRAIN.alpine, TERRAIN.ash]);
/** Sea, lakes and rivers: drawn as water. */
const WET = new Set<number>([TERRAIN.sea, TERRAIN.lake, TERRAIN.river]);

export function isBuildable(kind: number): boolean {
  return BUILDABLE.has(kind);
}
export function isWet(kind: number): boolean {
  return WET.has(kind);
}

/** Each region's ground where nothing else stands. Earth mixes forest and farmland. */
const GROUND: Readonly<Record<SectorElement, number>> = {
  water: TERRAIN.marsh,
  earth: TERRAIN.forest,
  air: TERRAIN.alpine,
  fire: TERRAIN.ash,
  aether: TERRAIN.highland,
};

/** A plot spot: the tree's left column and base row, in tiles from the plaza centre (SHIFT's Spot). */
export interface CountrySpot {
  x: number;
  y: number;
}

export interface Country {
  cols: number;
  rows: number;
  /** TERRAIN per tile, row-major. */
  kind: Uint8Array;
  /** Region per tile (index into SECTOR_ORDER), row-major; defined on the sea too (the nearest region). */
  region: Uint8Array;
  /** spots[slot - 1]: each slot's spot. */
  spots: readonly CountrySpot[];
  stats: CountryStats;
}

export interface CountryStats {
  landTiles: number;
  buildableTiles: number;
  islets: number;
  /** Valid lattice spots per region before taking 40. */
  capacity: Record<SectorElement, number>;
}

// ---- Noise ----

const SEED = 0x5eed_e1e;

function hash(x: number, y: number, s: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s ^ SEED) | 0, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, s: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(xi, yi, s);
  const b = hash(xi + 1, yi, s);
  const c = hash(xi, yi + 1, s);
  const d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal value noise in [0, 1). */
function fbm(x: number, y: number, s: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise(x * f, y * f, s + i * 101);
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

// ---- Shape ----

/** Hand-placed bumps on the heightmap: negative carves a bay, positive pushes out a peninsula. */
const BUMPS: readonly { x: number; y: number; r: number; a: number }[] = [
  { x: 52, y: 2, r: 6, a: -0.45 }, // north bay between Air and Fire
  { x: 7, y: 28, r: 6, a: -0.4 }, // west gulf
  { x: 64, y: 55, r: 6, a: -0.45 }, // south bay
  { x: 94, y: 38, r: 5, a: -0.35 }, // east inlet
  { x: 90, y: 7, r: 6, a: 0.3 }, // fire's cape
  { x: 12, y: 50, r: 5, a: 0.2 }, // the delta's headland
  { x: 82, y: 53, r: 6, a: 0.28 }, // earth's southern peninsula
  { x: 12, y: 6, r: 5, a: 0.2 }, // air's northern cape
  // Small coves along the long coasts, so no stretch runs straight.
  { x: 28, y: 1, r: 3, a: -0.5 },
  { x: 70, y: 1, r: 3, a: -0.45 },
  { x: 86, y: 2, r: 2.5, a: -0.45 },
  { x: 24, y: 55, r: 3, a: -0.5 },
  { x: 46, y: 55, r: 3.5, a: -0.5 },
  { x: 80, y: 55, r: 2.5, a: -0.45 },
  { x: 6, y: 16, r: 3, a: -0.45 },
  { x: 94, y: 22, r: 3, a: -0.45 },
  { x: 94, y: 48, r: 3, a: -0.4 },
];

function heightAt(x: number, y: number): number {
  const nx = (x + 0.5 - COUNTRY_PCX) / 45;
  const ny = (y + 0.5 - COUNTRY_PCY) / 31;
  // Domain warp: bends the coast into bays and capes.
  const wx = nx + (fbm(x / 16, y / 16, 11) - 0.5) * 0.42;
  const wy = ny + (fbm(x / 16 + 40, y / 16 + 40, 23) - 0.5) * 0.42;
  // Between a circle and a squircle, so the land fills the wide frame.
  const r2 = wx * wx + wy * wy;
  const r4 = Math.sqrt(wx ** 4 + wy ** 4);
  let h = 1 - (Math.sqrt(r2) * 0.5 + Math.sqrt(r4) * 0.5) + (fbm(x / 6, y / 6, 37) - 0.5) * 0.34;
  for (const b of BUMPS) {
    const dx = (x - b.x) / b.r;
    const dy = (y - b.y) / b.r;
    h += b.a * Math.exp(-(dx * dx + dy * dy));
  }
  // Fall away toward the side borders, so the coast bends before the hard edge instead of being cut by it.
  const side = Math.max(0, Math.abs(x + 0.5 - COUNTRY_PCX) - (COUNTRY_PCX - LAND_X0 - 8)) / 8;
  const end = Math.max(0, Math.abs(y + 0.5 - COUNTRY_PCY) - (COUNTRY_PCY - 6)) / 5;
  return h - side * side * 0.9 - end * end * 0.25;
}

const SEA_LEVEL = -0.16;
/** Land stays in columns LAND_X0..LAND_X1 - 1: 88 columns, the portrait card's limit (SHIFT's island was as wide). */
const LAND_X0 = 6;
const LAND_X1 = 94;

/** Islets offshore: drawn only where open sea surrounds them. */
const ISLETS: readonly { x: number; y: number; rx: number; ry: number }[] = [
  { x: 52, y: 3, rx: 2.2, ry: 1.4 },
  { x: 70, y: 54, rx: 2, ry: 1 },
  { x: 40, y: 54, rx: 2.4, ry: 1.2 },
  { x: 20, y: 2, rx: 2, ry: 1 },
];

/** Land tiles after the threshold, keeping the mainland and its biggest islets; small holes are filled. */
function landMask(): { land: Uint8Array; islets: number } {
  const W = COUNTRY_COLS;
  const H = COUNTRY_ROWS;
  const raw = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      // A sea border (wide at the sides, so the portrait card's land box stays under 88 tiles tall), and open sea in the bottom-left corner where the GIF's boat rests.
      if (x < LAND_X0 || y < 1 || x >= LAND_X1 || y >= H - 1 || (x < 10 && y >= 48)) continue;
      if (heightAt(x, y) > SEA_LEVEL) raw[y * W + x] = 1;
    }
  }
  const comps = components(raw, 1);
  comps.sort((a, b) => b.length - a.length || a[0] - b[0]);
  const land = new Uint8Array(W * H);
  let islets = 0;
  comps.forEach((c, i) => {
    const keep = i === 0 || (islets < 4 && c.length >= 5 && c.length <= 60);
    if (!keep) return;
    if (i > 0) islets++;
    for (const k of c) land[k] = 1;
  });
  // A few islets offshore, kept only where open sea surrounds them.
  for (const it of ISLETS) {
    const cells: number[] = [];
    for (let y = it.y - 3; y <= it.y + 3; y++) {
      for (let x = it.x - 3; x <= it.x + 3; x++) {
        if (((x + 0.5 - it.x) / it.rx) ** 2 + ((y + 0.5 - it.y) / it.ry) ** 2 < 1 + (fbm(x / 2, y / 2, 161) - 0.5) * 0.6) cells.push(y * W + x);
      }
    }
    const clear = cells.every((k) => {
      const x = k % W;
      const y = (k - x) / W;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (land[(y + dy) * W + x + dx]) return false;
      return x >= LAND_X0 && y > 0 && x < LAND_X1 && y < H - 1;
    });
    if (!clear || !cells.length) continue;
    for (const k of cells) land[k] = 1;
    islets++;
  }
  // Water pockets not joined to the open sea become land (lakes are placed on purpose).
  for (const c of components(land, 0)) {
    if (!c.some((k) => k % W === 0 || k < W)) for (const k of c) land[k] = 1;
  }
  return { land, islets };
}

/** 4-connected components of cells equal to value, each listed in scan order. */
function components(grid: Uint8Array, value: number): number[][] {
  const W = COUNTRY_COLS;
  const H = COUNTRY_ROWS;
  const seen = new Uint8Array(grid.length);
  const out: number[][] = [];
  for (let start = 0; start < grid.length; start++) {
    if (seen[start] || grid[start] !== value) continue;
    const comp: number[] = [];
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const k = stack.pop()!;
      comp.push(k);
      const x = k % W;
      const y = (k - x) / W;
      const next = [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, y > 0 ? k - W : -1, y < H - 1 ? k + W : -1];
      for (const n of next) {
        if (n >= 0 && !seen[n] && grid[n] === value) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    comp.sort((a, b) => a - b);
    out.push(comp);
  }
  return out;
}

// ---- Regions ----

/** Each region's seed (its heart, where its lowest plot numbers go). Aether's is the plaza centre. */
export const REGION_HEARTS: Readonly<Record<SectorElement, { x: number; y: number }>> = {
  water: { x: 24, y: 42 },
  earth: { x: 74, y: 42 },
  air: { x: 26, y: 15 },
  fire: { x: 75, y: 15 },
  aether: { x: COUNTRY_PCX, y: COUNTRY_PCY },
};

/** Starting weights: a bigger weight pulls a region's border outward. Aether starts small (the central highland). */
const START_WEIGHT: Readonly<Record<SectorElement, number>> = { water: 0, earth: 0, air: 0, fire: 0, aether: -8 };

function regionMap(weights: Readonly<Record<SectorElement, number>>): Uint8Array {
  const W = COUNTRY_COLS;
  const H = COUNTRY_ROWS;
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      // Warped coordinates give organic borders.
      const px = x + 0.5 + (fbm(x / 9, y / 9, 71) - 0.5) * 9;
      const py = y + 0.5 + (fbm(x / 9 + 17, y / 9 + 17, 83) - 0.5) * 9;
      let best = 0;
      let bestScore = Infinity;
      SECTOR_ORDER.forEach((e, k) => {
        const h = REGION_HEARTS[e];
        // Rows count a little more: the map is wide, so regions stay compact.
        const score = Math.sqrt((px - h.x) ** 2 + ((py - h.y) * 1.25) ** 2) - weights[e];
        if (score < bestScore) {
          bestScore = score;
          best = k;
        }
      });
      out[y * W + x] = best;
    }
  }
  return out;
}

// ---- Features ----

type Pt = readonly [number, number];

/** Rivers from their springs to the sea. Each runs one tile wide, two near the mouth. */
const RIVERS: readonly (readonly Pt[])[] = [
  // The main river: from the highland's edge, through Water's big lake, to the delta.
  [
    [41, 19],
    [37, 25],
    [31, 31],
    [24, 36],
    [19, 40],
    [14, 45],
    [8, 51],
  ],
  // Air's mountain river to the north coast.
  [
    [30, 12],
    [33, 7],
    [34, 0],
  ],
  // Earth's river: from the highland to the south bay.
  [
    [58, 33],
    [61, 40],
    [60, 46],
    [64, 56],
  ],
];
/** The delta's side branches (also one tile wide). */
const DELTA: readonly (readonly Pt[])[] = [
  [
    [14, 45],
    [10, 45],
    [3, 46],
  ],
  [
    [14, 45],
    [15, 50],
    [15, 56],
  ],
];

const LAKES: readonly { x: number; y: number; rx: number; ry: number }[] = [
  { x: 23, y: 40, rx: 3.4, ry: 2.3 },
  { x: 30, y: 48, rx: 2.6, ry: 1.7 },
];

/** Air's mountain range: a ridge line; tiles near it are mountain. */
const RIDGE: readonly Pt[] = [
  [12, 15],
  [17, 10],
  [24, 8],
  [31, 8],
];
const VOLCANO = { x: 80, y: 11, r: 2.6 };
/** Lava from the volcano to the sea. */
const LAVA: readonly (readonly Pt[])[] = [
  [
    [81, 13],
    [86, 15],
    [91, 18],
    [99, 20],
  ],
  [
    [78, 9],
    [76, 5],
    [75, 0],
  ],
];

function distToPolyline(x: number, y: number, line: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, ay] = line[i];
    const [bx, by] = line[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.sqrt((x - ax - t * dx) ** 2 + (y - ay - t * dy) ** 2));
  }
  return best;
}

/** Tiles along a polyline, 4-connected, wiggled by noise; stops when it reaches open sea. */
function trace(line: readonly Pt[], seed: number, sea: Uint8Array, out: (k: number, nearMouth: boolean) => void): void {
  const W = COUNTRY_COLS;
  const H = COUNTRY_ROWS;
  let last: [number, number] | null = null;
  let total = 0;
  for (let i = 0; i + 1 < line.length; i++) total += Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
  let walked = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const [ax, ay] = line[i];
    const [bx, by] = line[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.ceil(len * 3);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const along = walked + t * len;
      // Sideways wiggle, zero at the springs and mouths of each leg.
      const wig = (fbm(along / 6, seed, seed + 5) - 0.5) * 3.2 * Math.sin(Math.PI * t);
      const nx = -(by - ay) / len;
      const ny = (bx - ax) / len;
      const x = Math.round(ax + (bx - ax) * t + nx * wig);
      const y = Math.round(ay + (by - ay) * t + ny * wig);
      if (x < 0 || y < 0 || x >= W || y >= H) return;
      const cells: [number, number][] = [];
      if (last && last[0] !== x && last[1] !== y) cells.push([x, last[1]]);
      cells.push([x, y]);
      for (const [cx, cy] of cells) {
        const k = cy * W + cx;
        if (sea[k]) return;
        out(k, along > total - 6);
      }
      last = [x, y];
    }
    walked += len;
  }
}

// ---- Lattice ----

/** SHIFT's lattice: 4 tiles apart, rows 3 apart, every other row shifted 2; the plaza ring stays clear. */
function latticeSpots(): CountrySpot[] {
  const list: CountrySpot[] = [];
  for (let j = -9; j <= 9; j++) {
    const y = j * 3;
    for (let i = -13; i <= 13; i++) {
      const x = i * 4 + (Math.abs(j) % 2) * 2;
      if (x >= -6 && x <= 4 && y >= -3 && y <= 4) continue;
      list.push({ x, y });
    }
  }
  return list;
}

/** The 16 tiles a spot's tree needs (SHIFT's footprint: columns x-1..x+2, rows y-2..y+1), as indexes; null when off the grid. */
export function footprint(spot: CountrySpot): number[] | null {
  const out: number[] = [];
  for (let dy = -2; dy <= 1; dy++) {
    for (let dx = -1; dx <= 2; dx++) {
      const x = COUNTRY_PCX + spot.x + dx;
      const y = COUNTRY_PCY + spot.y + dy;
      if (x < 0 || y < 0 || x >= COUNTRY_COLS || y >= COUNTRY_ROWS) return null;
      out.push(y * COUNTRY_COLS + x);
    }
  }
  return out;
}

const PER_REGION = ELEMENTAL_SLOTS / SECTOR_ORDER.length;

/** Valid spots per region: every footprint tile buildable and at least 12 of 16 in the region; nearest the heart first. */
function validSpots(kind: Uint8Array, region: Uint8Array): Record<SectorElement, CountrySpot[]> {
  const out = Object.fromEntries(SECTOR_ORDER.map((e) => [e, [] as CountrySpot[]])) as Record<SectorElement, CountrySpot[]>;
  for (const spot of latticeSpots()) {
    const tiles = footprint(spot);
    if (!tiles || tiles.some((k) => !BUILDABLE.has(kind[k]))) continue;
    const votes = new Array<number>(SECTOR_ORDER.length).fill(0);
    for (const k of tiles) votes[region[k]]++;
    const top = votes.indexOf(Math.max(...votes));
    if (votes[top] >= 12) out[SECTOR_ORDER[top]].push(spot);
  }
  for (const e of SECTOR_ORDER) {
    const h = REGION_HEARTS[e];
    const d = (s: CountrySpot) => (COUNTRY_PCX + s.x + 1 - h.x) ** 2 + (COUNTRY_PCY + s.y - h.y) ** 2;
    out[e].sort((a, b) => d(a) - d(b) || a.y - b.y || a.x - b.x);
  }
  return out;
}

// ---- Build ----

function buildTerrain(regions: Uint8Array, land: Uint8Array): Uint8Array {
  const W = COUNTRY_COLS;
  const H = COUNTRY_ROWS;
  const kind = new Uint8Array(W * H);
  const sea = new Uint8Array(W * H);
  for (let k = 0; k < kind.length; k++) {
    if (!land[k]) {
      sea[k] = 1;
      continue;
    }
    const x = k % W;
    const y = (k - x) / W;
    const e = SECTOR_ORDER[regions[k]];
    let t = GROUND[e];
    // Earth's farmland: fields 6 x 4 tiles, about half of them tilled.
    if (e === "earth" && hash(Math.floor((x + 3) / 6), Math.floor(y / 4), 991) < 0.5) t = TERRAIN.farm;
    kind[k] = t;
  }
  const at = (x: number, y: number) => y * W + x;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = at(x, y);
      if (!land[k]) continue;
      if (distToPolyline(x, y, RIDGE) < 0.9 + fbm(x / 4, y / 4, 131) * 2.2) kind[k] = TERRAIN.mountain;
      const dv = Math.hypot(x + 0.5 - VOLCANO.x, y + 0.5 - VOLCANO.y);
      if (dv < VOLCANO.r + (fbm(x / 3, y / 3, 141) - 0.5)) kind[k] = TERRAIN.volcano;
      for (const l of LAKES) {
        const n = (fbm(x / 3, y / 3, 151) - 0.5) * 0.5;
        if (((x + 0.5 - l.x) / l.rx) ** 2 + ((y + 0.5 - l.y) / l.ry) ** 2 < 1 + n) kind[k] = TERRAIN.lake;
      }
    }
  }
  LAVA.forEach((line, i) =>
    trace(line, 300 + i, sea, (k) => {
      if (kind[k] !== TERRAIN.volcano) kind[k] = TERRAIN.lava;
    })
  );
  [...RIVERS, ...DELTA].forEach((line, i) =>
    trace(line, 200 + i, sea, (k, mouth) => {
      if (kind[k] !== TERRAIN.lake) kind[k] = TERRAIN.river;
      // Two tiles wide near the mouth.
      if (mouth && k + 1 < kind.length && land[k + 1] && kind[k + 1] !== TERRAIN.lake) kind[k + 1] = TERRAIN.river;
    })
  );
  // The plaza last: always open ground.
  const p = COUNTRY_PLAZA;
  for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) kind[at(x, y)] = TERRAIN.plaza;
  return kind;
}

/** Each element's spots, nearest its heart first, given the slot numbers each element owns (slot-pool.json's sectors). */
function assign(valid: Record<SectorElement, CountrySpot[]>, sectors: Readonly<Record<SectorElement, readonly number[]>>, strict: boolean): CountrySpot[] {
  const spots = new Array<CountrySpot>(ELEMENTAL_SLOTS);
  for (const e of SECTOR_ORDER) {
    const own = [...sectors[e]].sort((a, b) => a - b);
    if (valid[e].length < own.length && !strict) {
      own.forEach((slot, k) => (spots[slot - 1] = valid[e][k] ?? valid[e][0]));
      continue;
    }
    if (valid[e].length < own.length) throw new Error(`country map: ${e} has room for ${valid[e].length} plots, needs ${own.length}`);
    own.forEach((slot, k) => (spots[slot - 1] = valid[e][k]));
  }
  return spots;
}

let cached: Country | null = null;

/**
 * Builds the country for these sector slot lists (default: slot-pool.json's).
 * Region weights are tuned, deterministically, until every region holds its
 * slots with a little room to spare.
 */
export function buildCountry(sectors: Readonly<Record<SectorElement, readonly number[]>> = SLOT_POOL.sectors, strict = true): Country {
  const { land, islets } = landMask();
  const weights = { ...START_WEIGHT };
  const want = PER_REGION + 1;
  const tryWeights = (w: Readonly<Record<SectorElement, number>>) => {
    const regions = regionMap(w);
    const kind = buildTerrain(regions, land);
    return { regions, kind, valid: validSpots(kind, regions) };
  };
  const minRoom = (v: Record<SectorElement, CountrySpot[]>) => Math.min(...SECTOR_ORDER.map((e) => v[e].length));
  let best = tryWeights(weights);
  let step = 0.8;
  for (let round = 0; round < 120 && minRoom(best.valid) < want; round++) {
    // Push the short regions' borders out and pull the roomiest in; keep a move only when it helps the tightest region.
    const next = { ...weights };
    for (const e of SECTOR_ORDER) {
      const n = best.valid[e].length;
      if (n < want) next[e] += step;
      else if (n > want + 6) next[e] -= step / 2;
    }
    const tried = tryWeights(next);
    if (minRoom(tried.valid) >= minRoom(best.valid)) {
      Object.assign(weights, next);
      best = tried;
    } else step *= 0.7;
    if (step < 0.05) step = 0.8;
  }
  const { regions, valid } = best;
  const kind = best.kind;
  const spots = assign(valid, sectors, strict);
  // A plot's whole footprint belongs to its element's region, so masks and borders follow the plots.
  const region = Uint8Array.from(regions);
  for (const e of SECTOR_ORDER) {
    for (const slot of sectors[e]) for (const k of footprint(spots[slot - 1])!) region[k] = SECTOR_ORDER.indexOf(e);
  }
  // Ground follows the final region (a footprint tile that crossed a border takes its plot's ground).
  for (let k = 0; k < kind.length; k++) {
    if (!BUILDABLE.has(kind[k])) continue;
    const e = SECTOR_ORDER[region[k]];
    if (GROUND[e] !== kind[k] && !(e === "earth" && (kind[k] === TERRAIN.farm || kind[k] === TERRAIN.forest))) kind[k] = GROUND[e];
  }
  let landTiles = 0;
  let buildableTiles = 0;
  for (let k = 0; k < kind.length; k++) {
    if (land[k] && kind[k] !== TERRAIN.lake && kind[k] !== TERRAIN.river) landTiles++;
    if (BUILDABLE.has(kind[k])) buildableTiles++;
  }
  const capacity = Object.fromEntries(SECTOR_ORDER.map((e) => [e, valid[e].length])) as Record<SectorElement, number>;
  return { cols: COUNTRY_COLS, rows: COUNTRY_ROWS, kind, region, spots, stats: { landTiles, buildableTiles, islets, capacity } };
}

/** The country for the committed slot pool, built once. */
export function country(): Country {
  cached ??= buildCountry();
  return cached;
}
