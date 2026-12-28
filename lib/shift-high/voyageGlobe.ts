/**
 * A planet that turns: its ground slides round under a light that stays where it is, so nothing at a stop is a still
 * picture. The ground comes unrolled and grey from scripts/shift-high/render-voyage.py (`spin`); the light, the thin air
 * and the colours are the same sums as there. It draws into a small canvas of its own, which the flight then places.
 */
import type { Stretch } from "./voyageScene";

/** The unrolled ground: this wide and high, with the slopes under it. */
const WIDE = 768;
const HIGH = 384;
const SUN = [-0.62, -0.62, 0.48].map((v) => v / Math.hypot(0.62, 0.62, 0.48));
/** How each body leans, where its picture on the map begins to turn, and its air. SMALL_TURN in render-voyage.py. */
const POSES: Readonly<Record<number, { tilt: number; from: number; air: number }>> = {
  1: { tilt: 0.35, from: 2.6, air: 0.06 },
  2: { tilt: 0.2, from: 0.5, air: 0 },
  3: { tilt: 0.3, from: 2, air: 0.06 },
  4: { tilt: 0.3, from: 0.9, air: 0 },
  5: { tilt: 0.16, from: 0.1, air: 0.06 },
  6: { tilt: 0.3, from: 0.4, air: 0.05 },
  7: { tilt: 0.3, from: 0.4, air: 0.06 },
};
/** Near black to light, at these brightnesses. RAMPS in render-voyage.py. */
const STEPS = [0, 0.18, 0.45, 0.75, 1];
const RAMPS: Readonly<Record<Stretch["id"], readonly string[]>> = {
  cold: ["#07090c", "#171d23", "#4a5963", "#93a2a8", "#d5dbd9"],
  sand: ["#0b0a08", "#25211b", "#6f6657", "#b3a891", "#e4dcc8"],
  amber: ["#0c0805", "#2b1d11", "#7d5730", "#c4965c", "#ecd6ad"],
  rust: ["#0b0504", "#2c110b", "#7e3620", "#c06a42", "#e9bd95"],
  dusk: ["#0a080c", "#211a26", "#5d4c63", "#a591a6", "#e0d3dc"],
};

/** 256 brightnesses as one number each, the way a canvas keeps a pixel. */
function coloursOf(family: Stretch["id"]): Uint32Array {
  const ramp = RAMPS[family].map((hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  return Uint32Array.from({ length: 256 }, (_, i) => {
    const light = i / 255;
    const k = Math.min(3, STEPS.findLastIndex((step) => step <= light));
    const share = (light - STEPS[k]) / (STEPS[k + 1] - STEPS[k]);
    const [r, g, b] = ramp[k].map((v, c) => Math.round(v + (ramp[k + 1][c] - v) * share));
    return ((b << 16) | (g << 8) | r) >>> 0;
  });
}

/** What stays the same for a pixel of the globe however it turns. */
type Pixels = { at: Uint32Array; column: Float32Array; row: Uint32Array; sun: Float32Array; day: Float32Array; slope: Float32Array; air: Float32Array; cover: Uint8Array };
function pixelsOf(n: number, size: number): Pixels {
  const { tilt, from, air } = POSES[n];
  const [cos, sin, radius] = [Math.cos(tilt), Math.sin(tilt), size / 2 - 1];
  const most = size * size;
  const all: Pixels = { at: new Uint32Array(most), column: new Float32Array(most), row: new Uint32Array(most), sun: new Float32Array(most), day: new Float32Array(most), slope: new Float32Array(most), air: new Float32Array(most), cover: new Uint8Array(most) };
  let count = 0;
  for (let i = 0; i < most; i++) {
    let [x, y] = [((i % size) + 0.5 - size / 2) / radius, (Math.floor(i / size) + 0.5 - size / 2) / radius];
    if (n === 4) {
      // A battered rock, not a ball.
      const a = Math.atan2(y, x);
      const k = 1 - 0.1 * (1 + Math.sin(a * 2 + 0.7)) - 0.05 * Math.sin(a * 3 + 2) - 0.025 * Math.sin(a * 7);
      [x, y] = [x / k, y / k];
    }
    const far = Math.hypot(x, y);
    const cover = clamp((1 - far) * radius + 0.5);
    if (cover === 0) continue;
    const z = Math.sqrt(Math.max(0, 1 - far * far));
    const [up, on] = [y * cos - z * sin, y * sin + z * cos];
    const flat = x * SUN[0] + y * SUN[1] + z * SUN[2];
    all.at[count] = i;
    all.column[count] = ((Math.atan2(x, on) + from) / (Math.PI * 2)) * WIDE;
    all.row[count] = Math.min(HIGH - 1, clamp(Math.asin(Math.min(1, Math.max(-1, up))) / Math.PI + 0.5) * HIGH);
    all.sun[count] = flat;
    all.day[count] = clamp(flat * 3.2 + 0.25);
    all.slope[count] = clamp(z * 2.2) * 2;
    all.air[count] = 0.006 + air * Math.exp(-z * z * 26) * clamp(flat + 0.35);
    all.cover[count] = cover * 255;
    count += 1;
  }
  all.at = all.at.slice(0, count);
  return all;
}
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** The ground of one planet as numbers. Null when the browser will not tell. */
function groundOf(image: HTMLImageElement): Uint8Array | null {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [WIDE, HIGH * 2];
  const draw = canvas.getContext("2d", { willReadFrequently: true });
  draw?.drawImage(image, 0, 0, WIDE, HIGH * 2);
  const data = draw?.getImageData(0, 0, WIDE, HIGH * 2)?.data;
  return data ? Uint8Array.from({ length: WIDE * HIGH * 2 }, (_, i) => data[i * 4]) : null;
}

/** Pixels across: enough for a planet at a stop, and fewer for one far off. */
const LARGE = 232;
const SMALL = 104;

export type Globe = (/** How far it has turned, in radians. */ turned: number, /** Its radius on the screen, in pixels. */ radius: number) => HTMLCanvasElement;

export function globeOf(n: number, image: HTMLImageElement, family: Stretch["id"]): Globe | null {
  const ground = groundOf(image);
  if (!ground) return null;
  const colours = coloursOf(family);
  const made = new Map<number, { canvas: HTMLCanvasElement; draw: CanvasRenderingContext2D; data: ImageData; pixels: Pixels; turned: number }>();
  const sized = (size: number) => {
    const had = made.get(size);
    if (had) return had;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const draw = canvas.getContext("2d")!;
    const one = { canvas, draw, data: draw.createImageData(size, size), pixels: pixelsOf(n, size), turned: NaN };
    made.set(size, one);
    return one;
  };
  return (turned, radius) => {
    const one = sized(radius > 44 ? LARGE : SMALL);
    // Less than a fifth of a point of the ground: nobody can see that.
    if (Math.abs(turned - one.turned) < (0.2 / WIDE) * Math.PI * 2) return one.canvas;
    one.turned = turned;
    const { at, column, row, sun, day, slope, air, cover } = one.pixels;
    const out = new Uint32Array(one.data.data.buffer);
    const shift = ((((turned / (Math.PI * 2)) * WIDE) % WIDE) + WIDE) % WIDE;
    for (let i = 0; i < at.length; i++) {
      let u = column[i] + shift;
      if (u >= WIDE) u -= WIDE;
      if (u < 0) u += WIDE;
      const left = u | 0;
      const share = u - left;
      const line = row[i] * WIDE;
      const [a, b] = [line + left, line + (left + 1 === WIDE ? 0 : left + 1)];
      const bright = (ground[a] + (ground[b] - ground[a]) * share) / 255;
      const under = WIDE * HIGH;
      const steep = (ground[under + a] + (ground[under + b] - ground[under + a]) * share) / 255 - 0.5;
      const lit = sun[i] - steep * slope[i];
      const light = lit > 0 ? bright * lit * day[i] + air[i] : air[i];
      out[at[i]] = colours[light >= 1 ? 255 : (light * 255) | 0] | (cover[i] << 24);
    }
    one.draw.putImageData(one.data, 0, 0);
    return one.canvas;
  };
}
