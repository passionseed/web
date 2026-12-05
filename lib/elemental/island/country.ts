/**
 * The Elemental island as a made-up country with real geography, and every
 * element living on its own kind of ground all over it (Big, 2026-12-05:
 * "not square like this... all elements in all. like rivers and water teams
 * are on there, mountain like that").
 *
 * The country: a ragged coast with bays, peninsulas and two islets, at least
 * three tiles of open sea on every side. Two mountain ranges and a ridge, two volcanoes with lava and
 * ash, rivers that spring in the mountains and wind to the sea (one ends in a
 * delta), lakes, forest on the slopes and along the rivers, farmland on the
 * river plains, and a central highland that holds the plaza and its campfire.
 *
 * Elements follow the ground, not regions: each land tile leans to the
 * element of what is near it (rivers, lakes and coast: Water; mountains and
 * cliffs: Air; volcanoes and lava: Fire; the central highland: Aether;
 * everything else, forest and farmland: Earth). So Water plots line every
 * river and lake, Air plots sit on every range's foothills, and so on.
 *
 * Plots: every slot number keeps the element slot-pool.json gives it (the
 * database stores the number, never a place). Each spot is a SHIFT lattice
 * point whose 4 x 4 tree footprint is all buildable land (each part of the
 * land between rivers and ranges packed with its own lattice phase); spots
 * go to the element whose ground they stand on, best fit first, 40 per
 * element, and the leftovers nobody suits go to Earth. Each element's slots,
 * in candidateSlots order, take its spots in turns across its groups
 * (roundRobin), so the first teams of every element already sit on every
 * place it lives on (both volcanoes, every range, every river). The
 * footprint then takes its element's ground; the edges between grounds are
 * noise-warped here and drawn as ragged contours in terrain.ts.
 *
 * Built on SHIFT's 100 x 56 tile grid (landscape), so the portrait transpose,
 * the land box and the card keep working. Pure and deterministic: a fixed
 * seed, integer hashing, no Math.random and no clock. Computed once. Pure
 * TypeScript with no imports outside lib/elemental, so the bot and the web
 * share it.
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

/** The buildable ground each element lives on. Earth mixes forest and farmland. */
export const ELEMENT_GROUND: Readonly<Record<SectorElement, readonly number[]>> = {
  water: [TERRAIN.marsh],
  earth: [TERRAIN.forest, TERRAIN.farm],
  air: [TERRAIN.alpine],
  fire: [TERRAIN.ash],
  aether: [TERRAIN.highland],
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
  /** The element each tile's ground leans to (index into SECTOR_ORDER), row-major; on the sea, the nearest land's. */
  region: Uint8Array;
  /** spots[slot - 1]: each slot's spot. */
  spots: readonly CountrySpot[];
  stats: CountryStats;
}

export interface CountryStats {
  landTiles: number;
  buildableTiles: number;
  islets: number;
  /** Lattice spots whose footprint leans most to each element, before taking 40. */
  capacity: Record<SectorElement, number>;
  /** Separate groups of each element's plots (plots within 9 tiles of each other join a group). */
  clusters: Record<SectorElement, number>;
}

const W = COUNTRY_COLS;
const H = COUNTRY_ROWS;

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

type Pt = readonly [number, number];
interface Ellipse {
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** Turn in radians. */
  a?: number;
}

/** The land, as a union of lobes: a main body, two side lobes and the peninsulas. */
const LOBES: readonly Ellipse[] = [
  { x: 50, y: 28, rx: 50, ry: 29 }, // the main body around the plaza
  { x: 23, y: 26, rx: 21, ry: 19 }, // the west lobe: mountains, the big lake
  { x: 76, y: 27, rx: 21, ry: 20 }, // the east lobe
  { x: 16, y: 12, rx: 11, ry: 7, a: -0.5 }, // the north-west cape
  { x: 84, y: 12, rx: 12, ry: 7, a: -0.6 }, // the volcano peninsula, north-east
  { x: 19, y: 44, rx: 14, ry: 8, a: 0.55 }, // the delta peninsula, south-west
  { x: 80, y: 44, rx: 9, ry: 9, a: -0.3 }, // the south-east peninsula
  { x: 40, y: 44, rx: 14, ry: 8.5 }, // the southern volcano's lobe
  { x: 61, y: 10, rx: 13, ry: 7 }, // the northern ridge
  { x: 33, y: 8, rx: 10, ry: 5.5 }, // the north-west coast
];
/** Bays cut into the land. */
const BAYS: readonly Ellipse[] = [
  { x: 47, y: 2, rx: 3.5, ry: 6 }, // the north bay
  { x: 59, y: 55, rx: 4.5, ry: 7 }, // the south bay
  { x: 99, y: 33, rx: 9, ry: 3 }, // the east bay
  { x: 29, y: 55, rx: 4, ry: 4.5 }, // a cove between the delta and the southern volcano
];

/** Land stays in columns LAND_X0..LAND_X1 - 1 (the portrait card's limit) and rows LAND_Y0..LAND_Y1 - 1, so at least 3 tiles of open sea show on every side. */
const LAND_X0 = 6;
const LAND_X1 = 94;
const LAND_Y0 = 3;
const LAND_Y1 = 53;

function ellipseDistance(e: Ellipse, x: number, y: number): number {
  const dx = x - e.x;
  const dy = y - e.y;
  const c = Math.cos(e.a ?? 0);
  const s = Math.sin(e.a ?? 0);
  const u = (dx * c + dy * s) / e.rx;
  const v = (-dx * s + dy * c) / e.ry;
  return Math.sqrt(u * u + v * v);
}

/** Above 0 is land. */
function landField(x: number, y: number): number {
  const px = x + 0.5;
  const py = y + 0.5;
  // Domain warp: bends the coast into coves and capes.
  const wx = px + (fbm(px / 8, py / 8, 11) - 0.5) * 8;
  const wy = py + (fbm(px / 8 + 40, py / 8 + 40, 23) - 0.5) * 5;
  let body = -Infinity;
  for (const e of LOBES) body = Math.max(body, 1 - ellipseDistance(e, wx, wy));
  let bay = -Infinity;
  for (const b of BAYS) bay = Math.max(bay, 1 - ellipseDistance(b, wx, wy));
  // Fall away toward the frame, so the coast bends before the hard edge instead of running along it.
  const side = Math.max(0, Math.abs(px - COUNTRY_PCX) - 44.5) / 3;
  const end = Math.max(0, Math.abs(py - COUNTRY_PCY) - 24.5) / 1.5;
  return body + (fbm(px / 4, py / 4, 37) - 0.5) * 0.3 - Math.max(0, bay + 0.1) * 1.4 - side * side * 0.6 - end * end * 0.35;
}

/** Islets offshore: drawn only where open sea surrounds them. */
const ISLETS: readonly Ellipse[] = [
  { x: 8.5, y: 5, rx: 1.7, ry: 1.2 },
  { x: 91, y: 50.5, rx: 1.8, ry: 1.1 },
];
/** Islets drawn: between 2 and 4. */
const MAX_ISLETS = 4;

/** Land tiles: the mainland and its islets; small water pockets are filled. */
function landMask(): { land: Uint8Array; islets: number } {
  const raw = new Uint8Array(W * H);
  for (let y = LAND_Y0; y < LAND_Y1; y++) {
    for (let x = LAND_X0; x < LAND_X1; x++) {
      // Open sea in the bottom-left corner, where the GIF's boat rests.
      if (x < 10 && y >= 48) continue;
      // The outermost row and column are land only in ragged stretches, so the coast never runs along the margin.
      const rim = y === LAND_Y0 || y === LAND_Y1 - 1 || x === LAND_X0 || x === LAND_X1 - 1;
      if (rim && fbm(x / 3, y / 3, 171) < 0.45) continue;
      if (landField(x, y) > 0) raw[y * W + x] = 1;
    }
  }
  const comps = components(raw, 1);
  comps.sort((a, b) => b.length - a.length || a[0] - b[0]);
  const land = new Uint8Array(W * H);
  let islets = 0;
  comps.forEach((c, i) => {
    if (i > 0 && (c.length < 5 || c.length > 40 || islets >= 1)) return;
    if (i > 0) islets++;
    for (const k of c) land[k] = 1;
  });
  // Islets off the corners of the land: each one cut free by a channel of open sea two tiles wide.
  for (const it of ISLETS) {
    if (islets >= MAX_ISLETS) break;
    const cells: number[] = [];
    const ring: number[] = [];
    for (let y = Math.floor(it.y - 5); y <= it.y + 5; y++) {
      for (let x = Math.floor(it.x - 5); x <= it.x + 5; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H) continue;
        const d = ellipseDistance(it, x + 0.5, y + 0.5);
        const r = Math.sqrt(it.rx * it.ry);
        if (d * d < 1 + (fbm(x / 2, y / 2, 161) - 0.5) * 0.6) cells.push(y * W + x);
        else if ((d - 1) * r < 2.5) ring.push(y * W + x);
      }
    }
    const inside = cells.every((k) => {
      const x = k % W;
      const y = (k - x) / W;
      return x >= LAND_X0 && y >= LAND_Y0 && x < LAND_X1 && y < LAND_Y1;
    });
    if (!inside || !cells.length) continue;
    for (const k of ring) land[k] = 0;
    for (const k of cells) land[k] = 1;
    islets++;
  }
  // A clean coast: no lone land tile poking into the sea, no one-tile notch of sea in the land.
  for (let pass = 0; pass < 3; pass++) {
    for (let y = LAND_Y0; y < LAND_Y1; y++) {
      for (let x = LAND_X0; x < LAND_X1; x++) {
        const k = y * W + x;
        const n = land[k - 1] + land[k + 1] + land[k - W] + land[k + W];
        if (land[k] && n <= 1) land[k] = 0;
        else if (!land[k] && n >= 3) land[k] = 1;
      }
    }
  }
  // Water pockets not joined to the open sea become land (lakes are placed on purpose).

  for (const c of components(land, 0)) {
    if (!c.some((k) => k % W === 0 || k < W)) for (const k of c) land[k] = 1;
  }
  return { land, islets };
}

/** 4-connected components of cells equal to value, each listed in scan order. */
function components(grid: Uint8Array, value: number): number[][] {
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

// ---- Features ----

/** Mountain ridge lines: tiles near them are mountain (cliffs where they meet the sea). Every river springs on one. */
const RIDGES: readonly (readonly Pt[])[] = [
  // The north-west range.
  [
    [11, 17],
    [15, 12],
    [21, 9],
    [28, 8],
    [34, 9],
    [39, 12],
  ],
  // The northern ridge.
  [
    [54, 9],
    [59, 6],
    [66, 7],
    [70, 9],
  ],
  // The eastern range, ending in cliffs over the sea.
  [
    [64, 41],
    [70, 38],
    [77, 37],
    [83, 38],
    [88, 41],
  ],
];

const VOLCANOES: readonly { x: number; y: number; r: number }[] = [
  { x: 84, y: 11, r: 2.4 },
  { x: 39, y: 45, r: 2.2 },
];
/** Old lava runs, long cooled: no lava on them any more, but the ash ground around each volcano reaches along them. */
const ASH_RUNS: readonly (readonly Pt[])[] = [
  [
    [84, 11],
    [80, 6],
    [76, 4],
  ],
  [
    [84, 13],
    [87, 18],
    [88, 24],
  ],
  [
    [40, 46],
    [46, 48],
    [51, 49],
  ],
  [
    [39, 45],
    [33, 48],
    [28, 51],
  ],
  [
    [39, 44],
    [36, 38],
    [33, 34],
  ],
];
/** Lava from each crater to the sea. */
const LAVA: readonly (readonly Pt[])[] = [
  [
    [85, 13],
    [89, 17],
    [96, 20],
  ],
  [
    [40, 47],
    [42, 51],
    [44, 56],
  ],
];

/** Rivers from their springs in the mountains to the sea, as rough courses; they meander between the points, and three run through a lake. */
const RIVERS: readonly { line: readonly Pt[]; amp: number; delta?: boolean }[] = [
  // The great river: from the north-west range, through the big lake, across the west to the delta.
  {
    line: [
      [22, 10],
      [25, 13],
      [28, 17],
      [31, 21],
      [30, 25],
      [26, 28],
      [24, 33],
      [21, 37],
      [18, 41],
      [16, 45],
      [13, 49],
      [10, 53],
    ],
    amp: 1.9,
    delta: true,
  },
  // From the northern ridge, through the east lake, across the east to the east bay.
  {
    line: [
      [61, 7],
      [63, 11],
      [66, 14],
      [69, 18],
      [73, 20],
      [77, 23],
      [80, 27],
      [85, 29],
      [89, 31],
      [99, 33],
    ],
    amp: 1.8,
  },
  // From the eastern range, through the south lake, to the south bay.
  {
    line: [
      [71, 39],
      [67, 41],
      [63, 42],
      [59, 44],
      [57, 45],
      [55, 48],
      [57, 51],
      [59, 56],
    ],
    amp: 1.6,
  },
];

const LAKES: readonly Ellipse[] = [
  { x: 31, y: 21, rx: 3.6, ry: 2.4 },
  { x: 69, y: 18, rx: 3, ry: 2 },
  { x: 57, y: 45, rx: 2.4, ry: 1.6 },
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

/** A smooth curve through the points (Catmull-Rom), about 4 samples per tile. */
function smooth(line: readonly Pt[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const p0 = line[Math.max(0, i - 1)];
    const p1 = line[i];
    const p2 = line[i + 1];
    const p3 = line[Math.min(line.length - 1, i + 2)];
    const n = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 4);
    for (let s = 0; s < n; s++) {
      const t = s / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push([line[line.length - 1][0], line[line.length - 1][1]]);
  return out;
}

/** The curve bent into meanders: a sideways swing, quiet at the spring and the mouth. */
function meander(line: readonly Pt[], amp: number, seed: number): [number, number][] {
  const pts = smooth(line);
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const out: [number, number][] = [];
  let along = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) along += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const a = pts[Math.max(0, i - 2)];
    const b = pts[Math.min(pts.length - 1, i + 2)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len;
    const ny = (b[0] - a[0]) / len;
    const quiet = Math.min(1, along / 4, (total - along) / 3);
    const swing = (Math.sin(along / 1.9 + seed) * amp + (fbm(along / 4, seed, seed + 5) - 0.5) * 2.4) * Math.max(0, quiet);
    out.push([pts[i][0] + nx * swing, pts[i][1] + ny * swing]);
  }
  return out;
}

/**
 * Walks a curve tile by tile, 4-connected, calling out(k) on each tile; stops
 * at open sea. Returns the tiles walked, spring first.
 */
function walk(pts: readonly [number, number][], sea: Uint8Array, out: (k: number) => void): number[] {
  const cells: number[] = [];
  let cx = Math.floor(pts[0][0]);
  let cy = Math.floor(pts[0][1]);
  const visit = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= W || y >= H) return false;
    const k = y * W + x;
    if (sea[k]) return false;
    if (cells[cells.length - 1] !== k) {
      cells.push(k);
      out(k);
    }
    return true;
  };
  if (!visit(cx, cy)) return cells;
  for (const [px, py] of pts) {
    const tx = Math.floor(px);
    const ty = Math.floor(py);
    while (cx !== tx || cy !== ty) {
      // Step along the axis with the bigger gap, so the path stays 4-connected.
      if (Math.abs(tx - cx) >= Math.abs(ty - cy)) cx += Math.sign(tx - cx);
      else cy += Math.sign(ty - cy);
      if (!visit(cx, cy)) return cells;
    }
  }
  return cells;
}

// ---- Lattice ----

/** The plaza ring stays clear of trees (SHIFT's lattice gap around the plaza), in tiles from the plaza centre. */
function inPlazaRing(spot: CountrySpot): boolean {
  return spot.x >= -6 && spot.x <= 4 && spot.y >= -3 && spot.y <= 4;
}

/**
 * Whether two spots this far apart (in tiles) clash: labels on nearby rows
 * need 4 columns (64 px, a label's width and gap), and trees 3 or 4 rows apart
 * need 2 columns, as on SHIFT's lattice. In portrait a column apart is a row
 * apart, so two trees in neighbouring columns are 5 or more rows apart: 80 px,
 * a portrait label's width and gap (names.ts).
 */
export function spotsClash(dx: number, dy: number): boolean {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  return (ay <= 2 && ax < 4) || (ay <= 4 && ax < 2);
}

/**
 * Spots packed on the buildable land, top row first: SHIFT's lattice points
 * where they fit (4 apart, rows 3 apart, every other row shifted 2), then any
 * other spot that fits between them along coasts, rivers and ridges.
 */
function packSpots(kind: Uint8Array): CountrySpot[] {
  // Rivers and ranges cut the land into parts; each part, biggest first, takes the lattice phase that
  // packs it best around the spots already taken (ties: the first).
  const ground = new Uint8Array(kind.length);
  for (let k = 0; k < kind.length; k++) if (BUILDABLE.has(kind[k])) ground[k] = 1;
  const parts = components(ground, 1).sort((a, b) => b.length - a.length || a[0] - b[0]);
  const all: CountrySpot[] = [];
  const taken = new Set<number>();
  const part = new Int32Array(kind.length).fill(-1);
  parts.forEach((p, i) => p.forEach((k) => (part[k] = i)));
  parts.forEach((p, i) => {
    if (p.length < 16) return;
    let best: CountrySpot[] = [];
    for (const flip of [false, true]) {
      for (let py = -1; py < 3; py++) for (let px = 0; px < 4; px++) {
        // py -1: no lattice pass, every spot packed freely.
        if (py < 0 && px > 0) continue;
        const spots = packFrom(kind, px, py, flip, taken, (k) => part[k] === i);
        if (spots.length > best.length) best = spots;
      }
    }
    for (const s of best) {
      taken.add(spotKey(s.x, s.y));
      all.push(s);
    }
  });
  return all;
}

const spotKey = (x: number, y: number) => (y + 64) * 256 + x + 128;

function packFrom(kind: Uint8Array, px: number, py: number, flip: boolean, before: ReadonlySet<number>, inPart: (k: number) => boolean): CountrySpot[] {
  const taken = new Set<number>(before);
  const keyOf = spotKey;
  const out: CountrySpot[] = [];
  const fits = (spot: CountrySpot) => {
    if (inPlazaRing(spot)) return false;
    const tiles = footprint(spot);
    if (!tiles || tiles.some((k) => !BUILDABLE.has(kind[k]) || !inPart(k))) return false;

    for (let dy = -4; dy <= 4; dy++) for (let dx = -3; dx <= 3; dx++) if (taken.has(keyOf(spot.x + dx, spot.y + dy)) && spotsClash(dx, dy)) return false;
    return true;
  };
  const take = (spot: CountrySpot) => {
    taken.add(keyOf(spot.x, spot.y));
    out.push(spot);
  };
  // flip packs from the bottom right instead of the top left.
  const order = (n: number) => Array.from({ length: 2 * n + 1 }, (_, k) => (flip ? n - k : k - n));
  for (const j of py < 0 ? [] : order(10)) {
    for (const i of order(14)) {
      const spot = { x: i * 4 + (Math.abs(j) % 2) * 2 + px, y: j * 3 + py };
      if (fits(spot)) take(spot);
    }
  }
  for (let r = 0; r < COUNTRY_ROWS; r++) {
    const y = (flip ? COUNTRY_ROWS - 1 - r : r) - COUNTRY_PCY;
    for (let c = 0; c < COUNTRY_COLS; c++) {
      const x = (flip ? COUNTRY_COLS - 1 - c : c) - COUNTRY_PCX;
      if (fits({ x, y })) take({ x, y });
    }
  }
  return out;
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

const PER_ELEMENT = ELEMENTAL_SLOTS / SECTOR_ORDER.length;

// ---- Distances ----

/** Distance in tiles (chamfer 1 / 1.414) from every tile to the nearest source tile. */
function distanceTo(source: (k: number) => boolean): Float32Array {
  const d = new Float32Array(W * H).fill(1e6);
  for (let k = 0; k < d.length; k++) if (source(k)) d[k] = 0;
  const D = Math.SQRT2;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (x > 0) d[k] = Math.min(d[k], d[k - 1] + 1);
      if (y > 0) {
        d[k] = Math.min(d[k], d[k - W] + 1);
        if (x > 0) d[k] = Math.min(d[k], d[k - W - 1] + D);
        if (x < W - 1) d[k] = Math.min(d[k], d[k - W + 1] + D);
      }
    }
  }
  for (let y = H - 1; y >= 0; y--) {
    for (let x = W - 1; x >= 0; x--) {
      const k = y * W + x;
      if (x < W - 1) d[k] = Math.min(d[k], d[k + 1] + 1);
      if (y < H - 1) {
        d[k] = Math.min(d[k], d[k + W] + 1);
        if (x < W - 1) d[k] = Math.min(d[k], d[k + W + 1] + D);
        if (x > 0) d[k] = Math.min(d[k], d[k + W - 1] + D);
      }
    }
  }
  return d;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

// ---- Build ----

interface Geography {
  land: Uint8Array;
  islets: number;
  /** Terrain before plots: water, mountains, volcanoes and lava; buildable ground filled in by leanings. */
  kind: Uint8Array;
  /** Per element (SECTOR_ORDER), per tile: how much the tile's ground leans to it. */
  lean: Float32Array[];
  /** Distance to the nearest river or lake, and to the nearest mountain tile. */
  dFresh: Float32Array;
  dRock: Float32Array;
}

function geography(): Geography {
  const { land, islets } = landMask();
  const kind = new Uint8Array(W * H);
  const sea = new Uint8Array(W * H);
  for (let k = 0; k < kind.length; k++) {
    if (!land[k]) sea[k] = 1;
    else kind[k] = TERRAIN.highland;
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (!land[k]) continue;
      for (const r of RIDGES) if (distToPolyline(x + 0.5, y + 0.5, r) < 0.3 + fbm(x / 4, y / 4, 131) * 1.1) kind[k] = TERRAIN.mountain;
      for (const v of VOLCANOES) {
        const dv = Math.hypot(x + 0.5 - v.x, y + 0.5 - v.y);
        if (dv < v.r + (fbm(x / 3, y / 3, 141) - 0.5)) kind[k] = TERRAIN.volcano;
        // A lava field: a few pools on the crater's rim.
        else if (dv < v.r + 1.6 && fbm(x / 2, y / 2, 147) > 0.62) kind[k] = TERRAIN.lava;
      }
      for (const l of LAKES) {
        if (ellipseDistance(l, x + 0.5, y + 0.5) ** 2 < 1 + (fbm(x / 3, y / 3, 151) - 0.5) * 0.5) kind[k] = TERRAIN.lake;
      }
    }
  }
  LAVA.forEach((line, i) =>
    walk(meander(line, 0.6, 300 + i), sea, (k) => {
      if (kind[k] !== TERRAIN.volcano) kind[k] = TERRAIN.lava;
    })
  );
  RIVERS.forEach((river, i) => {
    const pts = meander(river.line, river.amp, 200 + i * 7);
    const cells = walk(pts, sea, (k) => {
      if (kind[k] !== TERRAIN.lake) kind[k] = TERRAIN.river;
    });
    // Wider near the mouth.
    for (const k of cells.slice(-5)) if (land[k + 1] && kind[k + 1] !== TERRAIN.lake) kind[k + 1] = TERRAIN.river;
    if (river.delta && cells.length > 12) {
      // The delta: two side branches from a little above the mouth, fanning out to the sea.
      const fork = cells[cells.length - 9];
      const fx = (fork % W) + 0.5;
      const fy = Math.floor(fork / W) + 0.5;
      const branches: Pt[][] = [
        [
          [fx, fy],
          [fx - 5, fy + 1],
          [fx - 12, fy + 2],
        ],
        [
          [fx, fy],
          [fx + 3, fy + 5],
          [fx + 4, fy + 12],
        ],
      ];
      branches.forEach((b, j) =>
        walk(meander(b, 0.7, 260 + j), sea, (k) => {
          if (kind[k] !== TERRAIN.lake) kind[k] = TERRAIN.river;
        })
      );
    }
  });
  // No clutter of tiny dry patches between river branches: they join the water.
  const dry = new Uint8Array(W * H);
  for (let k = 0; k < kind.length; k++) if (land[k] && !WET.has(kind[k])) dry[k] = 1;
  const byRiver = (k: number) => [k - 1, k + 1, k - W, k + W].some((n) => kind[n] === TERRAIN.river);
  for (const comp of components(dry, 1)) if (comp.length < 12 && comp.some(byRiver)) for (const k of comp) kind[k] = TERRAIN.river;
  const p = COUNTRY_PLAZA;
  for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) kind[y * W + x] = TERRAIN.plaza;

  // How much each tile leans to each element, from what is near it. The distances are read through a
  // noise warp, so the bands around rivers, ranges and craters have ragged, blobby edges, never rings.
  const dFresh = warp(distanceTo((k) => kind[k] === TERRAIN.river || kind[k] === TERRAIN.lake), 1.5, 611);
  const dSea = warp(distanceTo((k) => sea[k] === 1), 1.5, 621);
  const dRock = warp(distanceTo((k) => kind[k] === TERRAIN.mountain), 6, 631);
  const cooled = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ASH_RUNS.some((r) => distToPolyline(x + 0.5, y + 0.5, r) < 0.8)) cooled[y * W + x] = 1;
  const dFire = warp(distanceTo((k) => kind[k] === TERRAIN.volcano || kind[k] === TERRAIN.lava || (cooled[k] === 1 && land[k] === 1)), 7, 641);
  const lean = SECTOR_ORDER.map(() => new Float32Array(W * H));
  const at = (e: SectorElement) => lean[SECTOR_ORDER.indexOf(e)];
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (!land[k]) continue;
      const wob = (s: number) => 0.85 + fbm(x / 5, y / 5, s) * 0.3;
      // A band near each feature, and a faint long tail so an element short of room takes the spots nearest its own.
      const tail = (d: number) => 0.28 * Math.exp(-d / 14);
      at("water")[k] = Math.max(clamp01(1 - (dFresh[k] - 1) / 3.5), 0.8 * clamp01(1 - (dSea[k] - 1) / 2.5)) * wob(401) + tail(Math.min(dFresh[k], dSea[k]));
      at("air")[k] = 1.05 * clamp01(1 - (dRock[k] - 1) / 7.5) * wob(402) + tail(dRock[k]);
      at("fire")[k] = 1.1 * clamp01(1 - (dFire[k] - 1) / 9) * wob(403) + tail(dFire[k]);
      const dp = Math.hypot((x + 0.5 - COUNTRY_PCX) / 16, (y + 0.5 - COUNTRY_PCY) / 12) + (fbm(x / 6, y / 6, 651) - 0.5) * 0.5;
      at("aether")[k] = 1.15 * clamp01(1.25 - dp) * wob(404) + tail(dp * 12);
      at("earth")[k] = 0.36 * wob(405);
    }
  }
  return { land, islets, kind, lean, dFresh, dRock };
}

/** A distance field read through a smooth noise warp of up to amp / 2 tiles each way. */
function warp(d: Float32Array, amp: number, s: number): Float32Array {
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const wx = Math.min(W - 1, Math.max(0, Math.round(x + (fbm(x / 7, y / 7, s) - 0.5) * amp)));
      const wy = Math.min(H - 1, Math.max(0, Math.round(y + (fbm(x / 7 + 50, y / 7 + 50, s + 1) - 0.5) * amp)));
      out[y * W + x] = d[wy * W + wx];
    }
  }
  return out;
}

/**
 * Which field a tile is in: irregular fields (a jittered Voronoi grid about
 * 5 x 4 tiles, its edges bent by noise), each with its own roll in [0, 1).
 */
function fieldRoll(x: number, y: number): number {
  const gx = (x + (fbm(x / 6, y / 6, 811) - 0.5) * 5) / 5.5;
  const gy = (y + (fbm(x / 6 + 30, y / 6 + 30, 823) - 0.5) * 4) / 4;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  let best = Infinity;
  let roll = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx + hash(ix + dx, iy + dy, 831);
      const cy = iy + dy + hash(ix + dx, iy + dy, 837);
      const d = (gx - cx) ** 2 + (gy - cy) ** 2;
      if (d < best) {
        best = d;
        roll = hash(ix + dx, iy + dy, 991);
      }
    }
  }
  return roll;
}

/** An element's ground on one tile: Earth is farmland in irregular fields on the river plains, forest on the slopes and elsewhere. */
function groundFor(element: number, x: number, y: number, dFresh: number, dRock: number): number {
  const e = SECTOR_ORDER[element];
  if (e !== "earth") return ELEMENT_GROUND[e][0];
  const plain = dFresh < 10 && dRock > 5;
  return plain && fieldRoll(x, y) < 0.68 ? TERRAIN.farm : TERRAIN.forest;
}

/** Most plots in one group of an element's spots: a longer run (a whole river bank, a whole range) is split. */
const GROUP_MAX = 8;

/**
 * An element's spots in groups, each a list of indexes into `list`: spots
 * within 9 tiles of each other join (one place: a volcano, a range, a river
 * plain), and a place with more than GROUP_MAX spots is split into parts of
 * nearby spots (farthest-point seeds, then nearest seed). Ordered biggest
 * first, then nearest the plaza. Deterministic.
 */
export function spotGroups(list: readonly CountrySpot[]): number[][] {
  const dist2 = (a: CountrySpot, b: { x: number; y: number }) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
  const out: number[][] = [];
  for (const place of linked(list)) {
    const k = Math.ceil(place.length / GROUP_MAX);
    if (k <= 1) {
      out.push(place);
      continue;
    }
    const mean = (ids: number[]) => ({ x: ids.reduce((s, i) => s + list[i].x, 0) / ids.length, y: ids.reduce((s, i) => s + list[i].y, 0) / ids.length });
    const m = mean(place);
    const seeds = [place.reduce((best, i) => (dist2(list[i], m) > dist2(list[best], m) ? i : best), place[0])];
    while (seeds.length < k) {
      const far = place.reduce((best, i) => {
        const d = (j: number) => Math.min(...seeds.map((s) => dist2(list[j], list[s])));
        return d(i) > d(best) ? i : best;
      }, place[0]);
      seeds.push(far);
    }
    let centres = seeds.map((s) => ({ x: list[s].x, y: list[s].y }));
    let parts: number[][] = [];
    for (let round = 0; round < 4; round++) {
      parts = centres.map(() => []);
      for (const i of place) {
        let best = 0;
        for (let c = 1; c < centres.length; c++) if (dist2(list[i], centres[c]) < dist2(list[i], centres[best])) best = c;
        parts[best].push(i);
      }
      parts = parts.filter((p) => p.length);
      centres = parts.map(mean);
    }
    out.push(...parts);
  }
  const centre = (ids: number[]) => Math.min(...ids.map((i) => (list[i].x + 1) ** 2 + ((list[i].y - 0.5) * 1.4) ** 2));
  return out.sort((a, b) => b.length - a.length || centre(a) - centre(b) || a[0] - b[0]);
}

/**
 * The order an element's slots take its spots: in turns across its groups
 * (spotGroups), each group giving out its spots from its heart outward, so
 * every place an element lives on fills a little before any fills up.
 */
export function roundRobin(list: readonly CountrySpot[]): CountrySpot[] {
  const queues = spotGroups(list).map((ids) => {
    const mx = ids.reduce((s, i) => s + list[i].x, 0) / ids.length;
    const my = ids.reduce((s, i) => s + list[i].y, 0) / ids.length;
    const d = (i: number) => (list[i].x - mx) ** 2 + (list[i].y - my) ** 2;
    return [...ids].sort((a, b) => d(a) - d(b) || list[a].y - list[b].y || list[a].x - list[b].x).map((i) => list[i]);
  });
  const out: CountrySpot[] = [];
  for (let turn = 0; out.length < list.length; turn++) for (const q of queues) if (turn < q.length) out.push(q[turn]);
  return out;
}

/**
 * Builds the country for these element slot lists (default: slot-pool.json's
 * sectors, in candidateSlots order). Throws when an element has no room for
 * its slots; with strict false, a short element reuses its first spot.
 */
export function buildCountry(sectors: Readonly<Record<SectorElement, readonly number[]>> = SLOT_POOL.sectors, strict = true): Country {
  const geo = geography();
  const kind = Uint8Array.from(geo.kind);
  const n = SECTOR_ORDER.length;

  // Every spot on all-buildable ground, with its footprint's mean leaning per element.
  const spots = packSpots(kind).map((spot) => {
    const tiles = footprint(spot)!;
    const score = SECTOR_ORDER.map((_, e) => tiles.reduce((sum, k) => sum + geo.lean[e][k], 0) / tiles.length);
    return { spot, tiles, score };
  });
  const capacity = Object.fromEntries(SECTOR_ORDER.map((e) => [e, 0])) as Record<SectorElement, number>;
  for (const s of spots) capacity[SECTOR_ORDER[s.score.indexOf(Math.max(...s.score))]]++;

  // A draft, 40 rounds. The elements tied to one kind of place pick first, each its free spot that leans
  // most to it (Fire nearest the volcanoes, Air the mountains, Aether the plaza, Water the rivers and coast);
  // Earth, at home anywhere else, takes the spot that suits it most over every other element.
  const owner = new Array<number>(spots.length).fill(-1);
  const edge = spots.map((s) => s.score.map((v, e) => v - Math.max(...s.score.filter((_, f) => f !== e))));
  const draft = (["aether", "fire", "air", "water", "earth"] as const).map((e) => SECTOR_ORDER.indexOf(e));
  for (let round = 0; round < PER_ELEMENT; round++) {
    for (const e of draft) {
      // Water, at home on every coast, weighs how much more a spot suits it than any other, so it leaves the volcano coasts to Fire.
      const value = (i: number) => (SECTOR_ORDER[e] === "earth" ? edge[i][e] : SECTOR_ORDER[e] === "water" ? spots[i].score[e] + edge[i][e] : spots[i].score[e]);
      let pick = -1;
      for (let i = 0; i < spots.length; i++) if (owner[i] < 0 && (pick < 0 || value(i) > value(pick))) pick = i;
      if (pick >= 0) owner[pick] = e;
    }
  }
  // The last rounds hand out the spots nobody wanted. Earth, at home on any forest or field, swaps its
  // spots with any element left holding one that suits it less than one of Earth's.
  const earthIndex = SECTOR_ORDER.indexOf("earth");
  for (let pass = 0; pass < 3; pass++) {
    for (const e of draft) {
      if (e === earthIndex) continue;
      const mine = spots.map((_, i) => i).filter((i) => owner[i] === e).sort((a, b) => spots[a].score[e] - spots[b].score[e] || a - b);
      for (const i of mine) {
        let best = -1;
        for (let j = 0; j < spots.length; j++) if (owner[j] === earthIndex && (best < 0 || spots[j].score[e] > spots[best].score[e])) best = j;
        if (best < 0 || spots[best].score[e] <= spots[i].score[e] + 0.05) break;
        owner[best] = e;
        owner[i] = earthIndex;
      }
    }
  }
  // Each element's spots given out in turns across its groups (roundRobin); its slots, in candidateSlots
  // order, take them in that order, so the first teams of an element already live all over the map.
  const out = new Array<CountrySpot>(ELEMENTAL_SLOTS);
  const byElement = SECTOR_ORDER.map((_, e) => roundRobin(spots.filter((_, i) => owner[i] === e).map((s) => s.spot)));
  SECTOR_ORDER.forEach((e, ei) => {
    const own = sectors[e];
    const room = byElement[ei];
    if (room.length < own.length && strict) throw new Error(`country map: ${e} has room for ${room.length} plots, needs ${own.length}`);
    own.forEach((slot, k) => (out[slot - 1] = room[k] ?? room[0]));
  });

  // The ground: near its features each element's own (a band along every river, range and lava flow),
  // around each plot its element's, and forest and farmland everywhere else. Footprints are their plot's.
  const owner2 = new Int8Array(W * H).fill(-1);
  const placed = SECTOR_ORDER.flatMap((e, ei) => sectors[e].map((slot) => ({ spot: out[slot - 1], e: ei }))).sort(
    (a, b) => a.spot.y - b.spot.y || a.spot.x - b.spot.x
  );
  // Plots lower on the map own the tag row they share with the plot above.
  const core = new Int8Array(W * H).fill(-1);
  for (const { spot, e } of placed) {
    for (const k of footprint(spot)!) owner2[k] = e;
    // The footprint's middle 2 x 2: ground spreads from here in a round blob, not a square.
    for (const [dx, dy] of [[0, -1], [1, -1], [0, 0], [1, 0]]) core[(COUNTRY_PCY + spot.y + dy) * W + COUNTRY_PCX + spot.x + dx] = e;
  }
  const near = SECTOR_ORDER.map((_, e) => distanceTo((k) => core[k] === e));
  const earth = SECTOR_ORDER.indexOf("earth");
  const region = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (!geo.land[k]) continue;
      let best = earth;
      let bestScore = -Infinity;
      for (let e = 0; e < n; e++) {
        const wob = 0.7 + fbm(x / 3.5, y / 3.5, 500 + e) * 0.6;
        // Away from the plots only the ground right by a feature leans to its element; forest and farmland fill the rest.
        const own = e === earth ? 0.32 * wob : geo.lean[e][k] * 0.42;
        const score = own + 0.85 * clamp01(1 - near[e][k] / 3.4) * wob;
        if (score > bestScore) {
          bestScore = score;
          best = e;
        }
      }
      if (owner2[k] >= 0) best = owner2[k];
      region[k] = best;
    }
  }
  // Smooth away lone tiles and one-tile spurs outside the plots: a tile takes the element most of its
  // eight neighbours have.
  for (let pass = 0; pass < 2; pass++) {
    const prev = Uint8Array.from(region);
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const k = y * W + x;
        if (!BUILDABLE.has(kind[k]) || owner2[k] >= 0) continue;
        const votes = new Array<number>(n).fill(0);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) if (geo.land[k + dy * W + dx]) votes[prev[k + dy * W + dx]]++;
        const top = votes.indexOf(Math.max(...votes));
        if (votes[top] >= 5 && votes[prev[k]] <= 2) region[k] = top;
      }
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (BUILDABLE.has(kind[k])) kind[k] = groundFor(region[k], x, y, geo.dFresh[k], geo.dRock[k]);
    }
  }
  const aether = SECTOR_ORDER.indexOf("aether");
  const p = COUNTRY_PLAZA;
  for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) region[y * W + x] = aether;
  // The sea takes the nearest land's element (healing tints never stop at a line in the water).
  spreadToSea(region, geo.land);

  let landTiles = 0;
  let buildableTiles = 0;
  for (let k = 0; k < kind.length; k++) {
    if (geo.land[k] && kind[k] !== TERRAIN.lake && kind[k] !== TERRAIN.river) landTiles++;
    if (BUILDABLE.has(kind[k])) buildableTiles++;
  }
  const clusters = Object.fromEntries(SECTOR_ORDER.map((e) => [e, clusterCount(sectors[e].map((slot) => out[slot - 1]))])) as Record<SectorElement, number>;
  return { cols: W, rows: H, kind, region, spots: out, stats: { landTiles, buildableTiles, islets: geo.islets, capacity, clusters } };
}

/** Fills sea tiles with the element of the nearest land tile (breadth first, fixed neighbour order). */
function spreadToSea(region: Uint8Array, land: Uint8Array): void {
  const done = Uint8Array.from(land);
  let frontier: number[] = [];
  for (let k = 0; k < land.length; k++) if (land[k]) frontier.push(k);
  while (frontier.length) {
    const next: number[] = [];
    for (const k of frontier) {
      const x = k % W;
      for (const nb of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) {
        if (nb < 0 || nb >= land.length || done[nb]) continue;
        done[nb] = 1;
        region[nb] = region[k];
        next.push(nb);
      }
    }
    frontier = next;
  }
}

/** Places: groups of spots where each is within 9 tiles of another in its group, as index lists in order. */
function linked(list: readonly CountrySpot[]): number[][] {
  const group = list.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])));
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y) <= 9) group[find(Math.max(i, j))] = find(Math.min(i, j));
    }
  }
  const out = new Map<number, number[]>();
  list.forEach((_, i) => {
    const root = find(i);
    out.set(root, [...(out.get(root) ?? []), i]);
  });
  return [...out.values()];
}

function clusterCount(list: readonly CountrySpot[]): number {
  return linked(list).length;
}


let cached: Country | null = null;

/** The country for the committed slot pool, built once. */
export function country(): Country {
  cached ??= buildCountry();
  return cached;
}
