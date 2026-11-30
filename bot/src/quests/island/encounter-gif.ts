/**
 * P'Seed's encounter as Discord GIFs: the arrival (the chest P'Seed brings)
 * and the reveal of one look, drawn by lib/shift-island/encounter-art.ts, the
 * same clip the island plays on a canvas. Encoded like the island GIF
 * (./gif.ts): the clip's exact palette (pixel art, far under 255 colours),
 * whole-number upscale, and after the first frame only the pixels that
 * changed. Each plays once and holds its last frame (the result), so a client
 * that loops anyway lingers on it. Pure and deterministic; drawn pictures are
 * kept, since there are only a few dozen.
 */
import { GIFEncoder, type Palette } from "gifenc";

import type { Rarity } from "@/lib/shift-island/encounter";
import { arrivalClip, revealClip, type Clip } from "@/lib/shift-island/encounter-art";

/** Screen pixels per clip pixel: 96 x 72 becomes 384 x 288. */
export const ENCOUNTER_SCALE = 4;

export interface EncounterGif {
  gif: Buffer;
  width: number;
  height: number;
  frames: number;
}

function words(clipFrame: Uint8ClampedArray): Uint32Array {
  return new Uint32Array(clipFrame.buffer, clipFrame.byteOffset, clipFrame.byteLength / 4);
}

function upscale(src: Uint32Array, w: number, h: number, k: number): Uint32Array {
  if (k === 1) return src;
  const out = new Uint32Array(w * k * h * k);
  const row = new Uint32Array(w * k);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) row.fill(src[y * w + x], x * k, x * k + k);
    for (let j = 0; j < k; j++) out.set(row, (y * k + j) * w * k);
  }
  return out;
}

/**
 * A clip as a GIF that plays once. Throws RangeError if the clip ever uses
 * more than 255 colours (it is pixel art from fixed palettes: it never has).
 */
export function clipGif(clip: Clip, scale = ENCOUNTER_SCALE): EncounterGif {
  const k = Math.min(Math.max(Math.floor(scale), 1), 6);
  const lookup = new Map<number, number>();
  const palette: Palette = [];
  const frames = clip.frames.map((f) => upscale(words(f.rgba), clip.width, clip.height, k));
  for (const frame of frames) {
    for (let i = 0; i < frame.length; i++) {
      const rgb = frame[i] & 0xffffff;
      if (lookup.has(rgb)) continue;
      if (palette.length === 255) throw new RangeError("clipGif: more than 255 colours");
      lookup.set(rgb, palette.length);
      palette.push([rgb & 0xff, (rgb >>> 8) & 0xff, (rgb >>> 16) & 0xff]);
    }
  }
  const clear = palette.length;
  const width = clip.width * k;
  const height = clip.height * k;
  const gif = GIFEncoder();
  frames.forEach((frame, n) => {
    const prev = n > 0 ? frames[n - 1] : null;
    const index = new Uint8Array(frame.length);
    for (let i = 0; i < frame.length; i++) {
      index[i] = prev && (prev[i] & 0xffffff) === (frame[i] & 0xffffff) ? clear : lookup.get(frame[i] & 0xffffff)!;
    }
    const delay = clip.frames[n].ms;
    // repeat -1: no loop extension, so the GIF plays once and stops on the result.
    if (n === 0) gif.writeFrame(index, width, height, { palette: [...palette, [0, 0, 0]], delay, repeat: -1 });
    else gif.writeFrame(index, width, height, { delay, transparent: true, transparentIndex: clear, dispose: 1 });
  });
  gif.finish();
  return { gif: Buffer.from(gif.bytes()), width, height, frames: frames.length };
}

let arrival: EncounterGif | null = null;
const reveals = new Map<string, EncounterGif>();

/** The arrival GIF: the same for everyone, drawn once. */
export function arrivalGif(): EncounterGif {
  arrival ??= clipGif(arrivalClip());
  return arrival;
}

/** The reveal GIF of one look at its rarity, drawn once per pair. Throws RangeError for an unknown look. */
export function revealGif(rarity: Rarity, itemId: string): EncounterGif {
  const key = `${rarity}|${itemId}`;
  let gif = reveals.get(key);
  if (!gif) {
    gif = clipGif(revealClip(rarity, itemId));
    reveals.set(key, gif);
  }
  return gif;
}
