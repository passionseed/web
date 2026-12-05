/**
 * The leaderboard panel under the nightly island GIF: SHIFT Island's cozy
 * wood-and-parchment look (components/shift/island/island.module.css, the
 * --cz-* set), drawn as pixels so it sits in the GIF's palette.
 *
 *   two plaques: tests with real people (and today's +), teams checked in
 *   the element race: five rows ranked by level, flag, name, bar, level, teams
 *   the top plots: up to three plot numbers with the most tests
 *
 * Numbers are SHIFT's pixel digits. The only text is the fixed Thai labels the
 * caller passes in (copy/schedule.ts SCHEDULE.board): no project or person names,
 * which stay in the Discord message text. Thai is drawn with @napi-rs/canvas
 * and snapped to two ink levels, so the panel adds a few colours, not hundreds.
 */
import { createRequire } from "node:module";
import path from "node:path";

import { digitsSize, drawDigits } from "../../../lib/elemental/island/pixelFont";
import { SECTOR_ORDER, type SectorElement } from "../../../lib/elemental/island/sectors";
import { bitmap, hexRgba, Surface, type RGBA } from "../../../lib/elemental/island/surface";
import { ELEMENT_COLOURS, flagSprite } from "../../assets/elemental/sprites";

/** The fixed Thai labels (copy/schedule.ts SCHEDULE.board). */
export interface BoardLabels {
  tests: string;
  today: string;
  checkedIn: string;
  /** "of {n} teams" after the checked-in number. */
  ofTeams: (n: number) => string;
  race: string;
  element: Record<SectorElement, string>;
  /** "{n} teams" on an element's row. */
  teams: (n: number) => string;
  top: string;
  /** "plot" before a plot number. */
  plot: string;
  /** Shown under `top` while no plot has a test yet. */
  topEmpty: string;
}

export interface BoardProps {
  labels: BoardLabels;
  helped: number;
  helpedToday: number;
  checkedIn: number;
  teamsTotal: number;
  /** Level per element (counted tests); missing is 0. */
  levels: Partial<Record<SectorElement, number>>;
  /** Live teams per element; missing is 0. */
  teams: Partial<Record<SectorElement, number>>;
  /** Plots by tests, any order; the board keeps the top three with at least one test. */
  plots: readonly { slot: number; element: SectorElement; counted: number }[];
}

const C = {
  outline: hexRgba("#2b1a10")!,
  groove: hexRgba("#3a2416")!,
  woodDk: hexRgba("#5a3a24")!,
  wood: hexRgba("#79583f")!,
  woodMid: hexRgba("#a97950")!,
  woodHi: hexRgba("#c89561")!,
  paper: hexRgba("#e8d4a8")!,
  paperHi: hexRgba("#f2e4c2")!,
  paperLo: hexRgba("#dcc496")!,
  paperEdge: hexRgba("#c4a878")!,
  ink: hexRgba("#3a2414")!,
  inkSoft: hexRgba("#6a4629")!,
  heading: hexRgba("#5a3a24")!,
  leaf: hexRgba("#2f5a3c")!,
  lamp: hexRgba("#f4c56a")!,
  brass: hexRgba("#9a6a2c")!,
} as const satisfies Record<string, RGBA>;

/** Biggest number drawn; more shows as this. */
const MAX_SHOWN = 99_999;
const shown = (n: number) => Math.min(Math.max(Math.floor(Number.isFinite(n) ? n : 0), 0), MAX_SHOWN);

export const FONT = "Elemental Board Thai";
type CanvasModule = typeof import("@napi-rs/canvas");
let canvasModule: CanvasModule | null = null;

/**
 * @napi-rs/canvas, loaded on first use and not at import: a native module the
 * image failed to install throws here, inside the caller's try (the card falls
 * back to the still pixel card), instead of stopping the bot at startup.
 */
export function canvasLib(): CanvasModule {
  if (canvasModule) return canvasModule;
  const lib = createRequire(path.join(process.cwd(), "package.json"))("@napi-rs/canvas") as CanvasModule;
  const dir = path.join(process.cwd(), "lib/shift-round/certificate/fonts");
  for (const file of ["BaiJamjuree-Medium.ttf", "BaiJamjuree-Bold.ttf"]) {
    if (!lib.GlobalFonts.registerFromPath(path.join(dir, file), FONT)) throw new Error(`font_register_failed:${file}`);
  }
  canvasModule = lib;
  return lib;
}

interface TextOp {
  text: string;
  x: number;
  /** Baseline. */
  y: number;
  size: number;
  bold?: boolean;
  colour: RGBA;
  align?: "left" | "right";
  maxWidth?: number;
}

/**
 * Draws the text ops onto the surface: rendered once on a canvas, then each
 * pixel's coverage snapped to none, half or full ink, so the anti-aliased Thai
 * adds one blend per ink and keeps the GIF's exact palette.
 */
function drawTexts(surface: Surface, ops: readonly TextOp[]): void {
  if (!ops.length) return;
  const canvas = canvasLib().createCanvas(surface.width, surface.height);
  const ctx = canvas.getContext("2d");
  ctx.textBaseline = "alphabetic";
  for (const op of ops) {
    ctx.font = `${op.bold ? 700 : 500} ${op.size}px "${FONT}"`;
    ctx.textAlign = op.align ?? "left";
    ctx.fillStyle = `rgb(${op.colour[0]},${op.colour[1]},${op.colour[2]})`;
    let text = op.text;
    if (op.maxWidth) while (text.length > 1 && ctx.measureText(text).width > op.maxWidth) text = `${text.slice(0, -2)}…`;
    ctx.fillText(text, op.x, op.y);
  }
  const { data } = ctx.getImageData(0, 0, surface.width, surface.height);
  for (let k = 0; k < data.length; k += 4) {
    const a = data[k + 3];
    if (a < 72) continue;
    const ink: RGBA = [data[k], data[k + 1], data[k + 2], a < 176 ? 128 : 255];
    const n = k / 4;
    surface.pixel(n % surface.width, Math.floor(n / surface.width), ink);
  }
}

/** A sprite at an integer upscale. */
function spriteAt(surface: Surface, name: string, x: number, y: number, k: number): void {
  const b = bitmap(name);
  for (let j = 0; j < b.h; j++) {
    for (let i = 0; i < b.w; i++) {
      const v = b.px[j * b.w + i];
      if (v === 0) continue;
      for (let dy = 0; dy < k; dy++) {
        const row = (y + j * k + dy) * surface.width;
        for (let dx = 0; dx < k; dx++) {
          const tx = x + i * k + dx;
          if (tx >= 0 && tx < surface.width && y + j * k + dy >= 0 && y + j * k + dy < surface.height) surface.px[row + tx] = v;
        }
      }
    }
  }
}

/** The walnut frame round the paper: outline, lit top and left, two wood bands, a groove, brass nails. */
function frame(s: Surface, x: number, y: number, w: number, h: number): { x: number; y: number; w: number; h: number } {
  const P = 4;
  s.rect(x + P, y, w - 2 * P, h, C.outline);
  s.rect(x, y + P, w, h - 2 * P, C.outline);
  s.rect(x + P, y + P, w - 2 * P, h - 2 * P, C.woodMid);
  s.rect(x + P, y + P, w - 2 * P, P, C.woodHi);
  s.rect(x + P, y + P, P, h - 2 * P, C.woodHi);
  s.rect(x + P, y + h - 2 * P, w - 2 * P, P, C.woodDk);
  s.rect(x + w - 2 * P, y + P, P, h - 2 * P, C.woodDk);
  s.rect(x + 3 * P, y + 3 * P, w - 6 * P, h - 6 * P, C.groove);
  for (const [nx, ny] of [
    [x + 2 * P, y + 2 * P],
    [x + w - 3 * P, y + 2 * P],
    [x + 2 * P, y + h - 3 * P],
    [x + w - 3 * P, y + h - 3 * P],
  ]) {
    s.rect(nx, ny, P, P, C.lamp);
  }
  const inner = { x: x + 4 * P, y: y + 4 * P, w: w - 8 * P, h: h - 8 * P };
  s.rect(inner.x, inner.y, inner.w, inner.h, C.paper);
  // Paper grain: a sparse, fixed speckle (deterministic).
  for (let j = 0; j < inner.h; j += 6) {
    for (let i = (j * 7) % 22; i < inner.w; i += 22) s.rect(inner.x + i, inner.y + j, 2, 2, (i + j) % 4 === 0 ? C.paperHi : C.paperLo);
  }
  return inner;
}

/** An inset paper well (bars, plaques). */
function well(s: Surface, x: number, y: number, w: number, h: number, fill: RGBA = C.paperLo): void {
  s.rect(x, y, w, h, C.paperEdge);
  s.rect(x + 2, y + 2, w - 4, h - 4, fill);
  s.rect(x + 2, y + 2, w - 4, 2, C.inkSoft);
}

export const BOARD_HEIGHT = 600;

/** The panel's pixels, `width` wide and BOARD_HEIGHT tall. Pure for the same props. */
export function drawBoard(props: BoardProps, width: number): Surface {
  const s = new Surface(width, BOARD_HEIGHT);
  s.rect(0, 0, width, BOARD_HEIGHT, C.groove);
  const inner = frame(s, 12, 8, width - 24, BOARD_HEIGHT - 20);
  const L = props.labels;
  const texts: TextOp[] = [];
  const pad = 24;
  const left = inner.x + pad;
  const right = inner.x + inner.w - pad;

  // ---- Plaques: tests and check-ins ----
  const plaqueY = inner.y + 18;
  const plaqueH = 104;
  const half = Math.floor((right - left - 16) / 2);
  const plaques: { x: number; icon: string; value: number; label: string; sub: string; subColour: RGBA }[] = [
    { x: left, icon: "visitor", value: shown(props.helped), label: L.tests, sub: `+${shown(props.helpedToday)} ${L.today}`, subColour: C.leaf },
    { x: left + half + 16, icon: "lantern", value: shown(props.checkedIn), label: L.checkedIn, sub: L.ofTeams(shown(props.teamsTotal)), subColour: C.inkSoft },
  ];
  for (const p of plaques) {
    well(s, p.x, plaqueY, half, plaqueH, C.paperHi);
    const icon = bitmap(p.icon);
    const k = 5;
    spriteAt(s, p.icon, p.x + 18, plaqueY + Math.floor((plaqueH - icon.h * k) / 2), k);
    const tx = p.x + 18 + icon.w * k + 16;
    drawDigits(s, p.value, tx, plaqueY + 18, 7, C.ink);
    const dw = digitsSize(p.value, 7).w;
    texts.push({ text: p.sub, x: tx + dw + 12, y: plaqueY + 50, size: 24, bold: true, colour: p.subColour, maxWidth: p.x + half - (tx + dw + 12) - 10 });
    texts.push({ text: p.label, x: tx, y: plaqueY + 88, size: 24, colour: C.inkSoft, maxWidth: p.x + half - tx - 10 });
  }

  // ---- Element race ----
  let y = plaqueY + plaqueH + 46;
  texts.push({ text: L.race, x: left, y, size: 28, bold: true, colour: C.heading });
  y += 14;
  const ranked = [...SECTOR_ORDER].sort((a, b) => (props.levels[b] ?? 0) - (props.levels[a] ?? 0) || SECTOR_ORDER.indexOf(a) - SECTOR_ORDER.indexOf(b));
  const top = Math.max(...ranked.map((e) => props.levels[e] ?? 0), 0);
  const rowH = 50;
  const nameX = left + 30 + 18 + 14;
  const barX = nameX + 96;
  const levelW = digitsSize(MAX_SHOWN, 4).w;
  const teamsW = 92;
  const barW = right - teamsW - levelW - 16 - barX;
  ranked.forEach((e, i) => {
    const ry = y + i * rowH;
    const level = shown(props.levels[e] ?? 0);
    if (i === 0 && level > 0) s.rect(left - 8, ry, right - left + 16, rowH - 4, C.paperHi);
    drawDigits(s, i + 1, left, ry + 15, 4, i === 0 && level > 0 ? C.brass : C.inkSoft);
    spriteAt(s, flagSprite(e), left + 26, ry + 6, 2);
    texts.push({ text: L.element[e], x: nameX, y: ry + 33, size: 26, bold: true, colour: C.ink });
    well(s, barX, ry + 12, barW, 22);
    const fill = top > 0 ? Math.round(((barW - 4) * level) / top) : 0;
    if (fill > 0) {
      const cloth = hexRgba(ELEMENT_COLOURS[e].cloth)!;
      const mark = hexRgba(ELEMENT_COLOURS[e].mark)!;
      s.rect(barX + 2, ry + 14, fill, 18, cloth);
      s.rect(barX + 2, ry + 28, fill, 4, mark);
    }
    drawDigits(s, level, right - teamsW - digitsSize(level, 4).w, ry + 13, 4, C.ink);
    texts.push({ text: L.teams(shown(props.teams[e] ?? 0)), x: right, y: ry + 32, size: 22, colour: C.inkSoft, align: "right" });
  });

  // ---- Top plots ----
  y += SECTOR_ORDER.length * rowH + 34;
  texts.push({ text: L.top, x: left, y, size: 28, bold: true, colour: C.heading });
  y += 14;
  const best = props.plots
    .filter((p) => p.counted > 0)
    .sort((a, b) => b.counted - a.counted || a.slot - b.slot)
    .slice(0, 3);
  if (!best.length) {
    texts.push({ text: L.topEmpty, x: left, y: y + 34, size: 24, colour: C.inkSoft, maxWidth: right - left });
  } else {
    const colW = Math.floor((right - left) / 3);
    best.forEach((p, i) => {
      const x = left + i * colW;
      well(s, x, y, colW - 12, 56, i === 0 ? C.paperHi : C.paperLo);
      drawDigits(s, i + 1, x + 12, y + 18, 4, i === 0 ? C.brass : C.inkSoft);
      spriteAt(s, flagSprite(p.element), x + 36, y + 12, 2);
      texts.push({ text: L.plot, x: x + 64, y: y + 37, size: 22, colour: C.inkSoft });
      drawDigits(s, shown(p.slot), x + 122, y + 18, 4, C.ink);
      const n = shown(p.counted);
      drawDigits(s, n, x + colW - 24 - digitsSize(n, 4).w, y + 18, 4, C.leaf);
    });
  }

  drawTexts(s, texts);
  return s;
}
