/**
 * P'Seed's encounter as pixel animation: the arrival (P'Seed carries a chest
 * in over its head, item-get style, and sets it down) and the reveal (the
 * chest shakes, light the colour of the rarity leaks from the lid, the lid
 * bursts open, beams turn behind the look as it rises, sparkles, the rarity's
 * gems pop in, P'Seed cheers; very rare also builds up longer and rains
 * confetti). One clip, two players: the bot encodes it as a GIF
 * (bot/src/quests/island/encounter-gif.ts) and the island draws it on a canvas
 * (components/shift/island/encounter/RevealCanvas.tsx), so Discord and the web
 * show the same reveal.
 *
 * Hard pixels only: flat tones from the island's wood and parchment palette,
 * the rarity's three tones, P'Seed's own frames (seed-art.ts, never redrawn).
 * No blur, no gradient, no glow.
 *
 * Pure and deterministic: the same arguments give the same frames.
 */
import { RARITY_COLORS, rarityGems, type Rarity } from "./encounter";
import { HOST_GRIDS, HOST_PALETTE, type HostFrame } from "./seed-art";
import { treeItem } from "./tree-style";

/** The clip's native size; players scale it by whole numbers. */
export const CLIP_SIZE = { w: 96, h: 80 } as const;

/** One frame of a clip: RGBA bytes at CLIP_SIZE, and how long it stays up. */
export interface ClipFrame {
  rgba: Uint8ClampedArray;
  ms: number;
}

export interface Clip {
  width: number;
  height: number;
  frames: ClipFrame[];
}

/** Every frame of a clip but the last lasts this long. */
export const TICK_MS = 100;
/** The last frame (the result) stays up this long, so a GIF that loops anyway lingers on it. */
export const HOLD_MS = 1800;

// ------------------------------------------------------------------ palette

/** The card: the island's cozy wood and parchment (world.module.css --cz-*). */
const INK = {
  frameDark: "#2B1A10",
  frame: "#4A3122",
  frameLit: "#79583F",
  wall: "#F2E4C2",
  wallDot: "#E8D4A8",
  stage: "#3A2416",
  stageDot: "#4A3122",
  floorTop: "#C89561",
  floor: "#A97950",
  floorSeam: "#79583F",
  floorDark: "#5A3A24",
  flash: "#FFF1D6",
  shadow: "#5A3A24",
  white: "#FFFFFF",
  dust: "#DCC496",
} as const;

/** The chest: the oak bark's wood ramp and gold straps (build-art.ts CLOSEUP_INK's wood). */
export const CHEST_INK: Readonly<Record<string, string>> = {
  e: "#573631",
  d: "#79583F",
  c: "#A97950",
  b: "#C89561",
  a: "#DDB07A",
  G: "#C98A2E",
  Y: "#F4C56A",
  W: "#FFF1C4",
  y: "#9A6A22",
  k: "#2B1A10",
  i: "#2B1A10",
};

// ------------------------------------------------------------------ sprites

/** 22 x 15, the chest shut (also the island's chest on the team's plot). */
export const CHEST_SHUT: readonly string[] = [
  "....eeeeeeeeeeeeee....",
  "..eebbbbbbbbbbbbbbee..",
  ".ebbaaaaaaaaaaaaaabbe.",
  ".ebbbbbbbbbbbbbbbbbbe.",
  "ecGGccccccccccccccGGce",
  "ecGGccccccccccccccGGce",
  "eYYYYYYYYWYYYYYYYYYYYe",
  "ecGGcccccyYYycccccGGce",
  "ecGGcccccYkkYcccccGGce",
  "ecGGcccccYkkYcccccGGce",
  "ecGGddddddyyddddddGGde",
  "ecGGccccccccccccccGGce",
  "ecGGccccccccccccccGGce",
  "eyyyyyyyyyyyyyyyyyyyye",
  ".eeeeeeeeeeeeeeeeeeee.",
];
/** The shut chest's lid: its first 7 rows (it hops on its own while the chest shakes). */
const LID_ROWS = 7;

/**
 * 22 x 7, the lid thrown open behind the chest: its dark inside, the rim, then
 * the open mouth lit in the rarity's light (L). Drawn where the shut lid was.
 */
const LID_OPEN = [
  "..eeeeeeeeeeeeeeeeee..",
  ".edddddddddddddddddde.",
  ".edddddddddddddddddde.",
  "edddddddddddddddddddde",
  "eYYYYYYYYYYYYYYYYYYYYe",
  "eLLLLLLLLLLLLLLLLLLLLe",
  "eLLLLLLLLLLLLLLLLLLLLe",
];

/** The open chest's body: the shut chest's rows below the lid. */
const BODY = CHEST_SHUT.slice(LID_ROWS);

/** A walnut speech bubble with a gold "!", over the chest when it lands: 9 x 12 (o outline, w walnut, l lit lip). */
const BANG = [
  ".ooooooo.",
  "oollllloo",
  "owwwYwwwo",
  "owwYWYwwo",
  "owwYWYwwo",
  "owwYWYwwo",
  "owwwYwwwo",
  "owwwwwwwo",
  "owwwYwwwo",
  "oowwwwwoo",
  ".oooo.oo.",
  "....oo...",
];
const BANG_INK: Readonly<Record<string, string>> = { o: "#2B1A10", w: "#4A3122", l: "#79583F", Y: "#F4C56A", W: "#FFF1C4" };

/** A rarity gem: 7 x 7 (L the rarity's light, R its colour, D its shade, w a white glint). */
const GEM = ["...R...", "..RwR..", ".RLLLR.", "RLLLRRD", ".RLRRD.", "..RRD..", "...D..."];

// ------------------------------------------------------------------ raster

type RGB = readonly [number, number, number];

const rgbCache = new Map<string, RGB>();
function rgb(hex: string): RGB {
  let c = rgbCache.get(hex);
  if (!c) {
    const n = Number.parseInt(hex.slice(1), 16);
    c = [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
    rgbCache.set(hex, c);
  }
  return c;
}

class Raster {
  readonly data: Uint8ClampedArray;
  constructor(readonly w: number, readonly h: number) {
    this.data = new Uint8ClampedArray(w * h * 4);
  }
  px(x: number, y: number, hex: string): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const [r, g, b] = rgb(hex);
    const i = (y * this.w + x) * 4;
    this.data[i] = r;
    this.data[i + 1] = g;
    this.data[i + 2] = b;
    this.data[i + 3] = 255;
  }
  rect(x: number, y: number, w: number, h: number, hex: string): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, hex);
  }
  /** A palette-key sprite; "." and keys missing from the palette are transparent. */
  sprite(rows: readonly string[], palette: Readonly<Record<string, string>>, x: number, y: number): void {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const hex = palette[row[i]];
        if (hex) this.px(x + i, y + j, hex);
      }
    });
  }
  /** A grid of colours (null transparent). */
  grid(cells: readonly (readonly (string | null)[])[], x: number, y: number): void {
    cells.forEach((row, j) => row.forEach((hex, i) => hex && this.px(x + i, y + j, hex)));
  }
}

// ------------------------------------------------------------------ the look as an icon

/** 16 x 16 cells of colour (null transparent). */
export type Icon = (string | null)[][];
export const ICON_SIZE = 16;

function blankIcon(): Icon {
  return Array.from({ length: ICON_SIZE }, () => Array<string | null>(ICON_SIZE).fill(null));
}

/**
 * The look as a 16 x 16 icon in its own colours, lit from the top left like
 * the tree: a leaf (leaf colours), a log's end grain (bark), a five-petal
 * flower (bloom), or the canopy's leaf stamp (shape, in the forest greens).
 * Null for an id the catalog does not have.
 */
export function itemIcon(itemId: string): Icon | null {
  const item = treeItem(itemId);
  if (!item) return null;
  const out = blankIcon();
  const c = item.colors;
  if (item.slot === "leaf" && c) {
    // A leaf from its stem (bottom left) to its tip (top right): its midrib dark, its upper left edge light.
    for (let y = 0; y < ICON_SIZE; y++) {
      for (let x = 0; x < ICON_SIZE; x++) {
        const u = (x - 8.5 - (y - 7)) / Math.SQRT2; // along the leaf
        const v = (x - 8.5 + (y - 7)) / Math.SQRT2; // across it
        const e = (u / 7.4) ** 2 + (v / 3.8) ** 2;
        if (e > 1) continue;
        out[y][x] = Math.abs(v) < 0.55 ? c[0] : e > 0.7 ? (v < 0 ? c[2] : c[0]) : v < -1.4 ? c[2] : c[1];
      }
    }
    for (const [x, y] of [[3, 12], [2, 13], [1, 14]] as const) out[y][x] = c[0];
    return out;
  }
  if (item.slot === "bark" && c) {
    // A log's end: rings from the light heart out to the dark bark, a crack.
    for (let y = 0; y < ICON_SIZE; y++) {
      for (let x = 0; x < ICON_SIZE; x++) {
        const d = Math.hypot(x - 7.5, (y - 7.5) * 1.05);
        if (d > 7.6) continue;
        const ring = d > 6.2 ? c[0] : Math.floor(d) % 2 === 0 ? c[2] : c[1];
        out[y][x] = ring;
      }
    }
    for (let k = 0; k < 5; k++) out[3 + k][8 + (k >> 1)] = c[0];
    return out;
  }
  if (item.slot === "bloom" && c) {
    // Five round petals (petal colour, a highlight each), then the centre.
    for (let p = 0; p < 5; p++) {
      const a = -Math.PI / 2 + (p * 2 * Math.PI) / 5;
      const px = 7.5 + Math.cos(a) * 4.6;
      const py = 7.5 + Math.sin(a) * 4.6;
      for (let y = 0; y < ICON_SIZE; y++) {
        for (let x = 0; x < ICON_SIZE; x++) {
          const d = Math.hypot(x - px, y - py);
          if (d <= 2.75) out[y][x] = d <= 1.1 && x <= px && y <= py ? c[0] : c[2];
        }
      }
    }
    for (let y = 0; y < ICON_SIZE; y++) {
      for (let x = 0; x < ICON_SIZE; x++) if (Math.hypot(x - 7.5, y - 7.5) <= 2.1) out[y][x] = c[1];
    }
    out[6][6] = c[0];
    return out;
  }
  if (item.slot === "shape" && item.stamp) {
    // The canopy's leaf stamp, each cell 3 pixels, centred, in the forest greens.
    const green = treeItem("leaf:forest")?.colors ?? ["#3B6A48", "#55894F", "#8AB65E"];
    const rows = item.stamp;
    const k = Math.max(1, Math.min(3, Math.floor(ICON_SIZE / Math.max(rows.length, ...rows.map((r) => r.length)))));
    const w = Math.max(...rows.map((r) => r.length)) * k;
    const h = rows.length * k;
    const ox = Math.floor((ICON_SIZE - w) / 2);
    const oy = Math.floor((ICON_SIZE - h) / 2);
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== "#") continue;
        for (let dy = 0; dy < k; dy++) {
          for (let dx = 0; dx < k; dx++) {
            out[oy + j * k + dy][ox + i * k + dx] = dx === 0 && dy === 0 ? green[2] : dx === k - 1 || dy === k - 1 ? green[0] : green[1];
          }
        }
      }
    });
    return out;
  }
  return null;
}

// ------------------------------------------------------------------ scene pieces

const FLOOR_Y = 66;
const HOST_X = 4;
const HOST_Y = FLOOR_Y - 31;
const CHEST_X = 50;
const CHEST_Y = FLOOR_Y - CHEST_SHUT.length;
/** Where the look rises from (the chest's mouth). */
const MOUTH = { x: CHEST_X + 11, y: CHEST_Y + 5 };
/** The look's size on screen: the icon at 2x. */
const LOOK_SCALE = 2;
const LOOK = ICON_SIZE * LOOK_SCALE;
/** Where the risen look rests (its top edge). */
const LOOK_TOP = 4;
/** The rarity's gems sit on a walnut plate under the risen look. */
const PLATE_Y = LOOK_TOP + LOOK + 3;

function backdrop(r: Raster, dark: boolean): void {
  r.rect(0, 0, r.w, FLOOR_Y, dark ? INK.stage : INK.wall);
  // A quiet dotted weave on the wall, every 6 pixels.
  for (let y = 4; y < FLOOR_Y - 2; y += 6) {
    for (let x = 4 + (Math.floor(y / 6) % 2) * 3; x < r.w - 3; x += 6) r.px(x, y, dark ? INK.stageDot : INK.wallDot);
  }
  // Planks: a lit top edge, seams every 16 pixels, staggered rows.
  r.rect(0, FLOOR_Y, r.w, 1, INK.floorTop);
  r.rect(0, FLOOR_Y + 1, r.w, r.h - FLOOR_Y - 1, INK.floor);
  r.rect(0, FLOOR_Y + 6, r.w, 1, INK.floorSeam);
  for (let x = 10; x < r.w; x += 16) r.rect(x, FLOOR_Y + 1, 1, 5, INK.floorSeam);
  for (let x = 2; x < r.w; x += 16) r.rect(x, FLOOR_Y + 7, 1, r.h - FLOOR_Y - 7, INK.floorSeam);
  r.rect(0, r.h - 3, r.w, 1, INK.floorDark);
}

/** The card's wooden frame: dark outline, walnut, a lit inner line. */
function frame(r: Raster): void {
  const ring = (k: number, hex: string) => {
    r.rect(k, k, r.w - 2 * k, 1, hex);
    r.rect(k, r.h - 1 - k, r.w - 2 * k, 1, hex);
    r.rect(k, k, 1, r.h - 2 * k, hex);
    r.rect(r.w - 1 - k, k, 1, r.h - 2 * k, hex);
  };
  ring(0, INK.frameDark);
  ring(1, INK.frame);
  ring(2, INK.frameLit);
}

function host(r: Raster, frameName: HostFrame, x = HOST_X, y = HOST_Y): void {
  r.sprite(HOST_GRIDS[frameName], HOST_PALETTE, x, y);
}

/** A flat floor shadow under something w wide. */
function shadow(r: Raster, cx: number, w: number): void {
  r.rect(Math.round(cx - w / 2) + 1, FLOOR_Y, w - 2, 1, INK.shadow);
}

function chestShut(r: Raster, x: number, y: number, lidLift: number, leak: string | null): void {
  r.sprite(BODY, CHEST_INK, x, y + LID_ROWS);
  if (leak && lidLift > 0) {
    // Light the colour of the rarity, leaking out of the lifted lid's seam: more the higher it hops.
    r.rect(x + 1, y + LID_ROWS - lidLift, 20, lidLift, leak);
    for (let i = 3; i < 20; i += 4) r.px(x + i, y + LID_ROWS - lidLift - 1, leak);
  }
  r.sprite(CHEST_SHUT.slice(0, LID_ROWS), CHEST_INK, x, y - lidLift);
}

function chestOpen(r: Raster, x: number, y: number, light: string): void {
  r.sprite(LID_OPEN, { ...CHEST_INK, L: light }, x, y + LID_ROWS - LID_OPEN.length);
  r.sprite(BODY, CHEST_INK, x, y + LID_ROWS);
}

/** How each rarity's sunburst looks: more beams, wider, a second tone for very rare. */
const BURST: Readonly<Record<Rarity, { n: number; half: number; turn: number; alt: boolean }>> = {
  common: { n: 8, half: 0.075, turn: 0.07, alt: false },
  rare: { n: 10, half: 0.095, turn: 0.08, alt: false },
  very_rare: { n: 12, half: 0.12, turn: 0.09, alt: true },
};

/**
 * The sunburst behind the look: solid wedges from (cx, cy), turned by tick,
 * over the stage only (never the floor or the frame), each with a bright core
 * near the middle. Very rare alternates gold and cream wedges. reach: how far
 * the beams have grown (they shoot out on the first frames).
 */
function beams(r: Raster, cx: number, cy: number, rarity: Rarity, tick: number, reach = 200): void {
  const { ray, core } = RARITY_COLORS[rarity];
  const { n, half, turn, alt } = BURST[rarity];
  const step = (2 * Math.PI) / n;
  const spin = tick * turn;
  for (let y = 3; y < FLOOR_Y; y++) {
    for (let x = 3; x < r.w - 3; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      if (d < 5 || d > reach) continue;
      const a = Math.atan2(dy, dx) - spin;
      const k = Math.round(a / step);
      const off = Math.abs(a - k * step);
      if (off > half) continue;
      const odd = alt && ((k % n) + n) % 2 === 1;
      r.px(x, y, off < half * 0.35 && d < 30 ? INK.white : odd ? core : off < half * 0.45 ? core : ray);
    }
  }
}

/** A hard pixel ring (a shockwave) of radius rad, 2 pixels thick. */
function ring(r: Raster, cx: number, cy: number, rad: number, hex: string): void {
  for (let y = Math.floor(cy - rad - 2); y <= cy + rad + 2; y++) {
    for (let x = Math.floor(cx - rad - 2); x <= cx + rad + 2; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d >= rad - 1 && d < rad + 1 && y < FLOOR_Y) r.px(x, y, hex);
    }
  }
}

/** A four-point sparkle: size 0 off, 1 a dot cross, 2 the full star. */
function sparkle(r: Raster, x: number, y: number, size: number, core: string, ray: string): void {
  if (size <= 0) return;
  r.px(x, y, INK.white);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) r.px(x + dx, y + dy, core);
  if (size >= 2) for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]] as const) r.px(x + dx, y + dy, ray);
}

/** Sparkle spots around the risen look's centre, with a phase each. */
const SPARKS: readonly (readonly [number, number, number])[] = [
  [-21, -6, 0], [20, -10, 2], [-19, 10, 4], [22, 8, 1], [-8, -17, 3], [10, -16, 5], [-26, 1, 2], [27, -1, 4],
];

function sparkleSize(tick: number, phase: number): number {
  const s = (tick + phase) % 6;
  return s === 0 ? 1 : s === 1 ? 2 : s === 2 ? 1 : 0;
}

/** Confetti for a very rare: deterministic pieces falling with a flutter. */
const CONFETTI_INK = ["#F2B33D", "#DE796C", "#8EC2EA", "#78B880", "#FFF1D6", "#E1618C"];
function confetti(r: Raster, t: number): void {
  for (let k = 0; k < 34; k++) {
    const x = 4 + ((k * 37) % 88);
    const speed = 2 + (k % 3);
    const y = ((k * 23) % 50) - 34 + t * speed;
    if (y < 3 || y > FLOOR_Y - 2) continue;
    const hex = CONFETTI_INK[k % CONFETTI_INK.length];
    const flat = (t + k) % 2 === 0;
    r.rect(x + (((t + k) >> 1) % 2), y, flat ? 2 : 1, flat ? 1 : 2, hex);
  }
}

/**
 * The look at LOOK_SCALE with a 1 pixel dark outline, so it reads on any beam.
 * flash: drawn as a white silhouette instead (the pop).
 */
function look(r: Raster, icon: Icon, x: number, y: number, flash = false): void {
  const k = LOOK_SCALE;
  const filled = (i: number, j: number) => i >= 0 && j >= 0 && i < ICON_SIZE * k && j < ICON_SIZE * k && icon[Math.floor(j / k)][Math.floor(i / k)] != null;
  for (let j = -1; j <= ICON_SIZE * k; j++) {
    for (let i = -1; i <= ICON_SIZE * k; i++) {
      if (filled(i, j)) r.px(x + i, y + j, flash ? INK.white : icon[Math.floor(j / k)][Math.floor(i / k)]!);
      else if (filled(i - 1, j) || filled(i + 1, j) || filled(i, j - 1) || filled(i, j + 1)) r.px(x + i, y + j, INK.frameDark);
    }
  }
}

/** The walnut plate under the risen look and its gems, the first `shown` of them; the newest pops in white. */
function gems(r: Raster, cx: number, rarity: Rarity, shown: number, popping: boolean): void {
  const { ray, core, deep } = RARITY_COLORS[rarity];
  const total = rarityGems(rarity);
  const w = total * 9 + 3;
  const left = Math.round(cx - w / 2);
  r.rect(left, PLATE_Y, w, 11, INK.frameDark);
  r.rect(left + 1, PLATE_Y + 1, w - 2, 9, INK.frame);
  r.rect(left + 1, PLATE_Y + 1, w - 2, 1, INK.frameLit);
  for (let k = 0; k < total; k++) {
    const gx = left + 3 + k * 9;
    if (k < Math.min(shown, total)) {
      const pop = popping && k === Math.min(shown, total) - 1;
      r.sprite(GEM, pop ? { R: INK.white, L: INK.white, D: core, w: INK.white } : { R: ray, L: core, D: deep, w: INK.white }, gx, PLATE_Y + 2);
    } else {
      r.px(gx + 3, PLATE_Y + 5, INK.frameDark);
    }
  }
}

function dust(r: Raster, cx: number, spread: number): void {
  for (const dx of [-spread, -spread + 2, spread - 2, spread]) r.px(cx + dx, FLOOR_Y - 1 - (Math.abs(dx) === spread ? 0 : 1), INK.dust);
}

function toFrame(r: Raster, ms = TICK_MS): ClipFrame {
  return { rgba: r.data, ms };
}

function fresh(): Raster {
  return new Raster(CLIP_SIZE.w, CLIP_SIZE.h);
}

// ------------------------------------------------------------------ the arrival

/**
 * The arrival (about 2.7 s, then held): P'Seed walks in from the left with the
 * chest held up over its head, tosses it to its spot, the chest lands with a
 * bump and a puff of dust, a "!" bubble pops over it and P'Seed winks, then
 * the chest gives a little hop and sparkles while P'Seed's flame flickers.
 * Plays once and holds.
 */
export function arrivalClip(): Clip {
  const frames: ClipFrame[] = [];
  const walk = [-30, -24, -18, -12, -7, -3, 0, 2, 4];
  const hop = [0, -2, 0, -2, 0, -2, 0, -1, 0];
  const stand = HOST_X + 4;
  walk.forEach((dx, t) => {
    const r = fresh();
    backdrop(r, false);
    const hx = HOST_X + dx;
    const hy = HOST_Y + hop[t];
    shadow(r, hx + 16, 14);
    host(r, t % 2 ? "flick" : "idle", hx, hy);
    // Over the head, item-get style: the chest's bottom on P'Seed's flame tips.
    chestShut(r, hx + 6, hy - CHEST_SHUT.length + 1, 0, null);
    frame(r);
    frames.push(toFrame(r));
  });
  // The toss: from over P'Seed's head, in an arc, to its spot on the floor.
  const fromX = stand + 6;
  const fromY = HOST_Y - CHEST_SHUT.length + 1;
  [0.2, 0.5, 0.8, 1].forEach((p, k) => {
    const r = fresh();
    backdrop(r, false);
    shadow(r, stand + 16, 14);
    host(r, k < 2 ? "talk" : "idle", stand);
    const x = Math.round(fromX + (CHEST_X - fromX) * p);
    const y = Math.round(fromY + (CHEST_Y - fromY) * p - Math.sin(p * Math.PI) * 12);
    if (p > 0.7) shadow(r, CHEST_X + 11, 22);
    chestShut(r, x, y, 0, null);
    frame(r);
    frames.push(toFrame(r));
  });
  // Bump: down a pixel with dust, up a pixel, settled; the "!" pops (big, then its size).
  const settle: { dy: number; dust: number; bang: number; face: HostFrame }[] = [
    { dy: 1, dust: 14, bang: 0, face: "idle" },
    { dy: -1, dust: 16, bang: 0, face: "idle" },
    { dy: 0, dust: 0, bang: 3, face: "wink" },
    { dy: 0, dust: 0, bang: 1, face: "wink" },
    { dy: 0, dust: 0, bang: 1, face: "wink" },
    { dy: 0, dust: 0, bang: 1, face: "idle" },
  ];
  settle.forEach((s) => {
    const r = fresh();
    backdrop(r, false);
    shadow(r, stand + 16, 14);
    host(r, s.face, stand);
    shadow(r, CHEST_X + 11, 22);
    chestShut(r, CHEST_X, CHEST_Y + s.dy, 0, null);
    if (s.dust) dust(r, CHEST_X + 11, s.dust);
    if (s.bang) r.sprite(BANG, BANG_INK, CHEST_X + 7, CHEST_Y - 14 - (s.bang > 1 ? 2 : 0));
    frame(r);
    frames.push(toFrame(r));
  });
  // Waiting: a little hop, a gleam across the lid, two sparkles, P'Seed's flame flickering.
  const waitHop = [0, -2, -1, 0, 0, 0, 0, 0, 0];
  for (let t = 0; t < 9; t++) {
    const r = fresh();
    backdrop(r, false);
    shadow(r, stand + 16, 14);
    host(r, t % 2 ? "flick" : t === 6 ? "blink" : "idle", stand);
    shadow(r, CHEST_X + 11, 22);
    chestShut(r, CHEST_X, CHEST_Y + waitHop[t], 0, null);
    if (t >= 3 && t <= 7) {
      const g = (t - 3) * 5 - 1;
      for (let j = 0; j < 5; j++) r.px(CHEST_X + g + j, CHEST_Y + 1 + j, INK.white);
    }
    sparkle(r, CHEST_X - 3, CHEST_Y + 2, sparkleSize(t, 0), "#FFF1C4", "#F4C56A");
    sparkle(r, CHEST_X + 25, CHEST_Y - 3, sparkleSize(t, 3), "#FFF1C4", "#F4C56A");
    r.sprite(BANG, BANG_INK, CHEST_X + 7, CHEST_Y - 14 + waitHop[t]);
    frame(r);
    frames.push(toFrame(r, t === 8 ? HOLD_MS : TICK_MS));
  }
  return { width: CLIP_SIZE.w, height: CLIP_SIZE.h, frames };
}

// ------------------------------------------------------------------ the reveal

/** Ticks per phase of the reveal; very rare's build-up comes between the shake and the burst. */
export const REVEAL_TICKS = { idle: 3, shake: 8, buildup: 10, burst: 2, rise: 7, hold: 9 } as const;

const SHAKE_X = [1, -1, 1, -1, 0, 1, -1, 1];
const SHAKE_LID = [0, 1, 0, 1, 0, 2, 0, 2];
const BUILD_X = [2, -2, 2, -2, 1, -1, 2, -2, 2, -2];
const BUILD_Y = [0, -1, 0, -2, 0, -1, 0, -3, 0, -3];
const BUILD_LID = [1, 2, 1, 2, 2, 3, 2, 3, 3, 3];
/** The look's climb from the mouth to the top: fast out, a 2 pixel overshoot, then it settles. */
const RISE = [0.3, 0.58, 0.8, 0.94, 1.06, 1.03, 1];

/**
 * The reveal of one look (about 3 s of motion, very rare about 4 s), ending
 * held on the result: the look high over the open chest in the rarity's
 * sunburst, its gems on a plate under it, P'Seed cheering. Throws RangeError
 * for a look the catalog does not have.
 */
export function revealClip(rarity: Rarity, itemId: string): Clip {
  const icon = itemIcon(itemId);
  if (!icon) throw new RangeError(`revealClip: unknown look ${itemId}`);
  const tones = RARITY_COLORS[rarity];
  const frames: ClipFrame[] = [];
  const lookX = MOUTH.x - LOOK / 2;
  const centre = LOOK_TOP + LOOK / 2;
  let spin = 0;

  // Idle: the chest waits; P'Seed's flame flickers.
  for (let t = 0; t < REVEAL_TICKS.idle; t++) {
    const r = fresh();
    backdrop(r, false);
    shadow(r, HOST_X + 16, 14);
    host(r, t % 2 ? "flick" : "idle");
    shadow(r, CHEST_X + 11, 22);
    chestShut(r, CHEST_X, CHEST_Y, 0, null);
    frame(r);
    frames.push(toFrame(r));
  }
  // Shake: side to side, the lid hops and the rarity's light leaks out, a puff on every other bump.
  for (let t = 0; t < REVEAL_TICKS.shake; t++) {
    const r = fresh();
    backdrop(r, false);
    shadow(r, HOST_X + 16, 14);
    host(r, t < 4 ? "talk" : "wink");
    shadow(r, CHEST_X + 11, 22);
    chestShut(r, CHEST_X + SHAKE_X[t], CHEST_Y, SHAKE_LID[t], tones.ray);
    if (t % 2 === 1) dust(r, CHEST_X + 11, 13);
    frame(r);
    frames.push(toFrame(r));
  }
  // Very rare: a longer build-up: harder shakes and hops, gold glints, and the lights go down once.
  if (rarity === "very_rare") {
    for (let t = 0; t < REVEAL_TICKS.buildup; t++) {
      const r = fresh();
      backdrop(r, t >= 5);
      shadow(r, HOST_X + 16, 14);
      host(r, t % 4 === 3 ? "blink" : "wink");
      shadow(r, CHEST_X + 11, 22);
      chestShut(r, CHEST_X + BUILD_X[t], CHEST_Y + BUILD_Y[t], BUILD_LID[t], tones.ray);
      for (const [k, [dx, dy]] of ([[-6, -6], [26, -4], [-4, 10], [27, 9]] as const).entries()) {
        sparkle(r, CHEST_X + dx, CHEST_Y + dy, sparkleSize(t, k * 2), tones.core, tones.ray);
      }
      if (BUILD_Y[t] === 0) dust(r, CHEST_X + 11, 14);
      frame(r);
      frames.push(toFrame(r));
    }
  }
  // Burst: one pale flash with the lid thrown open and a white star at the mouth, then a shockwave.
  {
    const r = fresh();
    r.rect(0, 0, r.w, r.h, INK.flash);
    host(r, "blink");
    chestOpen(r, CHEST_X, CHEST_Y, INK.white);
    for (const [dx, dy] of [[0, -4], [-9, -7], [9, -7], [-14, -1], [14, -1], [0, -14]] as const) {
      sparkle(r, MOUTH.x + dx, MOUTH.y + dy, 2, tones.core, tones.ray);
    }
    frame(r);
    frames.push(toFrame(r));
  }
  {
    const r = fresh();
    backdrop(r, true);
    beams(r, MOUTH.x, MOUTH.y, rarity, spin++, 14);
    ring(r, MOUTH.x, MOUTH.y, 12, tones.core);
    ring(r, MOUTH.x, MOUTH.y, 20, tones.ray);
    host(r, "blink");
    chestOpen(r, CHEST_X, CHEST_Y, tones.core);
    frame(r);
    frames.push(toFrame(r));
  }
  // Rise: the look climbs out of the chest, the sunburst grows and turns behind it, a white pop at the top.
  const startY = MOUTH.y - LOOK / 2;
  for (let t = 0; t < REVEAL_TICKS.rise; t++) {
    const r = fresh();
    backdrop(r, true);
    const y = Math.round(startY + (LOOK_TOP - startY) * RISE[t]);
    beams(r, MOUTH.x, y + LOOK / 2, rarity, spin++, 26 + t * 14);
    // Confetti falls behind P'Seed and the chest, in front of the beams.
    if (rarity === "very_rare") confetti(r, t);
    if (t === 0) ring(r, MOUTH.x, MOUTH.y, 28, tones.ray);
    host(r, t < 2 ? "blink" : "idle");
    chestOpen(r, CHEST_X, CHEST_Y, tones.core);
    look(r, icon, lookX, y, t === 4);
    for (const [dx, dy, phase] of SPARKS.slice(0, 4)) sparkle(r, MOUTH.x + dx, y + LOOK / 2 + dy, sparkleSize(t, phase), tones.core, tones.ray);
    frame(r);
    frames.push(toFrame(r));
  }
  // Hold: the look bobs in its sunburst, the gems pop in one by one, P'Seed cheers with a hop.
  for (let t = 0; t < REVEAL_TICKS.hold; t++) {
    const r = fresh();
    backdrop(r, true);
    const y = LOOK_TOP + (t % 4 < 2 ? 0 : -1);
    beams(r, MOUTH.x, centre, rarity, spin++);
    if (rarity === "very_rare") confetti(r, REVEAL_TICKS.rise + t);
    host(r, "cheer", HOST_X, HOST_Y + (t % 4 === 1 ? -2 : 0));
    chestOpen(r, CHEST_X, CHEST_Y, tones.core);
    look(r, icon, lookX, y);
    for (const [dx, dy, phase] of SPARKS) sparkle(r, MOUTH.x + dx, centre + dy, sparkleSize(t, phase), tones.core, tones.ray);
    const shown = 1 + Math.floor(t / 2);
    gems(r, MOUTH.x, rarity, shown, t % 2 === 0 && shown <= rarityGems(rarity));
    frame(r);
    frames.push(toFrame(r, t === REVEAL_TICKS.hold - 1 ? HOLD_MS : TICK_MS));
  }
  return { width: CLIP_SIZE.w, height: CLIP_SIZE.h, frames };
}

/** A clip's total length in ms, the last frame's hold included. */
export function clipMs(clip: Clip): number {
  return clip.frames.reduce((sum, f) => sum + f.ms, 0);
}
