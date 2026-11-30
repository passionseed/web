/**
 * Draws P'Seed's encounter GIFs with the bot's own encoder, no Discord and no
 * database: the arrival and a reveal per rarity, plus a contact sheet of every
 * frame of each (PNG) for reviewing the motion frame by frame.
 *
 *   pnpm encounter:render                 # to /tmp/island-gacha
 *   pnpm encounter:render -- --out <dir>
 */
import fs from "node:fs";
import path from "node:path";

import { arrivalClip, revealClip, type Clip } from "@/lib/shift-island/encounter-art";
import type { Rarity } from "@/lib/shift-island/encounter";
import { clipGif } from "@/bot/src/quests/island/encounter-gif";
import { encodePng } from "@/bot/src/quests/island/render";

const args = process.argv.slice(2);
const outAt = args.indexOf("--out");
const out = outAt >= 0 && args[outAt + 1] ? args[outAt + 1] : "/tmp/island-gacha";
fs.mkdirSync(out, { recursive: true });

/** Every frame of a clip side by side, 8 per row, 2x, with a 2 px gap. */
function contactSheet(clip: Clip): Buffer {
  const k = 2;
  const per = 8;
  const gap = 2;
  const rows = Math.ceil(clip.frames.length / per);
  const w = per * (clip.width * k + gap) + gap;
  const h = rows * (clip.height * k + gap) + gap;
  const px = new Uint32Array(w * h).fill(0xff202020);
  clip.frames.forEach((f, n) => {
    const src = new Uint32Array(f.rgba.buffer, f.rgba.byteOffset, f.rgba.byteLength / 4);
    const ox = gap + (n % per) * (clip.width * k + gap);
    const oy = gap + Math.floor(n / per) * (clip.height * k + gap);
    for (let y = 0; y < clip.height * k; y++) {
      for (let x = 0; x < clip.width * k; x++) px[(oy + y) * w + ox + x] = src[Math.floor(y / k) * clip.width + Math.floor(x / k)];
    }
  });
  return encodePng(px, w, h);
}

const jobs: [string, Clip][] = [
  ["encounter-arrival", arrivalClip()],
  ["reveal-common", revealClip("common" as Rarity, "leaf:sprout")],
  ["reveal-rare", revealClip("rare" as Rarity, "bloom:lotus")],
  ["reveal-very-rare", revealClip("very_rare" as Rarity, "leaf:flame")],
  ["reveal-rare-shape", revealClip("rare" as Rarity, "shape:heart")],
  ["reveal-common-bark", revealClip("common" as Rarity, "bark:teak")],
];
for (const [name, clip] of jobs) {
  const gif = clipGif(clip);
  const file = path.join(out, `${name}.gif`);
  fs.writeFileSync(file, gif.gif);
  fs.writeFileSync(path.join(out, `${name}-frames.png`), contactSheet(clip));
  const ms = clip.frames.reduce((s, f) => s + f.ms, 0);
  console.log(`${file}  ${gif.width}x${gif.height}  ${gif.frames} frames  ${(gif.gif.length / 1024).toFixed(0)} KB  ${(ms / 1000).toFixed(1)} s`);
}
