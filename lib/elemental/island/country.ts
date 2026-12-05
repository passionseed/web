/**
 * The Elemental island as a made-up country with real geography, and every
 * element living on its own kind of ground all over it (Big, 2026-12-05:
 * "not square like this... all elements in all. like rivers and water teams
 * are on there, mountain like that").
 *
 * The country: a ragged coast with deep bays, peninsulas and 3 to 5 islets,
 * open sea on every side, and no straight stretch of coast longer than 8
 * tiles (the land falls away over a noisy reach before the frame instead
 * of being cut along it). Two mountain ranges and a ridge, two volcanoes with lava and
 * ash, rivers that spring in the mountains and meander to the sea in
 * diagonal steps, 1 tile wide at the spring and 3 at the mouth, with no sand
 * banks inland (one ends in a delta), lakes fed by them, forest on the slopes and along the rivers, farmland on the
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
 * element, and the leftovers nobody suits go to Earth. The footprints take
 * their element's ground (edges noise-warped here and drawn as ragged
 * contours in terrain.ts; plot-less specks absorbed). Then each element's
 * slots, in candidateSlots order, take its spots in turns across the
 * patches of its ground, spread apart within each (slotOrder), so the first
 * teams of every element already sit on every place it lives on (both
 * volcanoes, every range, every river) with room for their names.
 *
 * Built on a 100 x 72 tile grid (landscape): SHIFT's width (Discord's cap)
 * with 16 more rows, the most the nightly card allows (its portrait land
 * box must fit 1080 x 1456 px at scale 1: at most 67 rows and 91 columns).
 * Features are sketched on SHIFT's 100 x 56 and stretched. Pure and deterministic: a fixed
 * seed, integer hashing, no Math.random and no clock. Computed once. Pure
 * TypeScript with no imports outside lib/elemental, so the bot and the web
 * share it.
 */
import { ELEMENTAL_SLOTS, SECTOR_ORDER, SLOT_POOL, type SectorElement } from "./sectors";

export const COUNTRY_COLS = 100;
export const COUNTRY_ROWS = 72;
/** The plaza centre's tile corner: the middle of the grid. */
export const COUNTRY_PCX = 50;
export const COUNTRY_PCY = 36;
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
  /** 1 on the land of an islet (not the mainland), row-major. */
  islet: Uint8Array;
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
  /** Separate groups of each element's plots (plots within 9 tiles of each other on the 56-row sketch join a group). */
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

/**
 * The features below are sketched on SHIFT's 100 x 56 grid and stretched to
 * the country's rows (SY), so the country keeps its shape and gains room
 * between the plots.
 */
const SY = H / 56;
const stretch = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [x, y * SY] as const);
const oval = (e: Ellipse): Ellipse => ({ ...e, y: e.y * SY, ry: e.ry * SY });
/** A line drawn out from a crater: the crater moves with the stretch, the line keeps its length. */
const fromCrater = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [x, pts[0][1] * SY + (y - pts[0][1])] as const);

/** The land, as a union of lobes: a main body, two side lobes and the peninsulas. */
const LOBES: readonly Ellipse[] = [
  { x: 50, y: 28, rx: 45, ry: 24.5 }, // the main body around the plaza
  { x: 24, y: 27, rx: 19, ry: 17 }, // the west lobe: mountains, the big lake
  { x: 76, y: 28, rx: 19, ry: 18 }, // the east lobe
  { x: 16, y: 12, rx: 11, ry: 7, a: -0.5 }, // the north-west cape
  { x: 84, y: 12, rx: 12, ry: 7, a: -0.6 }, // the volcano peninsula, north-east
  { x: 20, y: 44, rx: 14, ry: 8, a: 0.55 }, // the delta peninsula, south-west
  { x: 80, y: 45, rx: 10, ry: 8, a: -0.3 }, // the south-east peninsula
  { x: 40, y: 45, rx: 14, ry: 8.5 }, // the southern volcano's lobe
  { x: 61, y: 10, rx: 13, ry: 7 }, // the northern ridge
  { x: 33, y: 9, rx: 10, ry: 5.5 }, // the north-west coast
].map(oval);
/** Bays cut deep into the land. */
const BAYS: readonly Ellipse[] = [
  { x: 47, y: 1, rx: 4, ry: 9 }, // the north bay
  { x: 59, y: 56, rx: 5, ry: 9 }, // the south bay
  { x: 100, y: 33, rx: 12, ry: 3.2 }, // the east bay
  { x: 29, y: 56, rx: 4.5, ry: 5.5 }, // a cove between the delta and the southern volcano
  { x: 0, y: 31, rx: 8, ry: 2.4 }, // the west inlet
  { x: 73, y: 0, rx: 4, ry: 4.5 }, // a cove under the volcano peninsula
].map(oval);

/** Land stays in columns LAND_X0..LAND_X1 - 1 and rows LAND_Y0..LAND_Y1 - 1 (the portrait card's 1080 x 1456 limit: at most 67 rows and 91 columns), so open sea shows on every side. */
const LAND_X0 = 5;
const LAND_X1 = 96;
const LAND_Y0 = 3;
const LAND_Y1 = H - 3;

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
  const wx = px + (fbm(px / 9, py / 9, 11) - 0.5) * 10;
  const wy = py + (fbm(px / 9 + 40, py / 9 + 40, 23) - 0.5) * 8;
  let body = -Infinity;
  for (const e of LOBES) body = Math.max(body, 1 - ellipseDistance(e, wx, wy));
  let bay = -Infinity;
  for (const b of BAYS) bay = Math.max(bay, 1 - ellipseDistance(b, wx, wy));
  // The frame: the land falls away over a noisy reach of about 6 to 16 tiles before the land box's edge,
  // so the coast bends in and out well inside the frame instead of running along it.
  // Read through the same warp as the lobes, plus a finer one, so its contour wobbles both ways.
  const fx = wx + (fbm(px / 2.5, py / 2.5, 61) - 0.5) * 5;
  const fy = wy + (fbm(px / 2.5 + 20, py / 2.5 + 20, 67) - 0.5) * 5;
  const df = Math.min(fx - LAND_X0, LAND_X1 - fx, fy - LAND_Y0, LAND_Y1 - fy);
  const reach = 6 + fbm(px / 6, py / 6, 53) * 10 + (fbm(px / 2.5, py / 2.5, 59) - 0.5) * 3;
  const fall = clamp01(1 - df / Math.max(1, reach));
  return body + (fbm(px / 4, py / 4, 37) - 0.5) * 0.4 - Math.max(0, bay + 0.1) * 1.5 - fall ** 3 * 1.7;
}

/** Islets offshore (country tiles, not stretched): each drawn only where two tiles of open sea surround it. */
const ISLETS: readonly Ellipse[] = [
  { x: 9.5, y: 6, rx: 2.2, ry: 1.6 },
  { x: 91, y: 6.5, rx: 2, ry: 1.7 },
  { x: 91.5, y: 65.5, rx: 2.3, ry: 1.6 },
  { x: 47.5, y: 6.5, rx: 1.6, ry: 2 },
  { x: 59.5, y: 66.5, rx: 2, ry: 1.5 },
  { x: 8, y: 40, rx: 1.6, ry: 2.2 },
  { x: 36, y: 67, rx: 2.2, ry: 1.5 },
];
/** Islets drawn: between 3 and 5, each at least MIN_ISLET tiles. */
const MAX_ISLETS = 5;
const MIN_ISLET = 6;
/** Offsets an islet may move by, nearest first. */
const NUDGES: readonly Pt[] = Array.from({ length: 441 }, (_, i): Pt => [(i % 21) - 10, Math.floor(i / 21) - 10]).sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]) || a[1] - b[1] || a[0] - b[0]);
/** Open sea in the bottom-left corner, where the GIF's boat rests. */
const inBoatCorner = (x: number, y: number) => x < 12 && y >= H - 10;

/** Land tiles: the mainland and its islets; small water pockets are filled. */
function landMask(): { land: Uint8Array; islets: number } {
  const raw = new Uint8Array(W * H);
  for (let y = LAND_Y0; y < LAND_Y1; y++) {
    for (let x = LAND_X0; x < LAND_X1; x++) {
      if (inBoatCorner(x, y)) continue;
      // The outermost row and column are land only in short ragged stretches.
      const rim = y === LAND_Y0 || y === LAND_Y1 - 1 || x === LAND_X0 || x === LAND_X1 - 1;
      if (rim && fbm(x / 3, y / 3, 171) < 0.6) continue;
      if (landField(x, y) > 0) raw[y * W + x] = 1;
    }
  }
  const comps = components(raw, 1);
  comps.sort((a, b) => b.length - a.length || a[0] - b[0]);
  const land = new Uint8Array(W * H);
  let islets = 0;
  comps.forEach((c, i) => {
    if (i > 0 && (c.length < MIN_ISLET || c.length > 60 || islets >= 2)) return;
    if (i > 0) islets++;
    for (const k of c) land[k] = 1;
  });
  // Islets off the coast: each one kept clear of all other land by a channel of open sea two tiles wide.
  for (const base of ISLETS) {
    if (islets >= MAX_ISLETS) break;
    // The nearest place to its sketch (up to 10 tiles off) with open sea all around.
    const dLand = distanceTo((k) => land[k] === 1);
    for (const [ox, oy] of NUDGES) {
      const it = { ...base, x: base.x + ox, y: base.y + oy };
      const ck = Math.floor(it.y) * W + Math.floor(it.x);
      if (ck < 0 || ck >= W * H || dLand[ck] < Math.max(it.rx, it.ry) + 2.6) continue;
      const cells: number[] = [];
      for (let y = Math.floor(it.y - 4); y <= it.y + 4; y++) {
        for (let x = Math.floor(it.x - 4); x <= it.x + 4; x++) {
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const d = ellipseDistance(it, x + 0.5, y + 0.5);
          if (d * d < 1 + (fbm(x / 2, y / 2, 161) - 0.5) * 0.5) cells.push(y * W + x);
        }
      }
      const clear = cells.every((k) => {
        const x = k % W;
        const y = (k - x) / W;
        if (x < LAND_X0 || y < LAND_Y0 || x >= LAND_X1 || y >= LAND_Y1 || inBoatCorner(x, y)) return false;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (land[(y + dy) * W + x + dx]) return false;
        return true;
      });
      if (!clear || cells.length < MIN_ISLET + 2) continue;
      for (const k of cells) land[k] = 1;
      islets++;
      break;
    }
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
  breakStraightCoasts(land);
  // Water pockets not joined to the open sea become land (lakes are placed on purpose).
  for (const c of components(land, 0)) {
    if (!c.some((k) => k % W === 0 || k < W)) for (const k of c) land[k] = 1;
  }
  islets = components(land, 1).length - 1;
  return { land, islets };
}

/** The longest straight stretch of coast facing one way (tiles). */
export const MAX_COAST_RUN = 8;

/**
 * Breaks every straight stretch of coast longer than MAX_COAST_RUN (land
 * tiles in a line, all with open sea on the same side) with a small cove or
 * cape 2 to 3 tiles wide at a hashed point along it, until none is left.
 */
function breakStraightCoasts(land: Uint8Array): void {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : land[y * W + x]);
  const free = (x: number, y: number) => x >= LAND_X0 && y >= LAND_Y0 && x < LAND_X1 && y < LAND_Y1 && !inBoatCorner(x, y) && !at(x, y);
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    for (const [ox, oy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as const) {
      const lines = ox === 0 ? H : W;
      const len = ox === 0 ? W : H;
      for (let a = 0; a < lines; a++) {
        let run = 0;
        for (let b = 0; b <= len; b++) {
          const x = ox === 0 ? b : a;
          const y = ox === 0 ? a : b;
          if (b < len && at(x, y) && !at(x + ox, y + oy)) {
            run++;
            continue;
          }
          if (run > MAX_COAST_RUN) {
            const start = b - run;
            const h = hash(start, a, 900 + ox * 3 + oy);
            const width = 2 + Math.floor(hash(a, start, 907) * 2);
            const mid = start + 2 + Math.floor(h * (run - width - 3));
            const cells = Array.from({ length: width }, (_, i): Pt => (ox === 0 ? [mid + i, a] : [a, mid + i]));
            // A cape where the sea beyond is open, else a cove.
            const cape = hash(mid, a, 913) < 0.5 && cells.every(([cx, cy]) => free(cx + ox, cy + oy) && !at(cx + 2 * ox, cy + 2 * oy) && !at(cx + 3 * ox, cy + 3 * oy));
            for (const [cx, cy] of cells) {
              if (cape) land[(cy + oy) * W + cx + ox] = 1;
              else land[cy * W + cx] = 0;
            }
            changed = true;
          }
          run = 0;
        }
      }
    }
    if (!changed) break;
  }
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
const RIDGES: readonly (readonly Pt[])[] = ([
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
] as Pt[][]).map(stretch);

const VOLCANOES: readonly { x: number; y: number; r: number }[] = [
  { x: 84, y: 11 * SY, r: 2.6 },
  { x: 39, y: 45 * SY, r: 2.4 },
];
/** Old lava runs, long cooled: no lava on them any more, but the ash ground around each volcano reaches along them. */
const ASH_RUNS: readonly (readonly Pt[])[] = ([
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
    [36, 40],
    [34, 37],
  ],
] as Pt[][]).map(fromCrater);
/** Lava from each crater to the sea, and a short tongue on the southern volcano's north flank. */
const LAVA: readonly (readonly Pt[])[] = ([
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
  // A short tongue down the southern volcano's north flank, cooling before the plain.
  [
    [38.5, 44],
    [36.5, 42],
    [34.5, 40.5],
  ],
] as Pt[][]).map(stretch);

/** Rivers from their springs in the mountains to the sea, as rough courses; they meander between the points, and three run through a lake. */
const RIVERS: readonly { line: readonly Pt[]; amp: number; delta?: boolean }[] = ([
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
] as { line: Pt[]; amp: number; delta?: boolean }[]).map((r) => ({ ...r, line: stretch(r.line) }));

const LAKES: readonly Ellipse[] = [
  { x: 31, y: 21, rx: 4, ry: 2.2 },
  { x: 69, y: 18, rx: 3.4, ry: 1.9 },
  { x: 57, y: 45, rx: 2.8, ry: 1.6 },
].map(oval);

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

/**
 * Paints a river along its meandering course (spring first): every tile
 * whose centre is within the river's half-width of the course, so it bends
 * in diagonal steps, never in long straight runs. The width grows from 1 to 2
 * tiles at the spring and along most of the course to 3 near the mouth, swelling and narrowing a little on
 * the way; lakes and craters keep their tiles. Stops where the course
 * reaches open sea. Returns the river's tiles in course order.
 */
function paintRiver(pts: readonly [number, number][], sea: Uint8Array, kind: Uint8Array, rSpring: number, rMouth: number, seed: number): number[] {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  const cells: number[] = [];
  const seen = new Set<number>();
  let along = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i > 0) along += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const [px, py] = pts[i];
    const cx = Math.floor(px);
    const cy = Math.floor(py);
    if (cx < 0 || cy < 0 || cx >= W || cy >= H) break;
    if (sea[cy * W + cx]) {
      if (cells.length) break;
      continue;
    }
    const t = total > 0 ? along / total : 0;
    const r = Math.min(rMouth, Math.max(rSpring, rSpring + (rMouth - rSpring) * t ** 2.5 + (fbm(along / 6, seed, seed + 9) - 0.5) * 0.5));
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const x = cx + dx;
        const y = cy + dy;
        if (x < 0 || y < 0 || x >= W || y >= H || Math.hypot(x + 0.5 - px, y + 0.5 - py) > r) continue;
        const k = y * W + x;
        if (sea[k]) continue;
        if (kind[k] !== TERRAIN.lake && kind[k] !== TERRAIN.volcano) kind[k] = TERRAIN.river;
        if (!seen.has(k)) {
          seen.add(k);
          cells.push(k);
        }
      }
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

/** How far from the plaza (tiles) Aether looks for a spot no Aether name crowds: the highland and the highland patches nearby. */
const AETHER_REACH = 24;

/** Tiles (4-connected steps) from a spot's footprint to the plaza. */
function plazaReach(spot: CountrySpot): number {
  const p = COUNTRY_PLAZA;
  const gap = (lo: number, hi: number, a: number, b: number) => Math.max(0, a - hi, lo - b);
  // Footprint columns x-1..x+2 and rows y-2..y+1, against the plaza's tiles.
  const dx = gap(COUNTRY_PCX + spot.x - 1, COUNTRY_PCX + spot.x + 2, p.x, p.x + p.w - 1);
  const dy = gap(COUNTRY_PCY + spot.y - 2, COUNTRY_PCY + spot.y + 1, p.y, p.y + p.h - 1);
  return dx + dy;
}

/** What one taken neighbour that crowds a spot's name costs it in the draft (leanings run 0 to about 1.2). */
const CROWD = 0.06;

/** Whether a plot this far off (in tiles) narrows a spot's name: a label on the same line within 7 columns, or a tree on the rows below within 3. */
function namesCrowd(dx: number, dy: number): boolean {
  const ax = Math.abs(dx);
  return (Math.abs(dy) <= 1 && ax <= 7) || (dy >= 2 && dy <= 4 && ax <= 3);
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
  for (const j of py < 0 ? [] : order(Math.ceil(COUNTRY_PCY / 3))) {
    for (const i of order(Math.ceil(COUNTRY_PCX / 4))) {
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
    const cells = paintRiver(pts, sea, kind, 0.8, 1.55, 210 + i);
    if (river.delta && cells.length > 16) {
      // The delta: two narrow side branches from a little above the mouth, fanning out to the sea.
      const fork = cells[cells.length - 14];
      const fx = (fork % W) + 0.5;
      const fy = Math.floor(fork / W) + 0.5;
      const branches: Pt[][] = [
        [
          [fx, fy],
          [fx - 5, fy + 1.5],
          [fx - 12, fy + 3],
        ],
        [
          [fx, fy],
          [fx + 3, fy + 5],
          [fx + 4, fy + 13],
        ],
      ];
      branches.forEach((b, j) => paintRiver(meander(b, 0.8, 260 + j), sea, kind, 0.72, 0.95, 270 + j));
    }
  });
  // No clutter of tiny dry patches between river branches: they join the water.
  const dry = new Uint8Array(W * H);
  for (let k = 0; k < kind.length; k++) if (land[k] && !WET.has(kind[k])) dry[k] = 1;
  const byRiver = (k: number) => [k - 1, k + 1, k - W, k + W].some((n) => kind[n] === TERRAIN.river);
  for (const comp of components(dry, 1)) if (comp.length < 8 && comp.some(byRiver)) for (const k of comp) kind[k] = TERRAIN.river;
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
      at("fire")[k] = 1.1 * clamp01(1 - (dFire[k] - 1) / 7.5) * wob(403) + tail(dFire[k]);
      const dp = Math.hypot((x + 0.5 - COUNTRY_PCX) / 16, (y + 0.5 - COUNTRY_PCY) / (12 * SY)) + (fbm(x / 6, y / 6, 651) - 0.5) * 0.5;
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
  const crowding = spots.map((a, i) => spots.flatMap((b, j) => (j !== i && namesCrowd(b.spot.x - a.spot.x, b.spot.y - a.spot.y) ? [j] : [])));
  const crowd = new Array<number>(spots.length).fill(0);
  // Spots whose names crowd each other, either way round.
  const clashing = spots.map((a, i) => spots.flatMap((b, j) => (j !== i && (namesCrowd(b.spot.x - a.spot.x, b.spot.y - a.spot.y) || namesCrowd(a.spot.x - b.spot.x, a.spot.y - b.spot.y)) ? [j] : [])));
  const aetherIndex = SECTOR_ORDER.indexOf("aether");
  for (let round = 0; round < PER_ELEMENT; round++) {
    for (const e of draft) {
      // Water, at home on every coast, weighs how much more a spot suits it than any other, so it leaves the volcano coasts to Fire.
      // Each taken neighbour close enough to crowd a spot's name costs it a little, so the spots nobody takes
      // fall between plots, where they leave room for names, rather than all on the edges.
      const value = (i: number) =>
        (SECTOR_ORDER[e] === "earth" ? edge[i][e] : SECTOR_ORDER[e] === "water" ? spots[i].score[e] + edge[i][e] : spots[i].score[e]) - CROWD * crowd[i];
      let pick = -1;
      // Aether, with nearly every plot taken (38 of 40 live), first takes only spots within AETHER_REACH of
      // the plaza whose name no Aether plot crowds, so its names have room: it spreads out over the highland
      // and onto highland patches nearby. With no such spot left it takes the best one.
      const sparse = e === aetherIndex;
      for (let pass = sparse ? 0 : 1; pass < 2 && pick < 0; pass++) {
        for (let i = 0; i < spots.length; i++) {
          if (owner[i] >= 0 || (pass === 0 && (plazaReach(spots[i].spot) > AETHER_REACH || clashing[i].some((j) => owner[j] === e)))) continue;
          if (pick < 0 || value(i) > value(pick)) pick = i;
        }
      }
      if (pick >= 0) {
        owner[pick] = e;
        for (const j of crowding[pick]) crowd[j]++;
      }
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
        const ok = (j: number) => e !== aetherIndex || !clashing[j].some((m) => m !== i && owner[m] === e);
        for (let j = 0; j < spots.length; j++) if (owner[j] === earthIndex && ok(j) && (best < 0 || spots[j].score[e] > spots[best].score[e])) best = j;
        if (best < 0 || spots[best].score[e] <= spots[i].score[e] + 0.05) break;
        owner[best] = e;
        owner[i] = earthIndex;
      }
    }
  }
  // Each element's own spots. Their order (which slot takes which) comes last, once the ground is known.
  const mine = SECTOR_ORDER.map((_, e) => spots.filter((_, i) => owner[i] === e).map((s) => s.spot));
  SECTOR_ORDER.forEach((e, ei) => {
    if (mine[ei].length < sectors[e].length && strict) throw new Error(`country map: ${e} has room for ${mine[ei].length} plots, needs ${sectors[e].length}`);
  });

  // The ground: near its features each element's own (a band along every river, range and lava flow),
  // around each plot its element's, and forest and farmland everywhere else. Footprints are their plot's.
  const owner2 = new Int8Array(W * H).fill(-1);
  const placed = mine.flatMap((list, e) => list.map((spot) => ({ spot, e }))).sort((a, b) => a.spot.y - b.spot.y || a.spot.x - b.spot.x);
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
  absorbSpecks(region, kind, owner2);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = y * W + x;
      if (BUILDABLE.has(kind[k])) kind[k] = groundFor(region[k], x, y, geo.dFresh[k], geo.dRock[k]);
    }
  }

  // Islets: a sandy rim round a wooded middle.
  const islet = new Uint8Array(W * H);
  const masses = components(geo.land, 1).sort((a, b) => b.length - a.length || a[0] - b[0]);
  for (const comp of masses.slice(1)) {
    for (const k of comp) {
      islet[k] = 1;
      if ([k - 1, k + 1, k - W, k + W].every((nb) => geo.land[nb] === 1)) kind[k] = TERRAIN.forest;
    }
  }

  // Each element's slots, in candidateSlots order, take its spots in turns across the patches of its
  // ground, spread apart from every team before them (slotOrder), so the first teams of an element
  // already live all over the map with room for their names.
  const out = new Array<CountrySpot>(ELEMENTAL_SLOTS);
  const patchIds = SECTOR_ORDER.map((_, e) => patchesOf(region, kind, e));
  const order = slotOrder(mine, (e, s) => patchIds[e][heartOf(s)]);
  SECTOR_ORDER.forEach((e, ei) => sectors[e].forEach((slot, k) => (out[slot - 1] = order[ei][k] ?? order[ei][0])));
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
  return { cols: W, rows: H, kind, region, islet, spots: out, stats: { landTiles, buildableTiles, islets: geo.islets, capacity, clusters } };
}

/** Patches no plot stands on smaller than this many tiles take their neighbours' ground. */
const SPECK = 30;

/**
 * Small patches of one element's ground that hold no plot (stray specks of
 * marsh, ash or alpine) take the ground most of their neighbours have, so
 * every patch left is a deliberate place: a plot's ground or a feature's band.
 */
function absorbSpecks(region: Uint8Array, kind: Uint8Array, plots: Int8Array): void {
  for (let e = 0; e < SECTOR_ORDER.length; e++) {
    const mask = new Uint8Array(W * H);
    for (let k = 0; k < mask.length; k++) if (BUILDABLE.has(kind[k]) && region[k] === e) mask[k] = 1;
    for (const comp of components(mask, 1)) {
      if (comp.length >= SPECK || comp.some((k) => plots[k] >= 0)) continue;
      const votes = new Array<number>(SECTOR_ORDER.length).fill(0);
      for (const k of comp) for (const n of [k - 1, k + 1, k - W, k + W]) if (n >= 0 && n < mask.length && !mask[n] && BUILDABLE.has(kind[n])) votes[region[n]]++;
      const top = votes.indexOf(Math.max(...votes));
      if (votes[top] > 0) for (const k of comp) region[k] = top;
    }
  }
}

/** The tile a spot's tree stands on (its footprint's own rows), as an index. */
const heartOf = (spot: CountrySpot) => (COUNTRY_PCY + spot.y - 1) * W + COUNTRY_PCX + spot.x;

/** Patch id per tile: 4-connected patches of this element's buildable ground; -1 elsewhere. */
export function patchesOf(region: Uint8Array, kind: Uint8Array, element: number): Int32Array {
  const mask = new Uint8Array(W * H);
  for (let k = 0; k < mask.length; k++) if (BUILDABLE.has(kind[k]) && region[k] === element) mask[k] = 1;
  const id = new Int32Array(W * H).fill(-1);
  components(mask, 1).forEach((comp, i) => comp.forEach((k) => (id[k] = i)));
  return id;
}

/**
 * Each element's spots in the order its slots take them. Turn by turn, every
 * element takes its next spot: from the next patch of its ground in turn
 * (biggest first, then nearest the plaza), so every patch an element lives on
 * gets a team before any gets a second; within that patch, the spot whose
 * name the fewest teams already placed (of any element) crowd, then the one farthest
 * from the element's teams already there (rows weigh 4 columns to 3, the
 * lattice's spacing; the first nearest the patch's middle). However many
 * teams there are, they sit spread out with free plots between them and room
 * for their names. Deterministic.
 */
function slotOrder(mine: readonly (readonly CountrySpot[])[], patchOf: (e: number, s: CountrySpot) => number): CountrySpot[][] {
  const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot((a.x - b.x) / 4, (a.y - b.y) / 3);
  const near = (l: readonly CountrySpot[]) => Math.min(...l.map((s) => (s.x + 1) ** 2 + ((s.y - 0.5) * 1.4) ** 2));
  const patches = mine.map((list, e) => {
    const groups = new Map<number, CountrySpot[]>();
    for (const s of list) {
      const p = patchOf(e, s);
      groups.set(p, [...(groups.get(p) ?? []), s]);
    }
    return [...groups.values()].sort((a, b) => b.length - a.length || near(a) - near(b));
  });
  const turn = mine.map(() => 0);
  const out = mine.map((): CountrySpot[] => []);
  for (let k = 0; out.some((o, e) => o.length < mine[e].length); k++) {
    mine.forEach((list, e) => {
      if (out[e].length >= list.length) return;
      const ps = patches[e];
      while (!ps[turn[e] % ps.length].length) turn[e]++;
      const patch = ps[turn[e] % ps.length];
      turn[e]++;
      const mid = { x: patch.reduce((t, s) => t + s.x, 0) / patch.length, y: patch.reduce((t, s) => t + s.y, 0) / patch.length };
      // The farthest from the element's own teams before it in this patch, then the nearest the middle.
      const score = (s: CountrySpot): number[] => {
        let gap = Infinity;
        for (const t of out[e]) if (patchOf(e, t) === patchOf(e, s)) gap = Math.min(gap, d(s, t));
        let crowded = 0;
        for (const o of out) for (const t of o) if (namesCrowd(t.x - s.x, t.y - s.y) || namesCrowd(s.x - t.x, s.y - t.y)) crowded++;
        return [crowded, gap === Infinity ? 0 : -gap, d(s, mid)];
      };
      let best = 0;
      let bestScore = score(patch[0]);
      for (let i = 1; i < patch.length; i++) {
        const si = score(patch[i]);
        const k = si.findIndex((v, j) => Math.abs(v - bestScore[j]) > 1e-9);
        const better = k < 0 ? 0 : si[k] - bestScore[k];
        if (better < -1e-9) {
          best = i;
          bestScore = si;
        }
      }
      const [spot] = patch.splice(best, 1);
      out[e].push(spot);
    });
  }
  return out;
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

/** Places: groups of spots where each is within 9 tiles of another in its group (rows counted on the 56-row sketch), as index lists in order. */
function linked(list: readonly CountrySpot[]): number[][] {
  const group = list.map((_, i) => i);
  const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i])));
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      if (Math.hypot(list[i].x - list[j].x, (list[i].y - list[j].y) / SY) <= 9) group[find(Math.max(i, j))] = find(Math.min(i, j));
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
