import "server-only";

import { readFileSync } from "node:fs";
import path from "node:path";

import { createCanvas, GlobalFonts, loadImage, type Canvas, type Image, type SKRSContext2D } from "@napi-rs/canvas";
import { PDFDocument } from "pdf-lib";

import type { ElementKey } from "@/components/hackathon/elemental/media";
import { ELEMENT_ICON_COLOR } from "@/components/hackathon/poster/elemental/element-icons";
import { EL, EL_FIRE } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { CERT_COPY, CERT_LAYER_COUNT, CERT_LOGOS, CERT_PHOTOS, CERT_SIGNER_FALLBACK, CERT_SPONSOR_LOGOS, CERT_TEXT, certificateCopy, eventDates, printable, teamLine, type CertificateContent, type CertificateLang } from "@/lib/hackathon/elemental/certificate";
import { drawIcon } from "@/lib/og/elemental-quiz";
import { qrMatrix } from "@/lib/shift-round/certificate/qr";
import { ensureFonts as ensureCertificateFonts } from "@/lib/shift-round/certificate/render";

/**
 * The Elemental certificate (HAC-128): a landscape A4 to print and a 9:16
 * card for an IG Story. Drawn with @napi-rs/canvas, like the quiz cards and
 * the SHIFT certificate, because Skia shapes stacked Thai tone marks that
 * Satori drops (lib/shift-round/certificate/render.ts).
 *
 * The idea, from the brand (components/hackathon/poster/elemental/brand.ts):
 * a calm, healthy place, and the pixels that corrupt it. On the certificate
 * the team's place is whole again, and it dissolves into the paper in
 * pixels, a few of the element's colour drifting off. Trirong for Thai,
 * Space Mono for small [tags]. The Elemental logotype heads the text, Big
 * signs it, the organisers and sponsors sit at the foot (no CSII until CSII
 * approves), and an approved project gets a QR to its gallery page.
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

const LOGO = CERT_LOGOS;
const SPONSOR_LOGOS = CERT_SPONSOR_LOGOS;

const PAPER = EL.cream;
const INK = EL.ink;
const INK_SOFT = EL.inkSoft;
const INK_FAINT = "rgba(29,33,31,0.55)";

/** The loud pixels for each element, hottest first. */
const PIXELS: Record<ElementKey, readonly string[]> = {
  fire: EL_FIRE,
  water: [EL.toxicCyan, "#1f7f7a", EL.toxicGreen, "#8fe3dc"],
  earth: [EL.toxicRust, EL.burnt, "#8a5a32", EL.char],
  air: [EL.toxicYellow, EL.ash, EL.smoke, EL.smokeDark],
  aether: [EL.aetherViolet, EL.aetherLilac, EL.aetherGrey, "#6a54c9"],
};

/**
 * How the loose pieces travel across the cut, per unit away from the photo
 * (negative is up on the A4, left on the story): fire rises, water and earth
 * sink, air lifts a little, aether goes straight out.
 */
const DRIFT: Record<ElementKey, number> = { fire: -0.45, water: 0.3, earth: 0.4, air: -0.2, aether: 0 };

/** With no element the certificate takes the key visual: the river, and fire's pixels. */
const look = (element: ElementKey | null) => ({
  photo: CERT_PHOTOS[element ?? "water"],
  pixels: element ? PIXELS[element] : EL_FIRE,
  drift: DRIFT[element ?? "water"],
});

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

/** The three prizes carry a pixel numeral in the medal's colour: gold, silver, bronze. */
const MEDAL = ["#c8a24a", "#8f969d", "#b5713c"] as const;
const placeOf = (kind: CertificateContent["kind"]): 0 | 1 | 2 | 3 => (kind === "first" ? 1 : kind === "second" ? 2 : kind === "third" ? 3 : 0);
const DIGITS: Record<1 | 2 | 3, readonly string[]> = {
  1: ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  2: ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  3: ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
};

/**
 * A big pixel numeral, 7 cells tall, its right edge at `rightX`. Like the
 * photo, it breaks up toward the right, with a few of the element's pixels
 * in it.
 */
function pixelDigit(ctx: Ctx, n: 1 | 2 | 3, rightX: number, y0: number, cell: number, color: string, pixels: readonly string[], seed: string) {
  const rows = DIGITS[n];
  const lastCol = Math.max(...rows.map((r) => r.lastIndexOf("1")));
  const x0 = rightX - (lastCol + 1) * cell;
  const rnd = random(`digit:${seed}`);
  // A small numeral (the story) keeps coarser grains and loses fewer, so it still reads.
  const sub = cell >= 30 ? 4 : 2;
  const loss = cell >= 30 ? 0.5 : 0.28;
  const s = cell / sub;
  rows.forEach((row, r) =>
    [...row].forEach((on, col) => {
      if (on !== "1") return;
      for (let sy = 0; sy < sub; sy++) {
        for (let sx = 0; sx < sub; sx++) {
          const t = (col + sx / sub) / 5;
          if (rnd() < 0.03 + loss * t * t) continue;
          ctx.fillStyle = rnd() < 0.07 ? pixels[Math.floor(rnd() * pixels.length)] : color;
          ctx.fillRect(x0 + col * cell + sx * s, y0 + r * cell + sy * s, Math.ceil(s), Math.ceil(s));
        }
      }
    }),
  );
}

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

type Box = { x: number; y: number; w: number; h: number };

/** Separate layers for the page's tilt: the photo, and the loose pieces at three depths (far to near). */
type Parts = { photo: Ctx; depths: [Ctx, Ctx, Ctx] };

/**
 * The team's place, whole, dissolving into the paper. The photo is solid up
 * to `solid` along `axis`, then breaks into cells that thin out and fade
 * until `end`, where only paper is left; a few pixels of the element's
 * colour drift further. `overlay` paints over the photo (shades for the
 * tags) before the dissolve, so no seam shows.
 */
async function fadingPhoto(
  ctx: Ctx,
  photo: { file: string; focus: number },
  box: Box,
  opts: {
    axis: "x" | "y";
    solid: number;
    end: number;
    cell: number;
    colors: readonly string[];
    seed: string;
    /** Which way the loose pieces travel, across the cut axis per unit along it: fire rises, water and earth sink. */
    drift: number;
    overlay?: (o: Ctx) => void;
    /** For the page's tilt: draw the photo and each depth of loose pieces on its own layer instead of `ctx`. */
    parts?: Parts;
  },
) {
  const { axis, solid, end, cell, colors, seed, drift } = opts;
  const img = await image(photo.file);
  // Draw at the canvas's own resolution, so the 300 dpi PDF keeps its detail.
  const k = ctx.getTransform().a;
  const off = createCanvas(Math.ceil(box.w * k), Math.ceil(box.h * k));
  const o = off.getContext("2d");
  o.scale(k, k);
  const scale = Math.max(box.w / img.width, box.h / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  o.drawImage(img, (box.w - w) * (axis === "x" ? photo.focus : 0.5), (box.h - h) * (axis === "y" ? photo.focus : 0.5), w, h);
  // A little less colour and a warm veil, like an old print.
  o.globalCompositeOperation = "saturation";
  o.globalAlpha = 0.15;
  o.fillStyle = "#808080";
  o.fillRect(0, 0, box.w, box.h);
  o.globalCompositeOperation = "source-over";
  o.globalAlpha = 0.04;
  o.fillStyle = PAPER;
  o.fillRect(0, 0, box.w, box.h);
  o.globalAlpha = 1;
  opts.overlay?.(o);

  // An untouched copy, for the pieces that lift off, and a coarse one to read colours from.
  const src = createCanvas(off.width, off.height);
  src.getContext("2d").drawImage(off, 0, 0);
  const SAMPLE = 6;
  const sw = Math.ceil(box.w / SAMPLE);
  const sh = Math.ceil(box.h / SAMPLE);
  const small = createCanvas(sw, sh);
  small.getContext("2d").drawImage(src, 0, 0, sw, sh);
  const pixels = small.getContext("2d").getImageData(0, 0, sw, sh).data;
  /** The photo's colour at a point on the page, and how light it is (0 to 1). */
  const photoAt = (px: number, py: number) => {
    const ix = Math.max(0, Math.min(sw - 1, Math.floor((px - box.x) / SAMPLE)));
    const iy = Math.max(0, Math.min(sh - 1, Math.floor((py - box.y) / SAMPLE)));
    const i = (iy * sw + ix) * 4;
    const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]] as const;
    return { rgb, light: (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255 };
  };

  // The mask: solid, then grains that drop out, ever fewer. The edge wanders
  // (a few slow waves across the rows), and grains come in mixed sizes, so it
  // breaks up like a real print, not an even dither. Each grain is whole or
  // absent, so the photo keeps its colour as it thins.
  const mask = createCanvas(off.width, off.height);
  const m = mask.getContext("2d");
  m.scale(k, k);
  m.fillStyle = "#000";
  const rnd = random(`fade:${seed}`);
  const lanes = Math.ceil((axis === "x" ? box.h : box.w) / cell);
  const span = end - solid;
  const waves = [0, 1, 2].map(() => rnd() * Math.PI * 2);
  const wander = (lane: number) => {
    const p = lane * cell;
    return Math.sin(p / 157 + waves[0]) * 0.5 + Math.sin(p / 61 + waves[1]) * 0.3 + Math.sin(p / 19 + waves[2]) * 0.2;
  };
  const grainSize = () => {
    const r = rnd();
    return r < 0.06 ? cell * 4 : r < 0.18 ? cell * 3 : r < 0.42 ? cell * 2 : cell;
  };
  /** A grain at `along` on the cut axis, in row `lane`; `origin` is where (0, 0) of `g` sits on the page. */
  const rect = (g: SKRSContext2D, along: number, lane: number, size: number, origin: { x: number; y: number }) => {
    if (axis === "x") g.fillRect(along - origin.x, box.y - origin.y + lane * cell, size, size);
    else g.fillRect(box.x - origin.x + lane * cell, along - origin.y, size, size);
  };
  const edges: { from: number; to: number }[] = [];
  for (let lane = 0; lane < lanes; lane++) {
    const w = wander(lane);
    const from = solid + w * span * 0.22;
    // Some rows reach further than others; none past `end`.
    const to = Math.min(end, from + span * (0.55 + 0.45 * rnd()));
    edges.push({ from, to });
    if (axis === "x") m.fillRect(0, lane * cell, from - box.x, cell);
    else m.fillRect(lane * cell, 0, cell, from - box.y);
    for (let along = from; along < to; along += cell) {
      const t = (along - from) / (to - from);
      if (rnd() > Math.pow(1 - t, 1.8)) continue;
      rect(m, along, lane, grainSize(), box);
    }
  }
  o.setTransform(1, 0, 0, 1, 0, 0);
  o.globalCompositeOperation = "destination-in";
  o.drawImage(mask, 0, 0);
  (opts.parts?.photo ?? ctx).drawImage(off, box.x, box.y, box.w, box.h);

  /** The element's colour, mixed a little toward the photo's colour under it, so the dots belong to the place. */
  const dot = (px: number, py: number, mix: number) => {
    const hex = colors[Math.floor(rnd() * colors.length)];
    const c = [1, 3, 5].map((j) => parseInt(hex.slice(j, j + 2), 16));
    const under = photoAt(px, py).rgb;
    const m = c.map((v, j) => Math.round(v * (1 - mix) + under[j] * mix));
    return `rgb(${m[0]},${m[1]},${m[2]})`;
  };
  /** Page position of a point `along` the cut axis in row `cross` (page units across). */
  const at = (along: number, cross: number) => (axis === "x" ? { px: along, py: cross } : { px: cross, py: along });
  const crossOf = (lane: number) => (axis === "x" ? box.y : box.x) + lane * cell;

  // Pieces of the photo itself lift off the edge and drift, in three depths:
  // far ones small and barely moved, near ones bigger and carried furthest,
  // so the edge reads in depth. Light parts (sky, water) let go more easily
  // and travel further than dark ones (trees, ground).
  const layers = [
    { n: 1.2, min: 1, max: 2, reach: 0.12, alpha: 0.85, dots: 0.03 },
    { n: 0.5, min: 2, max: 4, reach: 0.3, alpha: 1, dots: 0.016 },
    { n: 0.16, min: 4, max: 8, reach: 0.55, alpha: 1, dots: 0.006 },
  ];
  for (const [depth, layer] of layers.entries()) {
    const g = opts.parts?.depths[depth] ?? ctx;
    const pieces = Math.round(lanes * layer.n);
    for (let i = 0; i < pieces; i++) {
      const lane = Math.floor(rnd() * lanes);
      const { from } = edges[lane];
      const fromAlong = from - Math.pow(rnd(), 1.5) * span * 0.35;
      const p0 = at(fromAlong, crossOf(lane));
      const { light } = photoAt(p0.px, p0.py);
      if (rnd() > 0.35 + light * 0.65) continue;
      const size = cell * (layer.min + Math.floor(rnd() * (layer.max - layer.min + 1)));
      const travel = span * layer.reach * (0.4 + light * 0.6) * (0.5 + rnd());
      const toAlong = fromAlong + travel;
      if (toAlong + size > end) continue;
      const toCross = crossOf(lane) + travel * drift + (rnd() - 0.5) * size * 2;
      const p1 = at(toAlong, toCross);
      g.globalAlpha = layer.alpha * (1 - (travel / span) * 0.35);
      g.drawImage(src, (p0.px - box.x) * k, (p0.py - box.y) * k, size * k, size * k, p1.px, p1.py, size, size);
    }
    // Between the depths, the element's colour, in step with the pieces.
    const count = Math.round(lanes * (span / cell) * layer.dots);
    for (let i = 0; i < count; i++) {
      const lane = Math.floor(rnd() * lanes);
      const { from, to } = edges[lane];
      const t = Math.pow(rnd(), 1.1);
      const along = Math.round((from - span * 0.12 + t * (to - from + span * 0.12)) / cell) * cell;
      const travel = span * layer.reach * 0.3 * t;
      const p = at(along, crossOf(lane) + travel * drift);
      const r = rnd();
      const size = cell * (r < 0.15 ? 2 : 1) * (layer.min > 2 ? 2 : 1);
      g.globalAlpha = Math.max(0.45, 1 - t * 0.6) * layer.alpha;
      g.fillStyle = dot(p.px, p.py, 0.3);
      g.fillRect(p.px, p.py, size, size);
    }
    g.globalAlpha = 1;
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
  ctx.fillStyle = "rgba(184,48,26,0.2)";
  ctx.textAlign = "center";
  const span = Math.hypot(width, height);
  for (let y = -span / 2; y < span / 2; y += size * 2.4) {
    ctx.fillText("ตัวอย่าง · SAMPLE · ตัวอย่าง · SAMPLE · ตัวอย่าง · SAMPLE", 0, y);
  }
  ctx.restore();
}

/** The element's name large and its tag small: "ธาตุน้ำ" over "WATER", or on the English certificate "Water" over "ELEMENT". */
function elementWords(element: ElementKey | null, lang: CertificateLang = "th"): { th: string; en: string } | null {
  const e = element ? ELEMENTAL.elements.find((x) => x.key === element) : null;
  if (!e) return null;
  return lang === "en" ? { th: e.en, en: "ELEMENT" } : { th: `ธาตุ${e.th}`, en: e.en.toUpperCase() };
}

const accentOf = (element: ElementKey | null) => (element ? ELEMENT_ICON_COLOR[element] : EL.flameCore);

/**
 * Big's signature in ink over a hairline, then the name and title. The
 * public demo never draws it (a note marks the place, over a dashed line);
 * a real certificate whose image won't load keeps the plain line.
 */
async function drawSignature(ctx: Ctx, c: CertificateContent, x: number, lineY: number, width: number, sizes: { sigH: number; name: number; title: number }) {
  const signer = c.signer ?? CERT_SIGNER_FALLBACK;
  const sigBytes = c.sample ? null : signer.signature;
  if (sigBytes) {
    const raw = await loadImage(Buffer.from(sigBytes));
    const ink = tint(raw, "#1b2a4a", true);
    const h = sizes.sigH;
    const w = Math.min(width, (ink.width / ink.height) * h);
    const hh = (ink.height / ink.width) * w;
    ctx.drawImage(ink as unknown as Image, x - w * 0.04, lineY - hh + hh * 0.18, w, hh);
  } else if (c.sample) {
    ctx.font = font(Math.round(sizes.title * 0.8), MONO);
    ctx.fillStyle = INK_FAINT;
    ctx.fillText("[ SIGNED ON THE REAL CERTIFICATE ]", x, lineY - sizes.sigH * 0.3);
  }
  ctx.strokeStyle = "rgba(29,33,31,0.45)";
  ctx.lineWidth = 1.5;
  ctx.setLineDash(c.sample ? [6, 6] : []);
  ctx.beginPath();
  ctx.moveTo(x, lineY);
  ctx.lineTo(x + width, lineY);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = font(sizes.name, REGULAR);
  ctx.fillStyle = INK;
  ctx.fillText(signer.name, x, lineY + sizes.name * 1.45);
  // The title stays inside the signature's width, so a longer English title never runs into the logos beside it.
  const title = CERT_TEXT[c.lang ?? "th"].signerTitle ?? signer.title;
  ctx.font = font(fitSize(ctx, title, REGULAR, sizes.title, 13, width), REGULAR);
  ctx.fillStyle = INK_SOFT;
  ctx.fillText(title, x, lineY + sizes.name * 1.45 + sizes.title * 1.5);
}

/** A QR in ink at (x, y), `size` square; its label sits to the left, right-aligned. Returns the label's left edge. */
function drawGalleryQr(ctx: Ctx, url: string, x: number, y: number, size: number, accent: string, lang: CertificateLang): number {
  const [line1, line2] = CERT_TEXT[lang].qr;
  const qr = qrMatrix(url);
  const cell = size / qr.size;
  ctx.fillStyle = INK;
  for (let r = 0; r < qr.size; r++) {
    for (let col = 0; col < qr.size; col++) {
      if (qr.isDark(r, col)) ctx.fillRect(x + col * cell, y + r * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  const lx = x - 22;
  ctx.textAlign = "right";
  ctx.font = font(14, MONO);
  ctx.fillStyle = accent;
  ctx.fillText("[ SCAN ]", lx, y + 24);
  ctx.font = font(20, REGULAR);
  ctx.fillStyle = INK;
  ctx.fillText(line1, lx, y + 60);
  const w1 = ctx.measureText(line1).width;
  ctx.fillStyle = INK_SOFT;
  ctx.fillText(line2, lx, y + 90);
  ctx.textAlign = "left";
  return lx - w1;
}

/** Sponsors in one row from `x` to `right`, all the same height (at most `maxH`), centred on `mid`. */
async function drawSponsors(ctx: Ctx, x: number, right: number, mid: number, maxH: number) {
  const sponsors = await Promise.all(SPONSOR_LOGOS.map((f) => image(f)));
  const gap = 26;
  const capW = maxH * 3;
  let h = maxH;
  const rowW = (hh: number) => sponsors.reduce((sum, s) => sum + Math.min(capW, (s.width / s.height) * hh), 0) + gap * (sponsors.length - 1);
  while (rowW(h) > right - x && h > 18) h -= 2;
  ctx.save();
  ctx.globalCompositeOperation = "multiply";
  let bx = x;
  for (const s of sponsors) bx += drawLogo(ctx, s, bx, mid, h, capW) + gap;
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Landscape A4                                                        */
/* ------------------------------------------------------------------ */

/** Layout units: A4 landscape at 150 dpi. `scale` 2 gives 300 dpi for print. */
const A4 = { width: 1754, height: 1240 };

/** The A4. With `parts`, `ctx` gets only the paper's print (text, logos, grain, no paper colour) and the rest goes to the parts. */
async function drawLandscape(ctx: Ctx, c: CertificateContent, parts?: Parts) {
  const { width: W, height: H } = A4;
  const L = look(c.element);
  const lang = c.lang ?? "th";
  const words = elementWords(c.element, lang);
  const accent = accentOf(c.element);
  const seed = `${c.serial}:${c.name}`;
  ctx.textBaseline = "alphabetic";

  if (!parts) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
  }

  // The place: solid to x = 470, grained away into the paper by x = 760, before the text at 820.
  const shade = (o: Ctx) => {
    const foot = o.createLinearGradient(0, 760, 0, H);
    foot.addColorStop(0, "rgba(12,13,12,0)");
    foot.addColorStop(1, "rgba(12,13,12,0.72)");
    o.fillStyle = foot;
    o.fillRect(0, 760, 820, H - 760);
    const head = o.createLinearGradient(0, 0, 0, 240);
    head.addColorStop(0, "rgba(12,13,12,0.45)");
    head.addColorStop(1, "rgba(12,13,12,0)");
    o.fillStyle = head;
    o.fillRect(0, 0, 820, 240);
  };
  await fadingPhoto(ctx, L.photo, { x: 0, y: 0, w: 820, h: H }, { axis: "x", solid: 470, end: 770, cell: 3, colors: L.pixels, seed, drift: L.drift, overlay: shade, parts });

  ctx.font = font(18, MONO);
  ctx.fillStyle = EL.cream;
  ctx.fillText(`[ ${ELEMENTAL.series.toUpperCase()} ]`, 56, 84);
  ctx.fillStyle = EL.creamSoft;
  ctx.fillText(`// ${ELEMENTAL.edition.toUpperCase()} ${ELEMENTAL.startDate.slice(0, 4)}`, 56, 112);
  if (c.element) drawIcon(ctx, c.element, 64, 880, 14, true);
  if (words) {
    ctx.font = font(68, LIGHT);
    ctx.fillStyle = EL.cream;
    ctx.fillText(words.th, 56, 1118);
    ctx.font = font(20, MONO);
    ctx.fillStyle = accent;
    ctx.fillText(`[ ${words.en} ]`, 60, 1166);
  }

  // The text column.
  const x = 820;
  const right = W - 100;
  const maxW = right - x;

  drawLogo(ctx, await image(LOGO.elementalDark), x, 120, 96);

  const kind = certificateCopy(c.kind, c.element, lang);
  const place = placeOf(c.kind);
  // A prize's title is a little smaller, to leave room for its numeral.
  ctx.font = font(place ? 112 : 124, LIGHT);
  ctx.fillStyle = INK;
  ctx.fillText(CERT_COPY.title, x - 6, 322);
  if (place) {
    // The three prizes (Angpao, 2026-12-13): a big pixel numeral, "Place" at its bottom right, no other award line.
    const cell = 38;
    const top = 140;
    ctx.font = font(52, ITALIC);
    const placeW = ctx.measureText("Place").width;
    pixelDigit(ctx, place, right - placeW - 16, top, cell, MEDAL[place - 1], L.pixels, seed);
    ctx.fillStyle = INK;
    ctx.fillText("Place", right - placeW, top + 7 * cell);
  } else if (c.kind === "element") {
    // The element's winner: a larger award line, and the element's icon beside the title.
    ctx.font = font(54, ITALIC);
    ctx.fillStyle = INK;
    ctx.fillText(kind.award, x, 398);
    if (c.element) drawIcon(ctx, c.element, right - 9 * 18, 210, 18, true);
  } else {
    // Quiet for taking part, larger and in ink for Demo Day.
    ctx.font = font(kind.prize ? 52 : 38, ITALIC);
    ctx.fillStyle = kind.prize ? INK : INK_SOFT;
    ctx.fillText(kind.award, x, kind.prize ? 392 : 384);
  }

  ctx.font = font(26, REGULAR);
  ctx.fillStyle = INK_SOFT;
  ctx.fillText(CERT_TEXT[lang].presented, x, 460);

  const name = printable(c.name, 60);
  const fitted = fitName(ctx, name, maxW, 108, 64, 72);
  ctx.font = font(fitted.size, LIGHT);
  ctx.fillStyle = INK;
  let y = 460 + 30 + fitted.size * 0.95;
  const step = fitted.size * 1.1;
  fitted.lines.forEach((line, i) => ctx.fillText(line, x - fitted.size * 0.03, y + i * step));
  y += (fitted.lines.length - 1) * step;

  // The rule under the name, starting with three of the element's pixels.
  y += 38;
  L.pixels.slice(0, 3).forEach((color, i) => {
    ctx.fillStyle = place ? MEDAL[place - 1] : color;
    ctx.fillRect(x + i * 14, y - 5, 10, 10);
  });
  ctx.fillStyle = "rgba(29,33,31,0.25)";
  ctx.fillRect(x + 50, y - 1, maxW - 50, 2);

  y += 62;
  const body = kind.body;
  ctx.font = font(fitSize(ctx, body, REGULAR, 29, 22, maxW), REGULAR);
  ctx.fillStyle = INK;
  ctx.fillText(body, x, y);

  // Team, element and dates as labelled fields.
  y += 70;
  const fields: { label: string; value: string; color: string; w: number }[] = [];
  if (c.teamName) fields.push({ label: "[ TEAM ]", value: teamLine(printable(c.teamName, 48), lang), color: INK, w: 0 });
  if (words) fields.push({ label: "[ ELEMENT ]", value: words.th, color: INK, w: 150 });
  fields.push({ label: "[ DATES ]", value: eventDates(lang), color: INK, w: lang === "en" ? 300 : 260 });
  const fixed = fields.reduce((a, f) => a + f.w, 0) + (fields.length - 1) * 40;
  let fx = x;
  for (const f of fields) {
    const w = f.w || maxW - fixed;
    ctx.font = font(15, MONO);
    ctx.fillStyle = INK_FAINT;
    ctx.fillText(f.label, fx, y);
    ctx.font = font(fitSize(ctx, f.value, REGULAR, 30, 20, w), REGULAR);
    ctx.fillStyle = f.color;
    ctx.fillText(f.value, fx, y + 42);
    fx += w + 40;
  }

  // The foot: Big's signature, the organisers, the gallery QR; then the sponsors.
  const sigLine = 1020;
  await drawSignature(ctx, c, x, sigLine, 290, { sigH: 92, name: 20, title: 17 });
  let rx = right;
  if (c.galleryUrl) {
    const size = 116;
    rx = drawGalleryQr(ctx, c.galleryUrl, right - size, sigLine - 84, size, accent, lang) - (lang === "en" ? 28 : 48);
  }
  // The organisers, stacked, ending at rx.
  const ps = await image(LOGO.passionseedLockup);
  const nd = await image(LOGO.nextDecadeDark);
  const psW = (ps.width / ps.height) * 44;
  const ndW = (nd.width / nd.height) * 54;
  const orgX = rx - Math.max(psW, ndW);
  ctx.font = font(14, MONO);
  ctx.fillStyle = INK_FAINT;
  ctx.fillText(CERT_TEXT[lang].organisers, orgX, sigLine - 72);
  drawLogo(ctx, ps, orgX, sigLine - 28, 44);
  drawLogo(ctx, nd, orgX, sigLine + 32, 54);

  // No CSII: the share posters leave it out until CSII approves (Big, 2026-11-28), and no approval is on record.
  const rowTop = 1124;
  ctx.fillStyle = "rgba(29,33,31,0.15)";
  ctx.fillRect(x, rowTop, maxW, 1.5);
  ctx.font = font(14, MONO);
  ctx.fillStyle = INK_FAINT;
  ctx.fillText(CERT_TEXT[lang].sponsors, x, rowTop + 62);
  await drawSponsors(ctx, x + 150, right, rowTop + 56, 34);

  grain(ctx, 0, 0, W, H, 0.06, seed);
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

/**
 * A certificate in layers for the page's tilt, stacked in one WebP (full
 * width, one image height per layer, transparent between): the photo, the
 * print on the paper (text, logos, grain; the paper colour is the page's),
 * then the loose pieces far, mid and near. The page moves them apart as the
 * card tilts.
 */
async function renderLayers(W: number, H: number, draw: (print: Ctx, parts: Parts) => Promise<void>): Promise<Buffer> {
  ensureFonts();
  const layer = () => createCanvas(W, H);
  const print = layer();
  const photo = layer();
  const depths = [layer(), layer(), layer()] as const;
  await draw(print.getContext("2d"), {
    photo: photo.getContext("2d"),
    depths: [depths[0].getContext("2d"), depths[1].getContext("2d"), depths[2].getContext("2d")],
  });
  const sheet = createCanvas(W, H * CERT_LAYER_COUNT);
  const g = sheet.getContext("2d");
  [photo, print, ...depths].forEach((l, i) => g.drawImage(l, 0, H * i));
  return sheet.toBuffer("image/webp", 88);
}

/** The A4 in the tilt's layers (1754 x 1240 each). */
export function renderCertificateLayers(c: CertificateContent): Promise<Buffer> {
  return renderLayers(A4.width, A4.height, (print, parts) => drawLandscape(print, c, parts));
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

const STORY = { width: 1080, height: 1920 };

/** The 9:16 card for an IG Story as a PNG. */
export async function renderCertificateStory(c: CertificateContent): Promise<Buffer> {
  ensureFonts();
  const canvas = createCanvas(STORY.width, STORY.height);
  await drawStory(canvas.getContext("2d"), c);
  return canvas.toBuffer("image/png");
}

/** The story in the tilt's layers (1080 x 1920 each). */
export function renderCertificateStoryLayers(c: CertificateContent): Promise<Buffer> {
  return renderLayers(STORY.width, STORY.height, (print, parts) => drawStory(print, c, parts));
}

/** The story. With `parts`, as drawLandscape: `ctx` gets only the print and the rest goes to the parts. */
async function drawStory(ctx: Ctx, c: CertificateContent, parts?: Parts) {
  const W = STORY.width;
  const H = STORY.height;
  const L = look(c.element);
  const lang = c.lang ?? "th";
  const words = elementWords(c.element, lang);
  const accent = accentOf(c.element);
  const seed = `${c.serial}:${c.name}:story`;
  ctx.textBaseline = "alphabetic";
  if (!parts) {
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);
  }

  // The place across the top, grained away into the paper by y = 900.
  const shade = (o: Ctx) => {
    const g = o.createLinearGradient(0, 0, 0, 640);
    g.addColorStop(0, "rgba(12,13,12,0.6)");
    g.addColorStop(0.5, "rgba(12,13,12,0.08)");
    g.addColorStop(1, "rgba(12,13,12,0)");
    o.fillStyle = g;
    o.fillRect(0, 0, W, 640);
  };
  await fadingPhoto(ctx, L.photo, { x: 0, y: 0, w: W, h: 940 }, { axis: "y", solid: 640, end: 910, cell: 3, colors: L.pixels, seed, drift: L.drift * 0.6, overlay: shade, parts });

  // IG covers about the top 250 px and the bottom 200 px: everything to read sits between.
  const x = 80;
  const right = W - x;
  const maxW = right - x;
  ctx.font = font(26, MONO);
  ctx.fillStyle = EL.cream;
  ctx.fillText(`[ ${ELEMENTAL.series.toUpperCase()} ]`, x, 300);
  ctx.fillStyle = EL.creamSoft;
  ctx.fillText(`// ${ELEMENTAL.edition.toUpperCase()} ${ELEMENTAL.startDate.slice(0, 4)}`, x, 340);
  if (c.element) drawIcon(ctx, c.element, right - 9 * 20, 262, 20, true);

  let y = 1000;
  drawLogo(ctx, await image(LOGO.elementalDark), x, y, 88);
  ctx.font = font(20, MONO);
  ctx.fillStyle = EL.ember;
  ctx.textAlign = "right";
  const kind = certificateCopy(c.kind, c.element, lang);
  const place = placeOf(c.kind);
  if (place) {
    // A prize: the pixel numeral with "Place" at its bottom right, the tag under them.
    ctx.fillText("[ CERTIFICATE ]", right, y + 62);
    ctx.font = font(40, ITALIC);
    const placeW = ctx.measureText("Place").width;
    ctx.fillStyle = INK;
    ctx.fillText("Place", right, y + 24);
    pixelDigit(ctx, place, right - placeW - 12, y + 24 - 7 * 16, 16, MEDAL[place - 1], L.pixels, seed);
  } else {
    ctx.fillText("[ CERTIFICATE ]", right, y - 6);
    ctx.fillStyle = kind.prize ? INK : INK_FAINT;
    ctx.fillText(`[ ${kind.award.toUpperCase()} ]`, right, y + 24);
  }
  y += 20;
  ctx.textAlign = "left";

  // The block (name, team, element, two body lines) must end above the signature (its ink starts near 1590).
  const name = printable(c.name, 60);
  const rest = 86 + (c.teamName ? 60 : 0) + (words ? 60 : 0) + 42;
  const ends = (size: number, lines: number) => y + 70 + size * 0.98 + (lines - 1) * size * 1.08 + rest;
  let fitted = fitName(ctx, name, maxW, 120, 76, 84);
  while (ends(fitted.size, fitted.lines.length) > 1560 && fitted.size > 56) {
    const smaller = fitted.size - 4;
    ctx.font = font(smaller, LIGHT);
    fitted = { size: smaller, lines: ctx.measureText(name).width <= maxW ? [name] : (nameLines(ctx, name, maxW) ?? [name]) };
  }
  ctx.font = font(fitted.size, LIGHT);
  ctx.fillStyle = INK;
  y += 70 + fitted.size * 0.98;
  const step = fitted.size * 1.08;
  fitted.lines.forEach((line, i) => ctx.fillText(line, x - fitted.size * 0.03, y + i * step));
  y += (fitted.lines.length - 1) * step + 86;

  if (c.teamName) {
    const team = teamLine(printable(c.teamName, 48), lang);
    ctx.font = font(fitSize(ctx, team, REGULAR, 44, 28, maxW), REGULAR);
    ctx.fillStyle = INK;
    ctx.fillText(team, x, y);
    y += 60;
  }
  if (words) {
    ctx.font = font(40, REGULAR);
    ctx.fillStyle = accent;
    ctx.fillText(words.th, x, y);
    const w = ctx.measureText(words.th).width;
    ctx.font = font(22, MONO);
    ctx.fillStyle = INK_FAINT;
    ctx.fillText(`/ ${words.en}`, x + w + 18, y);
    y += 60;
  }
  const body = kind.storyBody;
  ctx.font = font(fitSize(ctx, body, REGULAR, 28, 22, maxW), REGULAR);
  ctx.fillStyle = INK_SOFT;
  ctx.fillText(body, x, y);
  ctx.fillText(eventDates(lang), x, y + 42);

  // Signature, then our logos, above IG's reply bar.
  const sigLine = 1690;
  await drawSignature(ctx, c, x, sigLine, 300, { sigH: 92, name: 22, title: 18 });
  const ps = await image(LOGO.passionseedLockup);
  const nd = await image(LOGO.nextDecadeDark);
  const ndW = (nd.width / nd.height) * 56;
  const psW = (ps.width / ps.height) * 44;
  drawLogo(ctx, nd, right - ndW, sigLine - 30, 56);
  drawLogo(ctx, ps, right - ndW - 34 - psW, sigLine - 30, 44);

  grain(ctx, 0, 0, W, H, 0.07, seed);
  if (c.sample) sampleMark(ctx, W, H, 64);
}
