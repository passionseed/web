/**
 * Team names on the Elemental island, where the plot numbers were (Big,
 * 2026-12-05: "แปลง numbers just put team name bro").
 *
 * The name is the team's project name (elemental_teams.project_name, 3 to 60
 * characters, filtered by SQL's elemental__project_name and the bot's PII
 * check): never a person's name. A plot with no team name keeps its number.
 *
 * Thai needs real shaping (stacked tone marks, upper and lower vowels), so the
 * text is drawn by a 2D canvas the caller hands in (@napi-rs/canvas: the bot's
 * canvasLib(), the web's picture.ts), in Bai Jamjuree Bold. Without one the
 * picture keeps its pixel numbers. Nothing here imports the canvas: the bot
 * image and the web route each load their own.
 *
 * The label: SHIFT's dark tag box with white text, its top edge on the soil
 * line like the number tag, one line of 12 px (19 px tall, so it stays clear
 * of the canopies of the plots on the row below: two lines covered them), as
 * wide as the gap to the nearest plot on the same row allows (60 px
 * landscape, 76 px portrait), so labels never touch each other; where the
 * neighbours leave more room (overlays.ts labelRooms: no label beside it on
 * the same line, no canopy in the way) the label grows up to LABEL_ROOM_MAX,
 * so most names read whole. A name still too wide is never squeezed
 * (condensed Thai is hard to read): it is cut after its last whole word that
 * fits (Thai word breaks from Intl.Segmenter), then "…". Only
 * a first word too long on its own is cut between graphemes, so a tone mark
 * never leaves its consonant. The text's coverage is
 * snapped to two ink levels, as on the leaderboard, so the GIFs keep their
 * palette. Pure for the same canvas and fonts.
 */
import type { SceneRect } from "../../../bot/src/quests/island/scene";

import type { Orientation } from "./layout";
import type { RGBA, Surface } from "./surface";

/** The 2D context calls the labels use (the @napi-rs/canvas and DOM contexts both have them). */
export interface LabelContext {
  font: string;
  textAlign: string;
  textBaseline: string;
  fillStyle: unknown;
  measureText(text: string): { width: number };
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
  getImageData(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray };
}

/** A canvas maker and the registered font family to draw names in (bold, 700). */
export interface NameFont {
  createCanvas(width: number, height: number): { getContext(kind: "2d"): unknown };
  family: string;
}

/** A name fitted to its label: the lines as drawn and the label's size. */
export interface FittedName {
  lines: string[];
  w: number;
  h: number;
  /** Ink per label pixel, row-major w x h: 0 none, 1 half, 2 full. */
  ink: Uint8Array;
}

/** Text size and line step in px. */
export const NAME_FONT_PX = 12;
const LINE_STEP = 13;
const PAD_X = 3;
const PAD_Y = 3;
export const MAX_NAME_LINES = 1;
/** Space kept between two labels on the same row. */
const LABEL_GAP = 4;
/** Nearest plots whose labels share a line (country.ts spotsClash): 64 px apart landscape, 80 px portrait. */
const ROW_PITCH: Record<Orientation, number> = { landscape: 64, portrait: 80 };

/** The label width every plot can count on in this orientation (its nearest possible neighbour's label). */
export function maxLabelWidth(orientation: Orientation): number {
  return ROW_PITCH[orientation] - LABEL_GAP;
}

/** The widest a label grows where its neighbours leave room. */
export const LABEL_ROOM_MAX = 124;
/** The space kept between two labels, and between a label and a tree. */
export const LABEL_SPACING = LABEL_GAP;

export const NAME_FILL: RGBA = [24, 28, 38, 230];
export const NAME_INK: RGBA = [255, 255, 255, 255];
const ELLIPSIS = "…";
/** Longest name read (SQL's elemental__project_name cap). */
const MAX_NAME_CHARS = 60;

/** A team name as drawn: a string with control characters and runs of spaces collapsed; empty is null. */
export function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return null;
  const chars = graphemes(text);
  return chars.length > MAX_NAME_CHARS ? chars.slice(0, MAX_NAME_CHARS).join("").trim() : text;
}

const graphemeSegmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("th", { granularity: "grapheme" }) : null;
const wordSegmenter = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("th", { granularity: "word" }) : null;

function graphemes(text: string): string[] {
  return graphemeSegmenter ? [...graphemeSegmenter.segment(text)].map((s) => s.segment) : Array.from(text);
}

/** Pieces a line may break between: words (Thai included), each with its trailing space. */
function words(text: string): string[] {
  if (!wordSegmenter) return text.split(/(?<= )/);
  const out: string[] = [];
  for (const { segment } of wordSegmenter.segment(text)) {
    if (/^\s+$/.test(segment) && out.length) out[out.length - 1] += segment;
    else out.push(segment);
  }
  return out;
}

/** The longest run of `pieces` from the start that fits `max` px, at least one grapheme. */
function takeFitting(pieces: string[], max: number, width: (t: string) => number): number {
  let n = 0;
  while (n < pieces.length && width(pieces.slice(0, n + 1).join("").trimEnd()) <= max) n++;
  return n;
}

/**
 * `text` cut to fit `max` px with an ellipsis: after the last whole word that
 * fits, or between graphemes when not
 * even the first word fits.
 */
export function ellipsize(text: string, max: number, width: (t: string) => number): string {
  const w = words(text);
  let n = 0;
  while (n < w.length && width(w.slice(0, n + 1).join("").trimEnd() + ELLIPSIS) <= max) n++;
  if (n > 0) return w.slice(0, n).join("").trimEnd() + ELLIPSIS;
  const g = graphemes(text);
  let m = g.length;
  while (m > 1 && width(g.slice(0, m).join("").trimEnd() + ELLIPSIS) > max) m--;
  return g.slice(0, m).join("").trimEnd() + ELLIPSIS;
}

/** Lines for `text` in at most MAX_NAME_LINES of `max` px; the last line ellipsized when the name runs on. */
export function breakName(text: string, max: number, width: (t: string) => number): string[] {
  const lines: string[] = [];
  let rest = text;
  while (rest && lines.length < MAX_NAME_LINES) {
    if (width(rest) <= max) {
      lines.push(rest);
      rest = "";
      break;
    }
    if (lines.length === MAX_NAME_LINES - 1) {
      lines.push(ellipsize(rest, max, width));
      rest = "";
      break;
    }
    const w = words(rest);
    let n = takeFitting(w, max, width);
    let line: string;
    if (n > 0) line = w.slice(0, n).join("");
    else {
      // One word wider than the label: break it between graphemes.
      const g = graphemes(rest);
      n = Math.max(takeFitting(g, max, width), 1);
      line = g.slice(0, n).join("");
    }
    lines.push(line.trimEnd());
    rest = rest.slice(line.length).trimStart();
  }
  return lines;
}

/**
 * Fits names to labels with one canvas: `fit(name, room)` gives the lines,
 * size and ink of a label at most `room` px wide (default and floor:
 * maxLabelWidth; cap: LABEL_ROOM_MAX), or null for a missing name. Throws
 * when the canvas cannot be made (callers draw numbers instead).
 */
export function nameFitter(font: NameFont, orientation: Orientation): (name: unknown, room?: number) => FittedName | null {
  const h = MAX_NAME_LINES * LINE_STEP + 2 * PAD_Y;
  const scratch = font.createCanvas(LABEL_ROOM_MAX, h).getContext("2d") as LabelContext;
  const css = `700 ${NAME_FONT_PX}px "${font.family}"`;
  scratch.font = css;
  const width = (t: string) => scratch.measureText(t).width;
  const memo = new Map<string, FittedName>();
  return (value, room) => {
    const name = cleanName(value);
    if (!name) return null;
    const cap = Math.floor(Math.min(LABEL_ROOM_MAX, Math.max(maxLabelWidth(orientation), room ?? 0)));
    const key = `${cap}|${name}`;
    const hit = memo.get(key);
    if (hit) return hit;
    const lines = breakName(name, cap - 2 * PAD_X, width);
    const w = Math.min(Math.ceil(Math.max(...lines.map(width))) + 2 * PAD_X, cap);
    const lh = lines.length * LINE_STEP + 2 * PAD_Y;
    const ctx = font.createCanvas(w, lh).getContext("2d") as LabelContext;
    ctx.font = css;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    // maxWidth only guards against a font measuring differently; lines already fit.
    lines.forEach((line, k) => ctx.fillText(line, w / 2, PAD_Y + k * LINE_STEP + LINE_STEP / 2, w - 2 * PAD_X));
    const { data } = ctx.getImageData(0, 0, w, lh);
    const ink = new Uint8Array(w * lh);
    for (let i = 0; i < ink.length; i++) {
      const a = data[i * 4 + 3];
      ink[i] = a < 72 ? 0 : a < 176 ? 1 : 2;
    }
    const fitted = { lines, w, h: lh, ink };
    memo.set(key, fitted);
    return fitted;
  };
}

/** The label's box: centred on cx, its top edge on the soil line (as the number tag's). */
export function nameRect(name: FittedName, cx: number, baseY: number): SceneRect {
  return { x: cx - Math.floor(name.w / 2), y: baseY, w: name.w, h: name.h };
}

/** Draws a name label in its rect (from nameRect): the dark box, then the white text. */
export function drawName(surface: Surface, name: FittedName, rect: SceneRect): void {
  surface.rect(rect.x, rect.y, rect.w, rect.h, NAME_FILL);
  const half: RGBA = [NAME_INK[0], NAME_INK[1], NAME_INK[2], 128];
  for (let j = 0; j < name.h; j++) {
    for (let i = 0; i < name.w; i++) {
      const v = name.ink[j * name.w + i];
      if (v) surface.pixel(rect.x + i, rect.y + j, v === 2 ? NAME_INK : half);
    }
  }
}

/**
 * The fitter for a picture, or null without a font. A canvas that fails here
 * or on one name gives that plot (or every plot) its number instead: a name
 * never stops the picture.
 */
export function namesFor(font: NameFont | undefined, orientation: Orientation): ((name: unknown, room?: number) => FittedName | null) | null {
  if (!font) return null;
  let fit: (name: unknown, room?: number) => FittedName | null;
  try {
    fit = nameFitter(font, orientation);
  } catch {
    return null;
  }
  return (name, room) => {
    try {
      return fit(name, room);
    } catch {
      return null;
    }
  };
}
