/**
 * Draws the owner's sign or checklist on a canvas, A4 upright. The same drawing
 * is the preview on screen and the picture they save, so what they see is what
 * they print.
 */

export const PAPER_WIDTH = 1240;
export const PAPER_HEIGHT = 1754;

const PAPER = "#f7f1e4";
const INK = "#1d1916";
const PEN = "#1f2f86";

export interface PaperFonts {
  /** Big words on a sign. */
  display: string;
  /** Lines on a checklist. */
  text: string;
}

type Context = CanvasRenderingContext2D;

/** The largest size, up to `max`, at which the line fits the width. */
function fitSize(context: Context, line: string, font: string, weight: number, width: number, max: number): number {
  context.font = `${weight} 100px ${font}`;
  const at100 = context.measureText(line).width || 1;
  return Math.min(max, (width / at100) * 100);
}

/** Where a line may break: at a space near the middle if there is one, else between two words. */
function edgesOf(line: string): number[] {
  const spaces = [...line.matchAll(/ /g)].map((match) => match.index).filter((at) => at > line.length * 0.25 && at < line.length * 0.8);
  if (spaces.length || typeof Intl === "undefined" || !("Segmenter" in Intl)) return spaces;
  // Thai has no spaces between words, so the browser finds the word edges.
  return [...new Intl.Segmenter("th", { granularity: "word" }).segment(line)].map((part) => part.index).filter((at) => at > 0);
}

/** Breaks a line in two when it would come out too small to read from the road. */
export function splitLine(line: string): string[] {
  const middle = line.length / 2;
  const best = edgesOf(line).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
  return best ? [line.slice(0, best).trim(), line.slice(best).trim()] : [line];
}

function drawSign(context: Context, lines: string[], fonts: PaperFonts) {
  const width = PAPER_WIDTH - 200;
  const longest = Math.max(...lines.map((line) => Array.from(line).length));
  // The shortest full line carries the message; the rest supports it.
  const rows = lines.flatMap((line) => {
    const size = fitSize(context, line, fonts.display, 700, width, 330);
    return size < 104 && Array.from(line).length > 14 ? splitLine(line) : [line];
  });
  const sizes = rows.map((row) => fitSize(context, row, fonts.display, 700, width, longest > 24 ? 210 : 330));
  const heights = sizes.map((size) => size * 1.42);
  const total = heights.reduce((sum, height) => sum + height, 0);
  const scale = Math.min(1, (PAPER_HEIGHT - 260) / total);
  let y = (PAPER_HEIGHT - total * scale) / 2;
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  rows.forEach((row, index) => {
    const size = sizes[index] * scale;
    context.font = `700 ${size}px ${fonts.display}`;
    context.fillStyle = INK;
    y += heights[index] * scale;
    context.fillText(row, PAPER_WIDTH / 2, y - size * 0.34);
  });
}

function drawList(context: Context, title: string, lines: string[], fonts: PaperFonts) {
  const left = 120;
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  context.fillStyle = INK;
  const titleSize = fitSize(context, title, fonts.display, 700, PAPER_WIDTH - left * 2, 130);
  context.font = `700 ${titleSize}px ${fonts.display}`;
  context.fillText(title, left, 260);
  const step = Math.min(330, (PAPER_HEIGHT - 520) / lines.length);
  lines.forEach((line, index) => {
    const y = 480 + step * index;
    // A dot, not a box: a box on a phone looks like something to tap.
    context.fillStyle = PEN;
    context.beginPath();
    context.arc(left + 26, y - 26, 20, 0, Math.PI * 2);
    context.fill();
    const rows = fitSize(context, line, fonts.text, 600, PAPER_WIDTH - left * 2 - 90, 78) < 60 ? splitLine(line) : [line];
    const size = Math.min(...rows.map((row) => fitSize(context, row, fonts.text, 600, PAPER_WIDTH - left * 2 - 90, 78)));
    context.font = `600 ${size}px ${fonts.text}`;
    context.fillStyle = INK;
    rows.forEach((row, at) => context.fillText(row, left + 90, y + at * size * 1.45));
  });
}

export function drawPaper(
  canvas: HTMLCanvasElement,
  paper: { kind: "sign" | "list"; title: string; lines: string[] },
  fonts: PaperFonts,
) {
  canvas.width = PAPER_WIDTH;
  canvas.height = PAPER_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = PAPER;
  context.fillRect(0, 0, PAPER_WIDTH, PAPER_HEIGHT);
  if (paper.kind === "sign") drawSign(context, paper.lines, fonts);
  else drawList(context, paper.title, paper.lines, fonts);
}
