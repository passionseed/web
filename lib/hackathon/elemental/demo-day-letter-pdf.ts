import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { createCanvas, loadImage, type Image, type SKRSContext2D } from "@napi-rs/canvas";
import { PDFDocument } from "pdf-lib";

import { ensureFonts } from "@/lib/shift-round/certificate/render";
import { graphemes, segmentThai, ZWSP } from "@/lib/shift-round/certificate/thai";

import type { LetterContent } from "./demo-day-letter";

/**
 * The letter as a one-page A4 PDF. Drawn with @napi-rs/canvas, which shapes Thai
 * correctly (see lib/shift-round/certificate/render.ts for why not next/og), with
 * the certificate's fonts (traced for these routes in next.config.mjs), then placed
 * on an A4 page with pdf-lib. Every field wraps, over-long words break, and the type
 * shrinks until the letter fits above the contact line.
 */

const DPI = 150;
const W = Math.round((210 / 25.4) * DPI); // 1240
const H = Math.round((297 / 25.4) * DPI); // 1754
const MARGIN = 150;
const FONT = '"SR Latin", "SR Thai"';
const INK = "#111111";
const MAX_SIZE = 29;
const MIN_SIZE = 17;
const SIG_H = 150;
/** The PassionSeed logo and wordmark across the top, as a letterhead (Angpao, 2026-12-09). */
const LOGO_PATH = path.join(process.cwd(), "lib/hackathon/elemental/letter-assets/passionseed-lockup.png");
const LOGO_H = 84;
let logoBytes: Buffer | null = null;
function logo(): Buffer {
  logoBytes ??= readFileSync(LOGO_PATH);
  return logoBytes;
}

function tokens(text: string): string[] {
  const out: string[] = [];
  for (const chunk of segmentThai(text).split(ZWSP)) out.push(...(chunk.match(/\S+\s*|\s+/g) ?? []));
  return out.filter(Boolean);
}

/** Wraps at Thai word boundaries and spaces; a word wider than the line breaks between characters. */
function wrap(ctx: SKRSContext2D, text: string, width: number, indent = 0): string[] {
  const lines: string[] = [];
  let line = "";
  let max = width - indent;
  const push = () => {
    lines.push(line.trimEnd());
    line = "";
    max = width;
  };
  for (const t of tokens(text)) {
    if (ctx.measureText(t.trimEnd()).width > max) {
      for (const g of graphemes(t)) {
        if (line && ctx.measureText(line + g).width > max) push();
        line += g;
      }
      continue;
    }
    if (line && ctx.measureText(line + t).width > max) {
      push();
      line = t.trimStart();
    } else line += t;
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

type Draw = { text: string; x: number; y: number; weight: number; align: CanvasTextAlign };

/** Where every line goes at this size, and where the signature sits; null when it runs into the contact line. */
function layout(ctx: SKRSContext2D, c: LetterContent, size: number): { lines: Draw[]; sigTop: number; sigX: number } | null {
  const lh = Math.round(size * 1.65);
  const font = (w: number) => (ctx.font = `${w} ${size}px ${FONT}`);
  const lines: Draw[] = [];
  const block = (text: string, x: number, width: number, weight: number, align: CanvasTextAlign, indent = 0) => {
    font(weight);
    wrap(ctx, text, width, indent).forEach((l, i) => {
      lines.push({ text: l, x: x + (i === 0 && align === "left" ? indent : 0), y, weight, align });
      y += lh;
    });
  };
  const full = W - 2 * MARGIN;
  // The letterhead logo sits above MARGIN; the text starts under it.
  let y = MARGIN + LOGO_H;
  y += lh * 0.5;
  block(c.numberLine, MARGIN, full, 400, "left");
  y += lh * 0.5;
  block(c.dateLine, W / 2, full, 400, "center");
  y += lh * 0.6;
  block(c.subject, MARGIN, full, 400, "left");
  y += lh * 0.3;
  block(c.salutation, MARGIN, full, 400, "left");
  y += lh * 0.4;
  for (const p of c.paragraphs) {
    block(p, MARGIN, full, 400, "left", Math.round(size * 3));
    y += lh * 0.4;
  }
  // Signature block, centred on the right half.
  const sx = W * 0.66;
  const half = W - MARGIN - (sx - (W - MARGIN - sx));
  y += lh * 0.6;
  block(c.closing, sx, half, 400, "center");
  const sigTop = y - lh * 0.6;
  y = sigTop + SIG_H + lh * 0.6;
  if (c.signerName) block(c.signerName, sx, half, 400, "center");
  block(c.signerTitle, sx, half, 400, "center");
  // Contact, at the bottom.
  font(400);
  const contact = wrap(ctx, c.contactLine, full);
  const contactTop = H - MARGIN - (contact.length - 1) * lh;
  if (y > contactTop - lh * 0.6) return null;
  contact.forEach((l, i) => lines.push({ text: l, x: MARGIN, y: contactTop + i * lh, weight: 400, align: "left" }));
  return { lines, sigTop, sigX: sx };
}

function fit(ctx: SKRSContext2D, c: LetterContent) {
  for (let size = MAX_SIZE; size >= MIN_SIZE; size--) {
    const l = layout(ctx, c, size);
    if (l) return { size, ...l };
  }
  return null;
}

/** The type size the letter is drawn at, or null when even the smallest size doesn't fit. */
export function letterFontSize(c: LetterContent): number | null {
  ensureFonts();
  return fit(createCanvas(W, H).getContext("2d"), c)?.size ?? null;
}

export async function renderLetterPdf(c: LetterContent, assets: { signature?: Buffer; stamp?: Buffer }): Promise<Buffer> {
  ensureFonts();
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  const placed = fit(ctx, c);
  if (!placed) throw new Error("[demo day letter] letter_overflow");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = INK;
  ctx.textBaseline = "alphabetic";
  for (const d of placed.lines) {
    ctx.font = `${d.weight} ${placed.size}px ${FONT}`;
    ctx.textAlign = d.align;
    ctx.fillText(d.text, d.x, d.y);
  }
  const draw = async (bytes: Buffer, place: (img: Image) => void) => place(await loadImage(bytes));
  await draw(logo(), (img) => {
    const lw = (img.width / img.height) * LOGO_H;
    ctx.drawImage(img, (W - lw) / 2, MARGIN - LOGO_H * 0.4, lw, LOGO_H);
  });
  if (assets.stamp) {
    await draw(assets.stamp, (stamp) => {
      const sh = 210;
      const sw = (stamp.width / stamp.height) * sh;
      ctx.globalAlpha = 0.85;
      ctx.drawImage(stamp, placed.sigX - sw - 40, placed.sigTop - 20, sw, sh);
      ctx.globalAlpha = 1;
    });
  }
  if (assets.signature) {
    await draw(assets.signature, (sig) => {
      const sw = Math.min(380, (sig.width / sig.height) * SIG_H);
      const shh = (sig.height / sig.width) * sw;
      ctx.drawImage(sig, placed.sigX - sw / 2, placed.sigTop + (SIG_H - shh) / 2, sw, shh);
    });
  }
  const png = canvas.toBuffer("image/png");
  const doc = await PDFDocument.create();
  doc.setTitle(`${c.numberLine} ${c.subject}`);
  const page = doc.addPage([595.28, 841.89]);
  page.drawImage(await doc.embedPng(png), { x: 0, y: 0, width: 595.28, height: 841.89 });
  return Buffer.from(await doc.save());
}
