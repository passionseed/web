/**
 * pnpm exec tsx scripts/radar-guide/pseed-kit.ts
 *
 * Writes P'Seed's character kit to public/brand/pseed/, from the same 32x32
 * grids the guide and the story reels draw (HOST_GRIDS in pixel-art.ts), so the
 * kit can never drift from what is on screen:
 *
 *   pseed-<frame>.svg      one crisp vector per frame (any size, no blur)
 *   pseed-<frame>.png      512x512 transparent (16x), for posters and decks
 *   pseed-sheet.png        all six frames in a row, transparent, 16x
 *   pseed-card.png         the six frames on the Dusk City plum, labelled
 *                          by position only (no text in the art)
 *   palette.json           grid letter -> colour
 *
 * Deterministic: re-running gives byte-identical files.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp";

import { HOST_GRID, HOST_GRIDS, HOST_PALETTE, STORY_PALETTE, type HostFrame } from "../../components/radar/guide/story/pixel-art";
import { REPO_ROOT, runMain } from "./lib/cli";

const OUT = join(REPO_ROOT, "public/brand/pseed");
const SCALE = 16;
const FRAMES: readonly HostFrame[] = ["idle", "talk", "blink", "flick", "wink", "cheer"];

/** One frame as an SVG of merged horizontal runs, shape-rendering crisp. */
export function frameSvg(frame: HostFrame, cell = 1): string {
  const rows = HOST_GRIDS[frame];
  const rects: string[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      const fill = HOST_PALETTE[ch];
      if (fill) rects.push(`<rect x="${x * cell}" y="${y * cell}" width="${(end - x) * cell}" height="${cell}" fill="${fill}"/>`);
      x = end;
    }
  });
  const w = HOST_GRID.w * cell;
  const h = HOST_GRID.h * cell;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${rects.join("")}</svg>\n`;
}

async function png(svg: string): Promise<Buffer> {
  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}

async function main(): Promise<void> {
  mkdirSync(OUT, { recursive: true });
  const size = HOST_GRID.w * SCALE;

  for (const frame of FRAMES) {
    writeFileSync(join(OUT, `pseed-${frame}.svg`), frameSvg(frame));
    writeFileSync(join(OUT, `pseed-${frame}.png`), await png(frameSvg(frame, SCALE)));
  }

  const sprites = await Promise.all(FRAMES.map((f) => png(frameSvg(f, SCALE))));
  writeFileSync(
    join(OUT, "pseed-sheet.png"),
    await sharp({ create: { width: size * FRAMES.length, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
      .composite(sprites.map((input, i) => ({ input, left: i * size, top: 0 })))
      .png({ compressionLevel: 9 })
      .toBuffer(),
  );

  const pad = 64;
  writeFileSync(
    join(OUT, "pseed-card.png"),
    await sharp({ create: { width: pad + FRAMES.length * (size + pad), height: size + pad * 2, channels: 4, background: STORY_PALETTE.ink } })
      .composite(sprites.map((input, i) => ({ input, left: pad + i * (size + pad), top: pad })))
      .png({ compressionLevel: 9 })
      .toBuffer(),
  );

  writeFileSync(join(OUT, "palette.json"), `${JSON.stringify(HOST_PALETTE, null, 2)}\n`);
  console.log(`wrote ${FRAMES.length * 2 + 3} files to public/brand/pseed/`);
}

runMain(main);
