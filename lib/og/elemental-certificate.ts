import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { createCanvas, GlobalFonts, loadImage, type Canvas, type Image, type SKRSContext2D } from "@napi-rs/canvas";
import { PDFDocument } from "pdf-lib";

import type { ElementKey } from "@/components/hackathon/elemental/media";
import { ELEMENT_ICON_COLOR } from "@/components/hackathon/poster/elemental/element-icons";
import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { CERT_COPY, CERT_LOGOS, CERT_SIGNER_FALLBACK, CERT_SPONSOR_LOGOS, eventDatesTh, printable, teamLine, type CertificateContent } from "@/lib/hackathon/elemental/certificate";
import { drawIcon } from "@/lib/og/elemental-quiz";
import { ensureFonts as ensureCertificateFonts } from "@/lib/shift-round/certificate/render";

/**
 * The Elemental certificate (HAC-128): a landscape A4 to print and a 9:16
 * card for an IG Story. Drawn with @napi-rs/canvas, like the quiz cards and
 * the SHIFT certificate, because Skia shapes stacked Thai tone marks that
 * Satori drops (lib/shift-round/certificate/render.ts).
 *
 * The idea: the Elemental orb from the key art (the four quad tiles,
 * public/hackathon/poster/elemental/quad) on a night ground. The student's
 * element burns at full colour, the other three rest dim, so every team
 * gets its own certificate from one design. Aether, the fifth, lights the
 * whole orb and rings it in violet. The print copy ends in a paper band
 * with the organisers and sponsors (no CSII until CSII approves); Big signs it.
 */

const LIGHT = "EC Trirong Light";
const REGULAR = "EC Trirong";
const ITALIC = "EC Trirong Italic";
const MONO = "EC Mono";
/** Bai Jamjuree from the SHIFT certificate: draws any Thai or Latin a team name has that Trirong lacks. */
const FALLBACK = '"SR Thai", "SR Latin"';

const font = (size: number, family: string) => `${size}px "${family}", ${FALLBACK}`;

let fontsReady = false;
function ensureFonts(): void {
  if (fontsReady) return;
  ensureCertificateFonts();
  const dir = path.join(process.cwd(), "lib/og/fonts");
  for (const [file, family] of [
    ["Trirong-ExtraLight.ttf", LIGHT],
    ["Trirong-Regular.ttf", REGULAR],
    ["Trirong-LightItalic.ttf", ITALIC],
    ["SpaceMono-Regular.ttf", MONO],
  ] as const) {
    if (!GlobalFonts.registerFromPath(path.join(dir, file), family)) throw new Error(`font_register_failed:${file}`);
  }
  fontsReady = true;
}

const PUBLIC = path.join(process.cwd(), "public");
const asset = (p: string) => path.join(PUBLIC, p.replace(/^\//, ""));

/** The orb: four quad tiles, each holding one quarter of the circle. */
type QuadKey = "air" | "fire" | "water" | "earth";
const QUAD: Record<QuadKey, { file: string; col: 0 | 1; row: 0 | 1 }> = {
  air: { file: "hackathon/poster/elemental/quad/air.png", col: 0, row: 0 },
  fire: { file: "hackathon/poster/elemental/quad/fire.png", col: 1, row: 0 },
  water: { file: "hackathon/poster/elemental/quad/water.png", col: 0, row: 1 },
  earth: { file: "hackathon/poster/elemental/quad/earth.png", col: 1, row: 1 },
};
const QUAD_TILE = 1080;
/** The circle's radius inside the 2160 px square the four tiles make. */
const QUAD_RADIUS = 946;

const LOGO = CERT_LOGOS;
const SPONSOR_LOGOS = CERT_SPONSOR_LOGOS;

const NIGHT = "#0c0c0b";
const PAPER = "#f3f0e9";

const imageCache = new Map<string, Promise<Image>>();
function image(rel: string): Promise<Image> {
  let hit = imageCache.get(rel);
  if (!hit) {
    hit = loadImage(readFileSync(asset(rel)));
    imageCache.set(rel, hit);
    hit.catch(() => imageCache.delete(rel));
  }
  return hit;
}

/** mulberry32: the same certificate always draws the same grain. */
function random(seedText: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) h = Math.imul(h ^ seedText.charCodeAt(i), 16777619);
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Ctx = SKRSContext2D;

/** Film grain over everything (brand rule for this campaign). */
function grain(ctx: Ctx, x: number, y: number, width: number, height: number, strength: number, seed: string) {
  const tileSize = 256;
  const tile = createCanvas(tileSize, tileSize);
  const tctx = tile.getContext("2d");
  const data = tctx.createImageData(tileSize, tileSize);
  const rnd = random(`grain:${seed}`);
  for (let i = 0; i < data.data.length; i += 4) {
    const v = rnd() < 0.5 ? 0 : 255;
    data.data[i] = v;
    data.data[i + 1] = v;
    data.data[i + 2] = v;
    data.data[i + 3] = Math.round(rnd() * 255 * strength);
  }
  tctx.putImageData(data, 0, 0);
  const pattern = ctx.createPattern(tile, "repeat");
  ctx.save();
  ctx.fillStyle = pattern;
  ctx.fillRect(x, y, width, height);
  ctx.restore();
}

/** An image recoloured to one flat colour, keeping its shape: dark ink (or alpha) becomes `color`. */
function tint(img: Image | Canvas, color: string, fromInk: boolean): Canvas {
  const c = createCanvas(img.width, img.height);
  const cx = c.getContext("2d");
  cx.drawImage(img as Image, 0, 0);
  if (fromInk) {
    // A signature on white paper: the darker the pixel, the more opaque the ink.
    const d = cx.getImageData(0, 0, c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const lum = 0.299 * d.data[i] + 0.587 * d.data[i + 1] + 0.114 * d.data[i + 2];
      const ink = Math.max(0, Math.min(1, (235 - lum) / 175));
      d.data[i + 3] = Math.round((d.data[i + 3] / 255) * ink * 255);
    }
    cx.putImageData(d, 0, 0);
  }
  cx.globalCompositeOperation = "source-in";
  cx.fillStyle = color;
  cx.fillRect(0, 0, c.width, c.height);
  return c;
}

/** Draws `img` at height `h` (width follows), or narrower if it would pass `maxW`; returns the width used. */
function drawLogo(ctx: Ctx, img: Image | Canvas, x: number, yMid: number, h: number, maxW = Infinity): number {
  let w = (img.width / img.height) * h;
  let hh = h;
  if (w > maxW) {
    w = maxW;
    hh = (img.height / img.width) * w;
  }
  ctx.drawImage(img as Image, x, yMid - hh / 2, w, hh);
  return w;
}

/**
 * The orb, centred at (cx, cy) with radius r. The student's quarter at full
 * colour, the rest dim and cool; Aether (or no element) lights all four.
 */
async function drawOrb(ctx: Ctx, cx: number, cy: number, r: number, element: ElementKey | null) {
  const scale = r / QUAD_RADIUS;
  const tile = QUAD_TILE * scale;
  const lit = (k: QuadKey) => !element || element === "aether" || element === k;
  const gutter = Math.max(4, r * 0.012);

  // A soft glow of the lit colour around the orb; the orb itself sits on clean night.
  const glowColor = element ? ELEMENT_ICON_COLOR[element] : EL.flameCore;
  ctx.save();
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = r * 0.3;
  ctx.globalAlpha = element === "aether" ? 0.6 : 0.4;
  ctx.fillStyle = glowColor;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.97, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = NIGHT;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  for (const key of Object.keys(QUAD) as QuadKey[]) {
    const q = QUAD[key];
    const img = await image(q.file);
    const x = cx - tile + q.col * tile;
    const y = cy - tile + q.row * tile;
    if (lit(key)) {
      ctx.drawImage(img, x, y, tile, tile);
      continue;
    }
    // Dim: drained of colour, pushed back into the night.
    const off = createCanvas(Math.ceil(tile), Math.ceil(tile));
    const o = off.getContext("2d");
    o.drawImage(img, 0, 0, tile, tile);
    o.globalCompositeOperation = "saturation";
    o.fillStyle = "#808080";
    o.globalAlpha = 0.85;
    o.fillRect(0, 0, tile, tile);
    o.globalCompositeOperation = "destination-in";
    o.globalAlpha = 1;
    o.drawImage(img, 0, 0, tile, tile);
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.drawImage(off, x, y);
    ctx.restore();
  }

  // The cross between the quarters, as on the quad poster.
  ctx.fillStyle = NIGHT;
  ctx.fillRect(cx - gutter / 2, cy - r - 4, gutter, r * 2 + 8);
  ctx.fillRect(cx - r - 4, cy - gutter / 2, r * 2 + 8, gutter);

  if (element === "aether") {
    // The fifth element holds the other four: a violet ring, broken into pixels.
    const ringR = r + r * 0.06;
    const cell = Math.max(6, Math.round(r * 0.018));
    const steps = Math.round((Math.PI * 2 * ringR) / (cell * 1.6));
    const rnd = random(`aether-ring:${r}`);
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const jitter = (rnd() - 0.5) * cell * 3;
      ctx.globalAlpha = 0.35 + rnd() * 0.65;
      ctx.fillStyle = rnd() < 0.7 ? EL.aetherViolet : EL.aetherLilac;
      const px = Math.round((cx + Math.cos(a) * (ringR + jitter)) / cell) * cell;
      const py = Math.round((cy + Math.sin(a) * (ringR + jitter)) / cell) * cell;
      ctx.fillRect(px, py, cell, cell);
    }
    ctx.globalAlpha = 1;
  }
}

/** The largest size from `max` down to `min` at which `text` fits on one line. */
function fitSize(ctx: Ctx, text: string, family: string, max: number, min: number, width: number): number {
  let size = max;
  ctx.font = font(size, family);
  while (size > min && ctx.measureText(text).width > width) {
    size -= 2;
    ctx.font = font(size, family);
  }
  return size;
}

/**
 * A name in at most two lines, broken only at spaces: a Thai surname is one
 * word to its owner even where a word breaker would cut it. Null when it
 * can't fit at this font.
 */
function nameLines(ctx: Ctx, name: string, maxW: number): string[] | null {
  const words = name.split(" ");
  if (words.some((w) => ctx.measureText(w).width > maxW)) return null;
  // Of all two-line splits that fit, the most balanced one.
  let best: string[] | null = null;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const wa = ctx.measureText(a).width;
    const wb = ctx.measureText(b).width;
    if (wa > maxW || wb > maxW) continue;
    if (Math.abs(wa - wb) < bestDiff) {
      bestDiff = Math.abs(wa - wb);
      best = [a, b];
    }
  }
  return best;
}

/** The name: as big as one line allows between `max` and `min`, else two lines from `twoLineMax` down. */
function fitName(ctx: Ctx, name: string, maxW: number, max: number, min: number, twoLineMax: number): { size: number; lines: string[] } {
  const size = fitSize(ctx, name, LIGHT, max, min, maxW);
  if (ctx.measureText(name).width <= maxW) return { size, lines: [name] };
  for (let s = twoLineMax; s >= 36; s -= 2) {
    ctx.font = font(s, LIGHT);
    const lines = nameLines(ctx, name, maxW);
    if (lines) return { size: s, lines };
  }
  // One very long word: shrink it onto one line.
  return { size: fitSize(ctx, name, LIGHT, min, 24, maxW), lines: [name] };
}

/** The demo's mark: ตัวอย่าง · SAMPLE in rows across the whole image. */
function sampleMark(ctx: Ctx, width: number, height: number, size: number) {
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 9);
  ctx.font = font(size, REGULAR);
  ctx.fillStyle = "rgba(255,120,90,0.2)";
  ctx.textAlign = "center";
  const span = Math.hypot(width, height);
  for (let y = -span / 2; y < span / 2; y += size * 2.4) {
    ctx.fillText("ตัวอย่าง · SAMPLE · ตัวอย่าง · SAMPLE · ตัวอย่าง · SAMPLE", 0, y);
  }
  ctx.restore();
}

function elementWords(element: ElementKey | null): { th: string; en: string } | null {
  const e = element ? ELEMENTAL.elements.find((x) => x.key === element) : null;
  return e ? { th: `ธาตุ${e.th}`, en: e.en.toUpperCase() } : null;
}

const accentOf = (element: ElementKey | null) => (element ? ELEMENT_ICON_COLOR[element] : EL.flameCore);

/**
 * Big's signature in cream over a hairline, then the name and title. The
 * public demo never draws it (a note marks the place, over a dashed line);
 * a real certificate whose image won't load keeps the plain line.
 */
async function drawSignature(ctx: Ctx, c: CertificateContent, x: number, lineY: number, width: number, sizes: { sigH: number; name: number; title: number }) {
  const signer = c.signer ?? CERT_SIGNER_FALLBACK;
  const sigBytes = c.sample ? null : signer.signature;
  if (sigBytes) {
    const raw = await loadImage(Buffer.from(sigBytes));
    const ink = tint(raw, EL.cream, true);
    const h = sizes.sigH;
    const w = Math.min(width, (ink.width / ink.height) * h);
    const hh = (ink.height / ink.width) * w;
    ctx.drawImage(ink as unknown as Image, x - w * 0.04, lineY - hh + hh * 0.18, w, hh);
  } else if (c.sample) {
    ctx.font = font(Math.round(sizes.title * 0.8), MONO);
    ctx.fillStyle = "rgba(243,239,230,0.4)";
    ctx.fillText("[ ลายเซ็นจริงอยู่บนเกียรติบัตรจริง ]", x, lineY - sizes.sigH * 0.3);
  }
  ctx.strokeStyle = "rgba(243,239,230,0.45)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash(c.sample ? [6, 6] : []);
  ctx.beginPath();
  ctx.moveTo(x, lineY);
  ctx.lineTo(x + width, lineY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = font(sizes.name, REGULAR);
  ctx.fillStyle = EL.cream;
  ctx.fillText(signer.name, x, lineY + sizes.name * 1.45);
  ctx.font = font(sizes.title, REGULAR);
  ctx.fillStyle = EL.creamSoft;
  ctx.fillText(signer.title, x, lineY + sizes.name * 1.45 + sizes.title * 1.5);
}

/* ------------------------------------------------------------------ */
/* Landscape A4                                                        */
/* ------------------------------------------------------------------ */

/** Layout units: A4 landscape at 150 dpi. `scale` 2 gives 300 dpi for print. */
const A4 = { width: 1754, height: 1240 };
const BAND_H = 150;

async function drawLandscape(ctx: Ctx, c: CertificateContent) {
  const { width: W, height: H } = A4;
  const bandTop = H - BAND_H;
  const words = elementWords(c.element);
  const accent = accentOf(c.element);
  const seed = `${c.serial}:${c.name}`;
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, W, bandTop);

  // The orb, cut by the right edge and the band.
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, W, bandTop);
  ctx.clip();
  await drawOrb(ctx, 1330, 545, 470, c.element);
  ctx.restore();

  // The element's mark on its lit quarter's outer edge.
  const x = 110;
  const maxW = 760;

  const elemental = await image(LOGO.elementalLight);
  drawLogo(ctx, elemental, x, 128, 60);

  ctx.font = font(17, MONO);
  ctx.fillStyle = accent;
  ctx.fillText(`[ CERTIFICATE ] // ${ELEMENTAL.series.toUpperCase()}`, x, 232);

  ctx.font = font(108, LIGHT);
  ctx.fillStyle = EL.cream;
  ctx.fillText(CERT_COPY.titleTh, x - 4, 340);

  ctx.font = font(25, REGULAR);
  ctx.fillStyle = EL.creamSoft;
  ctx.fillText(CERT_COPY.presentedTh, x, 412);

  // The name and its rule stop short of the orb's widest point (x = 860).
  const nameW = 690;
  const name = printable(c.name, 60);
  const fitted = fitName(ctx, name, nameW, 104, 64, 72);
  ctx.font = font(fitted.size, LIGHT);
  ctx.fillStyle = EL.cream;
  let y = 412 + 28 + fitted.size * 0.98;
  const step = fitted.size * 1.12;
  fitted.lines.forEach((line, i) => ctx.fillText(line, x - fitted.size * 0.03, y + i * step));
  y += (fitted.lines.length - 1) * step;

  // A rule of the element's pixels under the name.
  y += 40;
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = 1 - i * 0.3;
    ctx.fillStyle = accent;
    ctx.fillRect(x + i * 16, y - 5, 10, 10);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(243,239,230,0.22)";
  ctx.fillRect(x + 56, y - 1, nameW - 56, 2);

  // The body breaks before the event's name, so the name stays whole.
  y += 62;
  ctx.font = font(27, REGULAR);
  ctx.fillStyle = EL.cream;
  for (const line of [CERT_COPY.bodyLeadTh, CERT_COPY.eventName]) {
    ctx.fillText(line, x, y);
    y += 42;
  }

  // Team, element and dates as labelled fields in one row.
  y += 34;
  const fields: { label: string; value: string; color: string }[] = [];
  if (c.teamName) fields.push({ label: "[ TEAM ]", value: teamLine(printable(c.teamName, 48)), color: EL.cream });
  if (words) fields.push({ label: "[ ELEMENT ]", value: words.th, color: accent });
  fields.push({ label: "[ DATES ]", value: eventDatesTh(), color: EL.cream });
  const widths = fields.map((f) => (f.label === "[ TEAM ]" ? 0 : f.label === "[ ELEMENT ]" ? 150 : 250));
  const fixed = widths.reduce((a, b) => a + b, 0) + (fields.length - 1) * 40;
  let fx = x;
  fields.forEach((f, i) => {
    const w = widths[i] || maxW - fixed;
    ctx.font = font(15, MONO);
    ctx.fillStyle = "rgba(243,239,230,0.5)";
    ctx.fillText(f.label, fx, y);
    ctx.font = font(fitSize(ctx, f.value, REGULAR, 29, 20, w), REGULAR);
    ctx.fillStyle = f.color;
    ctx.fillText(f.value, fx, y + 42);
    fx += w + 40;
  });

  // Big's signature, bottom left.
  await drawSignature(ctx, c, x, 975, 300, { sigH: 96, name: 20, title: 17 });

  // The serial, under the signer.
  ctx.font = font(13, MONO);
  ctx.fillStyle = "rgba(243,239,230,0.45)";
  ctx.fillText(`No. ${c.serial}  ·  passionseed.org`, x, bandTop - 22);

  grain(ctx, 0, 0, W, bandTop, 0.06, seed);

  // The paper band: who made it happen.
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, bandTop, W, BAND_H);
  const mid = bandTop + BAND_H / 2 + 8;
  const label = (text: string, lx: number) => {
    ctx.font = font(14, MONO);
    ctx.fillStyle = "rgba(29,33,31,0.55)";
    ctx.fillText(text, lx, bandTop + 34);
  };
  label("[ จัดโดย ]", x);
  let bx = x;
  bx += drawLogo(ctx, await image(LOGO.passionseedDark), bx, mid, 34) + 40;
  bx += drawLogo(ctx, await image(LOGO.nextDecadeDark), bx, mid, 52) + 40;
  // No CSII: the share posters leave it out until CSII approves (Big, 2026-11-28), and no approval is on record.
  bx += 8;
  ctx.fillStyle = "rgba(29,33,31,0.18)";
  ctx.fillRect(bx, bandTop + 26, 1.5, BAND_H - 52);
  bx += 48;
  label("[ ผู้สนับสนุน ]", bx);
  const sponsors = await Promise.all(SPONSOR_LOGOS.map((f) => image(f)));
  const room = W - 60 - bx;
  const gap = 30;
  // Every sponsor gets the same height; the widest ones are capped so the row fits.
  let h = 44;
  const rowW = (hh: number) => sponsors.reduce((sum, s) => sum + Math.min(130, (s.width / s.height) * hh), 0) + gap * (sponsors.length - 1);
  while (rowW(h) > room && h > 24) h -= 2;
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  for (const s of sponsors) bx += drawLogo(ctx, s, bx, mid, h, 130) + gap;
  ctx.restore();

  grain(ctx, 0, bandTop, W, BAND_H, 0.03, `${seed}:band`);
  if (c.sample) sampleMark(ctx, W, H, 64);
}

/** The landscape certificate as a PNG, `scale` 1 for the screen (150 dpi), 2 for print (300 dpi). */
export async function renderCertificateLandscape(c: CertificateContent, scale = 1): Promise<Buffer> {
  ensureFonts();
  const canvas = createCanvas(A4.width * scale, A4.height * scale);
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);
  await drawLandscape(ctx, c);
  return canvas.toBuffer("image/png");
}

/** A one-page A4 landscape PDF at 300 dpi, to print. */
export async function renderCertificatePdf(c: CertificateContent): Promise<Buffer> {
  ensureFonts();
  const canvas = createCanvas(A4.width * 2, A4.height * 2);
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);
  await drawLandscape(ctx, c);
  const jpeg = canvas.toBuffer("image/jpeg", 92);
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${ELEMENTAL.series}: ${ELEMENTAL.edition} certificate`);
  pdf.setCreator("PassionSeed");
  pdf.setProducer("PassionSeed");
  const page = pdf.addPage([841.89, 595.28]);
  const img = await pdf.embedJpg(jpeg);
  page.drawImage(img, { x: 0, y: 0, width: 841.89, height: 595.28 });
  return Buffer.from(await pdf.save());
}

/* ------------------------------------------------------------------ */
/* IG Story, 1080 x 1920                                               */
/* ------------------------------------------------------------------ */

export async function renderCertificateStory(c: CertificateContent): Promise<Buffer> {
  ensureFonts();
  const W = 1080;
  const H = 1920;
  const words = elementWords(c.element);
  const accent = accentOf(c.element);
  const seed = `${c.serial}:${c.name}:story`;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = NIGHT;
  ctx.fillRect(0, 0, W, H);

  // The orb fills the top; IG's own bar sits over its crown.
  await drawOrb(ctx, W / 2, 560, 470, c.element);

  // The element's icon at the lit quarter's outer corner.
  if (c.element) {
    const cell = 12;
    const corner: Record<ElementKey, [number, number]> = {
      air: [40, 200],
      fire: [W - 40 - 9 * cell, 200],
      water: [40, 900],
      earth: [W - 40 - 9 * cell, 900],
      aether: [W / 2 - 4.5 * cell, 1050],
    };
    if (c.element !== "aether") drawIcon(ctx, c.element, corner[c.element][0], corner[c.element][1], cell, true);
  }

  // IG covers about the top 250 px and the bottom 160 px with its own bar: everything to read sits between.
  const x = 80;
  const right = W - x;
  const maxW = right - x;
  let y = 1135;

  const elemental = await image(LOGO.elementalLight);
  drawLogo(ctx, elemental, x, y - 14, 48);
  ctx.font = font(20, MONO);
  ctx.fillStyle = accent;
  ctx.textAlign = "right";
  ctx.fillText("[ CERTIFICATE ]", right, y - 4);
  ctx.textAlign = "left";

  // The block (name, team, element, two body lines) must end above the signature (its ink starts near 1600).
  const name = printable(c.name, 60);
  const rest = 86 + (c.teamName ? 60 : 0) + (words ? 60 : 0) + 42;
  const ends = (size: number, lines: number) => y + 40 + size * 0.98 + (lines - 1) * size * 1.08 + rest;
  let fitted = fitName(ctx, name, maxW, 120, 76, 84);
  while (ends(fitted.size, fitted.lines.length) > 1570 && fitted.size > 56) {
    const smaller = fitted.size - 4;
    ctx.font = font(smaller, LIGHT);
    fitted = { size: smaller, lines: ctx.measureText(name).width <= maxW ? [name] : (nameLines(ctx, name, maxW) ?? [name]) };
  }
  ctx.font = font(fitted.size, LIGHT);
  ctx.fillStyle = EL.cream;
  y += 40 + fitted.size * 0.98;
  const step = fitted.size * 1.08;
  fitted.lines.forEach((line, i) => ctx.fillText(line, x - fitted.size * 0.03, y + i * step));
  y += (fitted.lines.length - 1) * step + 86;

  if (c.teamName) {
    const team = teamLine(printable(c.teamName, 48));
    ctx.font = font(fitSize(ctx, team, REGULAR, 44, 28, maxW), REGULAR);
    ctx.fillStyle = EL.cream;
    ctx.fillText(team, x, y);
    y += 60;
  }
  if (words) {
    ctx.font = font(40, REGULAR);
    ctx.fillStyle = accent;
    ctx.fillText(words.th, x, y);
    const w = ctx.measureText(words.th).width;
    ctx.font = font(22, MONO);
    ctx.fillStyle = EL.creamSoft;
    ctx.fillText(`/ ${words.en}`, x + w + 18, y);
    y += 60;
  }
  const body = `${CERT_COPY.storyBodyTh} ${CERT_COPY.eventName}`;
  ctx.font = font(fitSize(ctx, body, REGULAR, 28, 22, maxW), REGULAR);
  ctx.fillStyle = EL.creamSoft;
  ctx.fillText(body, x, y);
  ctx.fillText(eventDatesTh(), x, y + 42);

  // Signature, then our logos in a row above IG's reply bar.
  const sigLine = 1690;
  await drawSignature(ctx, c, x, sigLine, 300, { sigH: 92, name: 22, title: 18 });
  const logoMid = sigLine - 24;
  let lx = right;
  const place = async (img: Image | Canvas, h: number) => {
    const w = (img.width / img.height) * h;
    lx -= w;
    drawLogo(ctx, img, lx, logoMid, h);
    lx -= 34;
  };
  await place(await image(LOGO.nextDecadeLight), 46);
  await place(await image(LOGO.passionseedLight), 28);

  ctx.font = font(18, MONO);
  ctx.fillStyle = "rgba(243,239,230,0.5)";
  ctx.textAlign = "right";
  ctx.fillText(`No. ${c.serial}`, right, sigLine + 62);
  ctx.textAlign = "left";

  grain(ctx, 0, 0, W, H, 0.07, seed);
  if (c.sample) sampleMark(ctx, W, H, 64);
  return canvas.toBuffer("image/png");
}
