import "server-only";

import { createCanvas, loadImage, type SKRSContext2D } from "@napi-rs/canvas";
import { PDFDocument } from "pdf-lib";

import { ensureFonts } from "@/lib/shift-round/certificate/render";
import { segmentThai, ZWSP } from "@/lib/shift-round/certificate/thai";

import type { LetterContent } from "./demo-day-letter";

/**
 * The letter as a one-page A4 PDF. Drawn with @napi-rs/canvas, which shapes Thai
 * correctly (see lib/shift-round/certificate/render.ts for why not next/og), with
 * the certificate's fonts, then placed on an A4 page with pdf-lib.
 */

const DPI = 150;
const W = Math.round((210 / 25.4) * DPI); // 1240
const H = Math.round((297 / 25.4) * DPI); // 1754
const MARGIN = 150;
const FONT = '"SR Latin", "SR Thai"';
const INK = "#111111";

function tokens(text: string): string[] {
  const out: string[] = [];
  for (const chunk of segmentThai(text).split(ZWSP)) out.push(...(chunk.match(/\S+\s*|\s+/g) ?? []));
  return out.filter(Boolean);
}

/** Wraps at Thai word boundaries and spaces; returns the lines. */
function wrap(ctx: SKRSContext2D, text: string, width: number, indent = 0): string[] {
  const lines: string[] = [];
  let line = "";
  let max = width - indent;
  for (const t of tokens(text)) {
    if (line && ctx.measureText(line + t).width > max) {
      lines.push(line.trimEnd());
      line = t.trimStart();
      max = width;
    } else line += t;
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines;
}

export async function renderLetterPdf(c: LetterContent, assets: { signature?: Buffer; stamp?: Buffer }): Promise<Buffer> {
  ensureFonts();
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = INK;
  ctx.textBaseline = "alphabetic";
  const size = 29;
  const lh = Math.round(size * 1.65);
  const text = (s: string, x: number, y: number, weight = 400, align: CanvasTextAlign = "left") => {
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.fillText(s, x, y);
  };

  let y = MARGIN;
  // Sender, top right.
  text(c.orgName, W - MARGIN, y, 700, "right");
  y += lh;
  if (c.orgAddress) {
    ctx.font = `400 ${size}px ${FONT}`;
    for (const l of wrap(ctx, c.orgAddress, 520)) {
      text(l, W - MARGIN, y, 400, "right");
      y += lh;
    }
  }
  // Number left, date centred.
  y += lh * 0.5;
  text(c.numberLine, MARGIN, y);
  y += lh * 1.5;
  text(c.dateLine, W / 2, y, 400, "center");
  y += lh * 1.6;
  ctx.font = `400 ${size}px ${FONT}`;
  for (const l of wrap(ctx, c.subject, W - 2 * MARGIN)) {
    text(l, MARGIN, y);
    y += lh;
  }
  y += lh * 0.3;
  text(c.salutation, MARGIN, y);
  y += lh * 1.4;
  const indent = 90;
  for (const p of c.paragraphs) {
    ctx.font = `400 ${size}px ${FONT}`;
    wrap(ctx, p, W - 2 * MARGIN, indent).forEach((l, i) => {
      text(l, MARGIN + (i === 0 ? indent : 0), y);
      y += lh;
    });
    y += lh * 0.4;
  }
  // Signature block, centred on the right half.
  const sx = W * 0.66;
  y += lh * 0.6;
  text(c.closing, sx, y, 400, "center");
  y += lh * 0.4;
  const sigH = 150;
  if (assets.stamp) {
    const stamp = await loadImage(assets.stamp);
    const sh = 210;
    const sw = (stamp.width / stamp.height) * sh;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(stamp, sx - sw - 40, y - 20, sw, sh);
    ctx.globalAlpha = 1;
  }
  if (assets.signature) {
    const sig = await loadImage(assets.signature);
    const sw = Math.min(380, (sig.width / sig.height) * sigH);
    const shh = (sig.height / sig.width) * sw;
    ctx.drawImage(sig, sx - sw / 2, y + (sigH - shh) / 2, sw, shh);
  }
  y += sigH + lh * 0.6;
  if (c.signerName) {
    text(c.signerName, sx, y, 400, "center");
    y += lh;
  }
  text(c.signerTitle, sx, y, 400, "center");
  // Contact, bottom left.
  text(c.contactLine, MARGIN, H - MARGIN, 400, "left");

  const png = canvas.toBuffer("image/png");
  const doc = await PDFDocument.create();
  doc.setTitle(`${c.numberLine} ${c.subject}`);
  const page = doc.addPage([595.28, 841.89]);
  const img = await doc.embedPng(png);
  page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
  return Buffer.from(await doc.save());
}
