/**
 * pnpm exec tsx scripts/rfw/pseed-outfits.ts [--preview <dir>]
 *
 * Writes P'Seed's outfit sprites to public/brand/pseed/outfits/, from the
 * overlays in components/request-for-winners/rocket/pseedOutfits.ts painted on
 * the unchanged HOST_GRIDS frames:
 *
 *   pseed-<outfit>-sheet.png   the six frames in a row, transparent, 512 px
 *                              each (same layout as ../pseed-sheet.png)
 *   pseed-<outfit>-idle.png    the idle frame, 512x512, transparent
 *   lineup.png                 every outfit's idle frame (host first) on the
 *                              Dusk City plum, 4x, for review
 *
 * Before writing, it checks that every overlay is 32x32, uses only its own
 * letters (never the host's, except the outline K), and never touches a cell
 * that changes between frames, so the outfits stay aligned and the mouth flap
 * never jumps.
 *
 * --preview <dir> also writes, per outfit, all six frames on the plum at 1x,
 * 4x and 16x, for checking by eye. Deterministic: re-running gives
 * byte-identical files.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import sharp from "sharp";

import {
  HOST_GRID,
  HOST_GRIDS,
  HOST_PALETTE,
  STORY_PALETTE,
  gridSize,
  type PixelGrid,
  type PixelPalette,
} from "../../components/radar/guide/story/pixel-art";
import {
  OUTFIT_CLEAR,
  OUTFIT_KEEP,
  PSEED_OUTFITS,
  PSEED_OUTFIT_IDS,
  PSEED_SHEET_FRAMES,
  pseedOutfitGrid,
  pseedOutfitPalette,
  type PSeedOutfitId,
} from "../../components/request-for-winners/rocket/pseedOutfits";
import { REPO_ROOT, fail, runMain } from "../radar-guide/lib/cli";

const OUT = join(REPO_ROOT, "public/brand/pseed/outfits");
const SCALE = 16;
const LINEUP_SCALE = 4;
const PLUM = STORY_PALETTE.ink;

/** One grid as an SVG of merged horizontal runs, shape-rendering crisp (as pseed-kit.ts). */
function gridSvg(rows: PixelGrid, palette: PixelPalette, cell: number): string {
  const rects: string[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      const fill = palette[ch];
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

function sprite(outfit: PSeedOutfitId, frame: (typeof PSEED_SHEET_FRAMES)[number], cell: number): Promise<Buffer> {
  return png(gridSvg(pseedOutfitGrid(outfit, frame), pseedOutfitPalette(outfit), cell));
}

/** Sprites in a row on `background` (transparent if omitted), `pad` px around and between. */
async function strip(sprites: Buffer[], size: number, pad: number, background?: string): Promise<Buffer> {
  return sharp({
    create: {
      width: pad + sprites.length * (size + pad),
      height: size + pad * 2,
      channels: 4,
      background: background ?? { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(sprites.map((input, i) => ({ input, left: pad + i * (size + pad), top: pad })))
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** Cells that differ between any two host frames: eyes, mouth and flame tips. */
function animatedCells(): Set<string> {
  const frames = PSEED_SHEET_FRAMES.map((f) => HOST_GRIDS[f]);
  const cells = new Set<string>();
  frames[0].forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (frames.some((f) => f[y][x] !== row[x])) cells.add(`${x},${y}`);
    }
  });
  return cells;
}

function checkOutfits(): void {
  const animated = animatedCells();
  const hostLetters = new Set(Object.keys(HOST_PALETTE));
  for (const id of PSEED_OUTFIT_IDS) {
    const { parts, palette } = PSEED_OUTFITS[id];
    for (const letter of Object.keys(palette)) {
      if (hostLetters.has(letter)) fail(`${id}: palette letter "${letter}" is already a host colour`);
    }
    parts.forEach((part, p) => {
      const { w, h } = gridSize(part);
      if (w !== HOST_GRID.w || h !== HOST_GRID.h) fail(`${id}: overlay ${p} is ${w}x${h}, not 32x32`);
      part.forEach((row, y) => {
        Array.from(row).forEach((ch, x) => {
          if (ch === OUTFIT_KEEP) return;
          if (animated.has(`${x},${y}`)) fail(`${id}: overlay ${p} paints (${x},${y}), which changes between frames`);
          if (ch !== OUTFIT_CLEAR && ch !== "K" && !palette[ch]) fail(`${id}: overlay ${p} uses "${ch}" with no colour`);
        });
      });
    });
  }
}

function previewDir(): string | undefined {
  const i = process.argv.indexOf("--preview");
  if (i === -1) return undefined;
  const dir = process.argv[i + 1];
  if (!dir) fail("--preview needs a directory");
  return dir;
}

async function main(): Promise<void> {
  checkOutfits();
  mkdirSync(OUT, { recursive: true });
  const size = HOST_GRID.w * SCALE;
  const outfits = PSEED_OUTFIT_IDS.filter((id) => id !== "host");

  for (const id of outfits) {
    const frames = await Promise.all(PSEED_SHEET_FRAMES.map((f) => sprite(id, f, SCALE)));
    writeFileSync(join(OUT, `pseed-${id}-sheet.png`), await strip(frames, size, 0));
    writeFileSync(join(OUT, `pseed-${id}-idle.png`), frames[0]);
  }

  const lineupSize = HOST_GRID.w * LINEUP_SCALE;
  const idles = await Promise.all(PSEED_OUTFIT_IDS.map((id) => sprite(id, "idle", LINEUP_SCALE)));
  writeFileSync(join(OUT, "lineup.png"), await strip(idles, lineupSize, 32, PLUM));
  console.log(`wrote ${outfits.length * 2 + 1} files to public/brand/pseed/outfits/`);

  const preview = previewDir();
  if (!preview) return;
  mkdirSync(preview, { recursive: true });
  for (const id of PSEED_OUTFIT_IDS) {
    for (const scale of [1, 4, 16]) {
      const frames = await Promise.all(PSEED_SHEET_FRAMES.map((f) => sprite(id, f, scale)));
      writeFileSync(join(preview, `${id}-${scale}x.png`), await strip(frames, HOST_GRID.w * scale, Math.max(4, scale * 2), PLUM));
    }
  }
  console.log(`wrote previews to ${preview}`);
}

runMain(main);
