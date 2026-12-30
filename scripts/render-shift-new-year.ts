/**
 * Draws the New Year night behind SHIFT[4]'s pages, after the round's poster,
 * on the same pixel grid as the other SHIFT posters
 * (components/shift/poster/pixel/pixelKit.ts), one image pixel per grid cell.
 * The page scales them up with `image-rendering: pixelated`, so each file is
 * a few KB and every edge stays a hard step.
 *
 *   pnpm exec tsx scripts/render-shift-new-year.ts
 */
import sharp from "sharp";

import { bigSprite, stars } from "../components/shift/poster/pixel/halloween/halloweenKit";
import {
  PX,
  STUDENT,
  STUDENT_PALETTE,
  bands,
  building,
  glints,
  mix,
  waveBand,
  type Rect,
} from "../components/shift/poster/pixel/pixelKit";

const OUT = "public/shift/new-year";

/** Read off the poster. */
const NY = {
  skyTop: "#0c132e",
  sky: "#19224c",
  haze: "#3d2c5d",
  far: "#29345e",
  mid: "#3a4575",
  midWindow: "#2f3a68",
  near: "#1e2648",
  nearWindow: "#2a3461",
  waterTop: "#3f4f85",
  water: "#2b3a6c",
  waterDeep: "#1c2751",
  wire: "#0a1022",
  yellow: "#ffd46e",
  pink: "#ff5ea2",
  blue: "#7de4ff",
  spark: "#fff4dc",
  floor: "#566391",
  floorTop: "#9292af",
  potDark: "#462c25",
};

const H = 112;
/** Rows from the railing's top to the foot of the picture. */
const RAIL = 24;
const WATER = 78;

const MID = { body: NY.mid, window: NY.midWindow, lit: 0.16 };
const NEAR = { body: NY.near, window: NY.nearWindow, lit: 0.4 };

async function save(name: string, w: number, h: number, rects: Rect[]) {
  const px = Buffer.alloc(w * h * 4);
  for (const [x, y, rw, rh, fill] of rects) {
    const rgb = [1, 3, 5].map((i) => parseInt(fill.slice(i, i + 2), 16));
    for (let cy = Math.max(0, y); cy < Math.min(h, y + rh); cy++) {
      for (let cx = Math.max(0, x); cx < Math.min(w, x + rw); cx++) {
        px.set([...rgb, 255], (cy * w + cx) * 4);
      }
    }
  }
  const info = await sharp(px, { raw: { width: w, height: h, channels: 4 } })
    .png({ palette: true, compressionLevel: 9 })
    .toFile(`${OUT}/${name}.png`);
  console.log(name, `${w}x${h}`, `${info.size} bytes`);
}

function farCity(w: number): Rect[] {
  const tops = [58, 65, 54, 62, 57, 66, 60, 55, 63, 58, 67, 56, 61, 64];
  const out: Rect[] = [];
  for (let x = 0, i = 0; x < w; i++) {
    const bw = 11 + ((i * 7) % 9);
    out.push([x, tops[i % tops.length], bw, WATER, NY.far]);
    x += bw;
  }
  return out;
}

/** A burst: bright heart, a ring, a dotted ring, eight sparks, and the trail it came up on. */
function firework(cx: number, cy: number, color: string): Rect[] {
  const out: Rect[] = [];
  for (let i = 0; i < 6; i++) out.push([cx, cy + 9 + i * 2, 1, 1, mix(color, NY.haze, i / 6)]);
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const d = Math.hypot(dx, dy);
      if ((d > 2.7 && d < 3.6) || (d > 4.7 && d < 5.7 && (dx + dy) % 2 === 0)) out.push([cx + dx, cy + dy, 1, 1, color]);
    }
  }
  for (const [dx, dy] of [[0, -8], [0, 7], [-8, 0], [7, 0], [-6, -6], [5, -6], [-6, 5], [5, 5]]) {
    out.push([cx + dx, cy + dy, 2, 2, NY.spark]);
  }
  out.push([cx - 1, cy - 1, 3, 3, NY.spark]);
  return out;
}

/** String lights hung every `span` cells. */
function lights(w: number, top: number, span: number, from: number): Rect[] {
  const colors = [NY.yellow, NY.pink, NY.blue, PX.accent];
  const sag = (x: number) => {
    const t = ((((x - from) % span) + span) % span) / span;
    return top + Math.round(4 * 9 * t * (1 - t));
  };
  const out: Rect[] = [];
  for (let x = 0; x < w; x++) out.push([x, sag(x), 1, 1, NY.wire]);
  for (let x = 4, i = 0; x < w; x += 9, i++) out.push([x, sag(x) + 1, 2, 2, colors[i % 4]]);
  return out;
}

function city(name: string, w: number, blocks: Rect[], sky: Rect[]) {
  return save(name, w, H, [
    ...bands(0, w, [[0, NY.skyTop], [12, NY.sky], [44, NY.haze], [WATER, NY.haze]]),
    ...stars(2, 40, Math.round(w / 7), w),
    ...farCity(w),
    ...blocks,
    ...bands(0, w, [[WATER, NY.waterTop], [WATER + 6, NY.water], [H - RAIL + 4, NY.waterDeep], [H, NY.waterDeep]]),
    ...glints(WATER + 2, H - 8, Math.round(w / 7), w).map(([x, y, gw, h]): Rect => [x, y, gw, h, "#7c89b8"]),
    ...sky,
  ]);
}

async function main() {
  // Phone: the checklist covers the left half, the student stands right of centre (x = 140).
  const p = 140;
  await city(
    "city-phone",
    280,
    [
      ...building(p + 2, 60, 14, WATER, MID),
      ...building(p + 18, 54, 16, WATER, MID),
      ...building(p + 54, 40, 26, WATER, NEAR),
      ...building(p + 88, 52, 20, WATER, MID),
      ...building(p - 30, 56, 20, WATER, MID),
      ...building(p - 80, 36, 28, WATER, NEAR),
      ...building(p - 120, 50, 24, WATER, MID),
    ],
    [...lights(280, 18, 92, p - 28), ...firework(p + 13, 41, NY.blue), ...firework(p + 60, 40, NY.pink)],
  );
  // Computer: centre is x = 240, the student stands at +62.
  const c = 240;
  await city(
    "city-wide",
    480,
    [
      ...building(c - 18, 62, 16, WATER, MID),
      ...building(c + 8, 54, 14, WATER, MID),
      ...building(c + 32, 58, 16, WATER, MID),
      ...building(c + 82, 56, 18, WATER, MID),
      ...building(c + 106, 34, 24, WATER, NEAR),
      ...building(c + 136, 50, 22, WATER, MID),
      ...building(c + 164, 40, 28, WATER, NEAR),
      ...building(c + 204, 54, 22, WATER, MID),
      ...building(c - 60, 58, 24, WATER, MID),
      ...building(c - 134, 38, 26, WATER, NEAR),
      ...building(c - 164, 52, 22, WATER, MID),
      ...building(c - 206, 42, 30, WATER, NEAR),
    ],
    [
      ...lights(480, 30, 96, c - 38),
      ...firework(c + 24, 52, NY.blue),
      ...firework(c + 100, 50, NY.pink),
    ],
  );

  // The student in a party hat at 3x, standing behind the railing.
  const s = 3;
  const hatRows = 4;
  const HAT = ["....YY......", "....PP......", "...PYYP.....", "...PPPP....."].map((row) => `.${row}`.slice(0, 12));
  const body = (hatRows + STUDENT.length) * s;
  await save("student", 12 * s, body + RAIL - 5, [
    [3 * s, body, 5, RAIL - 5, PX.denim],
    [3 * s + 5, body, 5, RAIL - 5, PX.denim],
    [7 * s - 1, body, 7, RAIL - 5, PX.denim],
    ...bigSprite(HAT, { Y: NY.yellow, P: NY.pink }, 0, 0, s),
    ...bigSprite(STUDENT, STUDENT_PALETTE, 0, hatRows * s, s),
  ]);

  // The fountain firework in its pot, on the railing.
  await save("pot", 14, 19, [
    [8, 0, 1, 1, NY.spark],
    [5, 2, 1, 2, NY.yellow],
    [9, 3, 1, 2, NY.yellow],
    [7, 6, 1, 2, NY.yellow],
    [6, 8, 2, 2, PX.accentLight],
    [2, 10, 10, 1, NY.potDark],
    [0, 11, 14, 3, PX.accent],
    [1, 14, 12, 5, PX.accentDark],
  ]);

  // Railing, balcony floor and the wavy edge of the dark band, as one repeating tile.
  const w = 36;
  const rail: Rect[] = [
    [0, 0, w, 2, PX.accentLight],
    [0, 2, w, 1, PX.accent],
    [0, 3, w, 1, PX.accentDark],
    [0, 16, w, 1, PX.accent],
    [0, 17, w, 1, PX.accentDark],
    [0, 18, w, 1, NY.floorTop],
    [0, 19, w, 5, NY.floor],
    ...waveBand(21, PX.ink, 12, w, RAIL),
  ];
  for (let x = 3; x < w; x += 9) rail.push([x, 4, 2, 12, PX.accent], [x + 2, 4, 1, 12, PX.accentDark]);
  await save("rail", w, RAIL, rail);
}

void main();
