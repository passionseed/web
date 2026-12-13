import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { createCanvas, GlobalFonts, loadImage, type Image, type SKRSContext2D } from "@napi-rs/canvas";
import { PDFDocument } from "pdf-lib";

import { ELEMENT_ICON_COLOR } from "@/components/hackathon/poster/elemental/element-icons";
import { EL, EL_FIRE } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import type { ElementKey } from "@/components/hackathon/elemental/media";
import { CERT_COPY, CERT_SIGNERS, eventDatesTh, printable, teamLine, type CertificateContent } from "@/lib/hackathon/elemental/certificate";
import { QUIZ_PALETTE } from "@/lib/hackathon/elemental/quiz";
import { ICON_SIZE } from "@/lib/hackathon/elemental/quiz-pixels";
import { drawCrest, drawIcon } from "@/lib/og/elemental-quiz";
import { ensureFonts as ensureCertificateFonts, wrapText } from "@/lib/shift-round/certificate/render";

/**
 * The Elemental certificate (HAC-128): a landscape A4 to print and a 9:16
 * card for an IG Story. Drawn with @napi-rs/canvas, like the quiz cards and
 * the SHIFT certificate, because Skia shapes stacked Thai tone marks that
 * Satori drops (lib/shift-round/certificate/render.ts).
 *
 * The idea, from the brand (components/hackathon/poster/elemental/brand.ts):
 * a calm, healthy place, and the pixels that corrupt it. On the certificate
 * the team's element photo breaks apart at its edge, and the pixels drift
 * away across the paper: the student worked on that damage. Trirong for
 * Thai, Space Mono for small [tags], only the pixels are loud.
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

/** Each element's calm photo (the landing's "before" scenes, credits in public/hackathon/elemental/media/README.md). */
const PHOTO: Record<ElementKey, string> = {
  water: "river-joana-abreu-unsplash.jpg",
  earth: "terraces-rawpixel-3288128.jpg",
  air: "air-lamar-valley-nps.jpg",
  fire: "fire-bismarck-meadow-commons.jpg",
  aether: "powerlines-rawpixel-3340500.jpg",
};
const PHOTO_DIR = path.join(process.cwd(), "public/hackathon/poster/elemental/bg");
const LOCKUP = path.join(process.cwd(), "lib/hackathon/elemental/letter-assets/passionseed-lockup.png");
const SEED = path.join(process.cwd(), "public/hackathon/poster/elemental/qa/passionseed-seed.png");

/** The loud pixels for each element, hottest first. */
const PIXELS: Record<ElementKey, readonly string[]> = {
  fire: EL_FIRE,
  water: [EL.toxicCyan, "#1f7f7a", EL.toxicGreen, "#8fe3dc"],
  earth: [EL.toxicRust, EL.burnt, "#8a5a32", EL.char],
  air: [EL.toxicYellow, EL.ash, EL.smoke, EL.smokeDark],
  aether: [EL.aetherViolet, EL.aetherLilac, EL.aetherGrey, "#6a54c9"],
};

/** With no element the certificate takes the key visual: the river, and fire's pixels (the campaign's hero). */
const look = (element: ElementKey | null) => ({
  photo: PHOTO[element ?? "water"],
  pixels: element ? PIXELS[element] : EL_FIRE,
  icon: element,
  palette: QUIZ_PALETTE[element ?? "fire"],
});

const imageCache = new Map<string, Promise<Image>>();
function image(file: string): Promise<Image> {
  let hit = imageCache.get(file);
  if (!hit) {
    hit = loadImage(readFileSync(file));
    imageCache.set(file, hit);
    hit.catch(() => imageCache.delete(file));
  }
  return hit;
}

/** mulberry32: the same certificate always draws the same pixels. */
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
type Box = { x: number; y: number; w: number; h: number };

/** Cover-fits the photo into `box`, faded like old film: less colour, a warm veil. */
function drawPhoto(ctx: Ctx, img: Image, box: Box, focusX = 0.5) {
  const scale = Math.max(box.w / img.width, box.h / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.drawImage(img, box.x + (box.w - w) * focusX, box.y + (box.h - h) / 2, w, h);
  ctx.save();
  ctx.globalCompositeOperation = "saturation";
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = "#808080";
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.restore();
  ctx.save();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = EL.cream;
  ctx.fillRect(box.x, box.y, box.w, box.h);
  ctx.restore();
}

/** Film grain over everything (brand rule for this campaign). */
function grain(ctx: Ctx, width: number, height: number, strength: number, seed: string) {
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
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

/**
 * The photo's edge breaking into pixels, then the pixels drifting off.
 * `edge` is where the photo stops along the main axis; `dir` 1 runs right
 * (landscape) or down (story). Returns nothing: it paints the photo clipped
 * to a ragged pixel edge, then the coloured pixels.
 */
function pixelEdge(
  ctx: Ctx,
  img: Image,
  photoBox: Box,
  opts: {
    axis: "x" | "y";
    edge: number;
    cell: number;
    depth: number;
    drift: number;
    colors: readonly string[];
    seed: string;
    focusX?: number;
    /** Painted over the photo inside its ragged edge (shades for legibility), so no straight seam shows. */
    overlay?: () => void;
  },
) {
  const { axis, edge, cell, depth, drift, colors, seed } = opts;
  const rnd = random(seed);
  const across = axis === "x" ? photoBox.h : photoBox.w;
  const lanes = Math.ceil(across / cell);

  // 1. The photo, clipped to the edge with a pixel-ragged border.
  ctx.save();
  ctx.beginPath();
  const solid = edge - depth;
  if (axis === "x") ctx.rect(photoBox.x, photoBox.y, solid - photoBox.x, photoBox.h);
  else ctx.rect(photoBox.x, photoBox.y, photoBox.w, solid - photoBox.y);
  for (let lane = 0; lane < lanes; lane++) {
    const steps = Math.ceil((depth * 2) / cell);
    for (let s = 0; s < steps; s++) {
      const t = s / steps; // 0 at the solid photo, 1 far out
      if (rnd() > Math.pow(1 - t, 1.6)) continue;
      const along = solid + s * cell;
      if (axis === "x") ctx.rect(along, photoBox.y + lane * cell, cell, cell);
      else ctx.rect(photoBox.x + lane * cell, along, cell, cell);
    }
  }
  ctx.clip();
  drawPhoto(ctx, img, axis === "x" ? { ...photoBox, w: photoBox.w + depth * 2 } : { ...photoBox, h: photoBox.h + depth * 2 }, opts.focusX);
  opts.overlay?.();
  ctx.restore();

  // 2. Coloured pixels: thick along the edge, thinning and fading as they drift away.
  const count = Math.round(lanes * 5);
  for (let i = 0; i < count; i++) {
    const t = Math.pow(rnd(), 1.8); // most stay near the edge
    const along = edge - depth * 0.8 + t * (depth * 0.8 + drift);
    const lane = Math.floor(rnd() * lanes);
    const size = cell * (t > 0.55 ? (rnd() < 0.5 ? 0.5 : 0.75) : 1);
    ctx.globalAlpha = Math.max(0.12, 1 - t * 0.95);
    ctx.fillStyle = colors[Math.min(colors.length - 1, Math.floor(rnd() * colors.length))];
    const snap = (v: number) => Math.round(v / (cell / 2)) * (cell / 2);
    if (axis === "x") ctx.fillRect(snap(along), photoBox.y + lane * cell, size, size);
    else ctx.fillRect(photoBox.x + lane * cell, snap(along), size, size);
  }
  ctx.globalAlpha = 1;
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

/** The demo's mark: ตัวอย่าง · SAMPLE in rows across the whole image. */
function sampleMark(ctx: Ctx, width: number, height: number, size: number) {
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.rotate(-Math.PI / 9);
  ctx.font = font(size, REGULAR);
  ctx.fillStyle = "rgba(184,48,26,0.22)";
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

/* ------------------------------------------------------------------ */
/* Landscape A4                                                        */
/* ------------------------------------------------------------------ */

/** Layout units: A4 landscape at 150 dpi. `scale` 2 gives 300 dpi for print. */
const A4 = { width: 1754, height: 1240 };

async function drawLandscape(ctx: Ctx, c: CertificateContent) {
  const { width: W, height: H } = A4;
  const L = look(c.element);
  const words = elementWords(c.element);
  const seed = `${c.serial}:${c.name}`;
  const photo = await image(path.join(PHOTO_DIR, L.photo));

  ctx.fillStyle = EL.cream;
  ctx.fillRect(0, 0, W, H);

  // The photo panel and its pixel edge.
  const panel = { x: 0, y: 0, w: 600, h: H };
  // Dark fades at the panel's head and foot, so the tags and the element read on any photo.
  const shade = () => {
    const fade = ctx.createLinearGradient(0, 700, 0, H);
    fade.addColorStop(0, "rgba(12,13,12,0)");
    fade.addColorStop(1, "rgba(12,13,12,0.78)");
    ctx.fillStyle = fade;
    ctx.fillRect(0, 700, 800, H - 700);
    const top = ctx.createLinearGradient(0, 0, 0, 240);
    top.addColorStop(0, "rgba(12,13,12,0.5)");
    top.addColorStop(1, "rgba(12,13,12,0)");
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, 800, 240);
  };
  // The drift stays in the gutter: it never reaches the text column at x = 760.
  pixelEdge(ctx, photo, panel, { axis: "x", edge: 600, cell: 20, depth: 60, drift: 90, colors: L.pixels, seed, focusX: 0.45, overlay: shade });

  ctx.textBaseline = "alphabetic";
  ctx.font = font(18, MONO);
  ctx.fillStyle = EL.cream;
  ctx.fillText(`[ ${ELEMENTAL.series.toUpperCase()} ]`, 56, 84);
  ctx.fillStyle = EL.creamSoft;
  ctx.fillText(`// ${ELEMENTAL.edition.toUpperCase()} ${ELEMENTAL.startDate.slice(0, 4)}`, 56, 112);

  if (L.icon) {
    const cell = 14;
    drawIcon(ctx, L.icon, 64, 880, cell, true);
    void ICON_SIZE;
  }
  if (words) {
    ctx.font = font(68, LIGHT);
    ctx.fillStyle = EL.cream;
    ctx.fillText(words.th, 56, 1118);
    ctx.font = font(20, MONO);
    ctx.fillStyle = L.icon ? ELEMENT_ICON_COLOR[L.icon] : EL.flameCore;
    ctx.fillText(`[ ${words.en} ]`, 60, 1166);
  }

  // The text column.
  const x = 760;
  const right = W - 100;
  const maxW = right - x;

  ctx.font = font(18, MONO);
  ctx.fillStyle = EL.ember;
  ctx.fillText("[ CERTIFICATE ] // ELEMENTAL HACKATHON", x, 118);
  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(29,33,31,0.55)";
  ctx.fillText(`No. ${c.serial}`, right, 118);
  ctx.textAlign = "left";

  ctx.font = font(132, LIGHT);
  ctx.fillStyle = EL.ink;
  ctx.fillText(CERT_COPY.titleTh, x - 6, 300);
  ctx.font = font(40, ITALIC);
  ctx.fillStyle = EL.inkSoft;
  ctx.fillText(CERT_COPY.titleEn, x, 360);

  ctx.font = font(27, REGULAR);
  ctx.fillStyle = EL.inkSoft;
  ctx.fillText(CERT_COPY.presentedTh, x, 478);

  // The name: as big as one line allows, two lines only when it must.
  const name = printable(c.name, 60);
  let size = fitSize(ctx, name, LIGHT, 112, 64, maxW);
  let nameLines = [name];
  if (ctx.measureText(name).width > maxW) {
    size = 64;
    ctx.font = font(size, LIGHT);
    nameLines = wrapText(ctx, name, maxW, 2);
  }
  ctx.font = font(size, LIGHT);
  ctx.fillStyle = EL.ink;
  let y = 478 + 34 + size * 0.95;
  nameLines.forEach((line, i) => ctx.fillText(line, x - size * 0.03, y + i * size * 1.1));
  y += (nameLines.length - 1) * size * 1.1;

  // The rule under the name, starting with three of the element's pixels.
  y += 40;
  L.pixels.slice(0, 3).forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(x + i * 14, y - 5, 10, 10);
  });
  ctx.fillStyle = "rgba(29,33,31,0.25)";
  ctx.fillRect(x + 50, y - 1, maxW - 50, 2);

  y += 70;
  ctx.font = font(29, REGULAR);
  ctx.fillStyle = EL.ink;
  for (const line of wrapText(ctx, CERT_COPY.bodyTh, maxW, 2)) {
    ctx.fillText(line, x, y);
    y += 46;
  }

  // Team and element, as labelled fields.
  y += 30;
  const teamW = words ? maxW - 300 : maxW;
  // With no team, the element takes the first column.
  const elementX = c.teamName ? x + teamW + 40 : x;
  ctx.font = font(16, MONO);
  ctx.fillStyle = "rgba(29,33,31,0.55)";
  if (c.teamName) ctx.fillText("[ TEAM ]", x, y);
  if (words) ctx.fillText("[ ELEMENT ]", elementX, y);
  if (c.teamName) {
    const team = teamLine(printable(c.teamName, 48));
    const teamSize = fitSize(ctx, team, REGULAR, 34, 22, teamW);
    ctx.font = font(teamSize, REGULAR);
    ctx.fillStyle = EL.ink;
    ctx.fillText(team, x, y + 46);
  }
  if (words) {
    ctx.font = font(34, REGULAR);
    ctx.fillStyle = EL.ink;
    ctx.fillText(words.th, elementX, y + 46);
  }

  ctx.font = font(24, REGULAR);
  ctx.fillStyle = EL.inkSoft;
  ctx.fillText(eventDatesTh(), x, y + 112);

  // Signatures (placeholders until Big names the signers) and the PassionSeed lockup.
  const sigY = 1060;
  CERT_SIGNERS.forEach((s, i) => {
    const sx = x + i * 300;
    ctx.strokeStyle = "rgba(29,33,31,0.45)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash(s.placeholder ? [6, 6] : []);
    ctx.beginPath();
    ctx.moveTo(sx, sigY);
    ctx.lineTo(sx + 250, sigY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = font(19, REGULAR);
    ctx.fillStyle = s.placeholder ? EL.ember : EL.ink;
    ctx.fillText(s.nameTh, sx, sigY + 34);
    ctx.font = font(17, REGULAR);
    ctx.fillStyle = s.placeholder ? EL.ember : EL.inkSoft;
    ctx.fillText(s.roleTh, sx, sigY + 62);
  });
  const lockup = await image(LOCKUP);
  const lh = 42;
  const lw = (lockup.width / lockup.height) * lh;
  ctx.drawImage(lockup, right - lw, sigY - 30, lw, lh);
  ctx.font = font(15, MONO);
  ctx.fillStyle = "rgba(29,33,31,0.55)";
  ctx.textAlign = "right";
  ctx.fillText("passionseed.org", right, sigY + 40);
  ctx.textAlign = "left";

  grain(ctx, W, H, 0.07, seed);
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
  const L = look(c.element);
  const p = L.palette;
  const words = elementWords(c.element);
  const seed = `${c.serial}:${c.name}:story`;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = p.bg;
  ctx.fillRect(0, 0, W, H);

  // The photo across the top, breaking into pixels at its foot, darker at the head for the tags.
  const photo = await image(path.join(PHOTO_DIR, L.photo));
  const shade = () => {
    const g = ctx.createLinearGradient(0, 0, 0, 900);
    g.addColorStop(0, "rgba(12,13,12,0.7)");
    g.addColorStop(0.42, "rgba(12,13,12,0.12)");
    g.addColorStop(1, "rgba(12,13,12,0.4)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, 1000);
  };
  // Pixels reach y = edge + drift + cell (850) at most, clear of the text block (its first marks start near 910).
  pixelEdge(ctx, photo, { x: 0, y: 0, w: W, h: 740 }, { axis: "y", edge: 740, cell: 30, depth: 70, drift: 80, colors: L.pixels, seed, overlay: shade });

  // The element's crest rising from the bottom edge, mirrored, under IG's own buttons.
  if (L.icon) {
    ctx.save();
    ctx.translate(0, H);
    ctx.scale(1, -1);
    drawCrest(ctx, L.icon, W, 30);
    ctx.restore();
  }

  // IG covers about the top 250 px and the bottom 380 px: everything to read sits between.
  const x = 80;
  const right = W - x;
  const maxW = right - x;
  ctx.font = font(28, MONO);
  ctx.fillStyle = EL.cream;
  ctx.fillText(`[ ${ELEMENTAL.series.toUpperCase()} ]`, x, 300);
  ctx.fillStyle = EL.creamSoft;
  ctx.fillText(`// ${ELEMENTAL.edition.toUpperCase()} ${ELEMENTAL.startDate.slice(0, 4)}`, x, 342);

  if (L.icon) drawIcon(ctx, L.icon, right - 9 * 22, 450, 22, true);

  // The text block starts below the pixels (y = 1000) and must end above the footer:
  // the name takes the biggest size that fits in one line, or else in two, without cutting a word.
  const footerTop = 1470;
  const top = 950;
  const name = printable(c.name, 60);
  const rest = (c.teamName ? 62 : 0) + (words ? 72 : 0) + 50;
  const blockFits = (size: number, lines: number) => top + 34 + size * 0.95 + (lines - 1) * size * 1.08 + 104 + rest <= footerTop - 40;
  let size = fitSize(ctx, name, LIGHT, 150, 84, maxW);
  while (!blockFits(size, 1) && size > 84) size -= 4;
  ctx.font = font(size, LIGHT);
  let nameLines = [name];
  if (ctx.measureText(name).width > maxW) {
    size = 96;
    for (;;) {
      ctx.font = font(size, LIGHT);
      nameLines = wrapText(ctx, name, maxW, 2);
      const cut = nameLines.join("").replace(/…$/, "").replace(/\s/g, "").length < name.replace(/\s/g, "").length || nameLines.some((l) => l.endsWith("…"));
      if ((!cut && blockFits(size, nameLines.length)) || size <= 56) break;
      size -= 4;
    }
  }
  const nameStep = size * 1.08;
  let y = top;

  ctx.font = font(50, REGULAR);
  ctx.fillStyle = p.accent;
  ctx.fillText(CERT_COPY.storyKicker, x, y);

  ctx.font = font(size, LIGHT);
  ctx.fillStyle = p.ink;
  y += 34 + size * 0.95;
  nameLines.forEach((line, i) => ctx.fillText(line, x - size * 0.03, y + i * nameStep));
  y += (nameLines.length - 1) * nameStep + 104;

  if (c.teamName) {
    const team = teamLine(printable(c.teamName, 48));
    ctx.font = font(fitSize(ctx, team, REGULAR, 48, 30, maxW), REGULAR);
    ctx.fillStyle = p.ink;
    ctx.fillText(team, x, y);
    y += 62;
  }
  if (words) {
    ctx.font = font(44, REGULAR);
    ctx.fillStyle = p.accent;
    ctx.fillText(words.th, x, y);
    const w = ctx.measureText(words.th).width;
    ctx.font = font(26, MONO);
    ctx.fillStyle = p.soft;
    ctx.fillText(`/ ${words.en}`, x + w + 20, y);
    y += 72;
  }

  ctx.font = font(32, REGULAR);
  ctx.fillStyle = p.soft;
  ctx.fillText(CERT_COPY.storyBodyTh, x, y);
  ctx.fillText(`${ELEMENTAL.series}: ${ELEMENTAL.edition} Hackathon · ${eventDatesTh()}`, x, y + 50);

  // The footer, above IG's own buttons.
  const seedImg = await image(SEED);
  ctx.drawImage(seedImg, x, footerTop + 16, 48, 48);
  ctx.font = font(24, MONO);
  ctx.fillStyle = p.soft;
  ctx.fillText(CERT_COPY.site, x + 66, footerTop + 49);
  ctx.textAlign = "right";
  ctx.font = font(20, MONO);
  ctx.fillText(`No. ${c.serial}`, right, footerTop + 98);
  ctx.textAlign = "left";

  grain(ctx, W, H, 0.09, seed);
  if (c.sample) sampleMark(ctx, W, H, 64);
  return canvas.toBuffer("image/png");
}
