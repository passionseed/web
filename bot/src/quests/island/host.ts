/**
 * P'Seed, the island's host, as Discord pictures: a small portrait for the
 * cards P'Seed speaks in (a section thumbnail, see hostView) and the guild
 * avatar (../identity.ts). Drawn from the website's own grids
 * (lib/shift-island/seed-art.ts, the same pixel character as Career Radar's
 * guide), scaled by whole numbers with no smoothing so every pixel stays
 * square, on the cozy island's parchment. Encoded with the island picture's
 * own PNG encoder. Pure: no Discord or database calls.
 */
import { AttachmentBuilder } from "discord.js";

import { HOST_GRID, HOST_GRIDS, HOST_PALETTE, type HostFrame } from "@/lib/shift-island/seed-art";

import type { Block, View } from "../view";
import { encodePng } from "./render";

/** The attachment's name, as the cards reference it. */
export const HOST_PNG = "pseed.png";
/** Alt text: who it is, for screen readers. */
export const HOST_ALT = "P'Seed";

/**
 * The cozy island's colours (components/shift/island/island.module.css,
 * --cz-*): parchment behind P'Seed, a walnut edge around it.
 */
export const COZY = {
  paper: "#e8d4a8",
  paperHi: "#f2e4c2",
  walnut: "#5a3a24",
  outline: "#2b1a10",
} as const;

/** P'Seed's moods in Discord: the frame each one holds. */
export type HostMood = "idle" | "happy" | "wink";
const MOOD_FRAME: Record<HostMood, HostFrame> = { idle: "idle", happy: "cheer", wink: "wink" };

/** Little-endian RGBA in one word, as encodePng reads it; null for transparent. */
function word(hex: string | undefined): number | null {
  const m = hex ? /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex) : null;
  if (!m) return null;
  return ((0xff << 24) | (parseInt(m[3], 16) << 16) | (parseInt(m[2], 16) << 8) | parseInt(m[1], 16)) >>> 0;
}

/**
 * One frame of P'Seed, `scale` screen pixels per grid cell, with `pad` cells
 * of parchment around it and a `border` of walnut (outline outside, walnut
 * inside) in screen pixels. Square.
 */
export function hostPixels(frame: HostFrame, scale: number, pad: number, border = 0): { px: Uint32Array; size: number } {
  const k = Math.max(1, Math.floor(scale));
  const inner = (HOST_GRID.w + 2 * pad) * k;
  const size = inner + 2 * border;
  const px = new Uint32Array(size * size).fill(word(COZY.paper)!);
  const outline = word(COZY.outline)!;
  const walnut = word(COZY.walnut)!;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y);
      if (edge < border) px[y * size + x] = edge === 0 ? outline : walnut;
    }
  }
  const grid = HOST_GRIDS[frame];
  const left = border + pad * k;
  for (let gy = 0; gy < HOST_GRID.h; gy++) {
    const row = grid[gy] ?? "";
    for (let gx = 0; gx < HOST_GRID.w; gx++) {
      const color = word(HOST_PALETTE[row[gx] ?? "."]);
      if (color === null) continue;
      for (let dy = 0; dy < k; dy++) {
        const base = (left + gy * k + dy) * size + left + gx * k;
        px.fill(color, base, base + k);
      }
    }
  }
  return { px, size };
}

const portraits = new Map<HostMood, Buffer>();

/**
 * The card portrait: 32 cells at 4x with 2 cells of parchment and a 4px
 * walnut edge, 152 x 152. Drawn once per mood and kept.
 */
export function hostPortraitPng(mood: HostMood = "idle"): Buffer {
  let png = portraits.get(mood);
  if (!png) {
    const { px, size } = hostPixels(MOOD_FRAME[mood], 4, 2, 4);
    png = encodePng(px, size, size);
    portraits.set(mood, png);
  }
  return png;
}

let avatar: Buffer | null = null;

/** The avatar's side in pixels. */
export const AVATAR_SIDE = 256;
/** How far from the centre P'Seed may reach: inside Discord's circle crop, with a little air. */
const AVATAR_RADIUS = AVATAR_SIDE / 2 - 6;

/**
 * The largest whole scale at which every drawn cell of P'Seed, centred on
 * its own drawn area, stays inside the avatar's circle, and where it starts.
 */
export function avatarFit(frame: HostFrame = "idle"): { scale: number; left: number; top: number } {
  const grid = HOST_GRIDS[frame];
  let minX: number = HOST_GRID.w;
  let minY: number = HOST_GRID.h;
  let maxX = -1;
  let maxY = -1;
  grid.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (word(HOST_PALETTE[ch]) === null) return;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    })
  );
  for (let k = 12; k > 1; k--) {
    const left = Math.round(AVATAR_SIDE / 2 - ((minX + maxX + 1) * k) / 2);
    const top = Math.round(AVATAR_SIDE / 2 - ((minY + maxY + 1) * k) / 2);
    const inside = grid.every((row, y) =>
      [...row].every((ch, x) => {
        if (word(HOST_PALETTE[ch]) === null) return true;
        // The cell's far corner from the centre.
        const cx = Math.max(Math.abs(left + x * k - AVATAR_SIDE / 2), Math.abs(left + (x + 1) * k - AVATAR_SIDE / 2));
        const cy = Math.max(Math.abs(top + y * k - AVATAR_SIDE / 2), Math.abs(top + (y + 1) * k - AVATAR_SIDE / 2));
        return Math.hypot(cx, cy) <= AVATAR_RADIUS;
      })
    );
    if (inside) return { scale: k, left, top };
  }
  return { scale: 1, left: (AVATAR_SIDE - HOST_GRID.w) / 2, top: (AVATAR_SIDE - HOST_GRID.h) / 2 };
}

/**
 * The guild avatar: 256 x 256, P'Seed as large as fits Discord's circle crop
 * (nearest neighbour, whole scale), centred on the lighter parchment. No edge.
 */
export function hostAvatarPng(): Buffer {
  if (!avatar) {
    const { scale, left, top } = avatarFit("idle");
    const grid = HOST_GRIDS.idle;
    const out = new Uint32Array(AVATAR_SIDE * AVATAR_SIDE).fill(word(COZY.paperHi)!);
    grid.forEach((row, gy) =>
      [...row].forEach((ch, gx) => {
        const color = word(HOST_PALETTE[ch]);
        if (color === null) return;
        for (let dy = 0; dy < scale; dy++) {
          const y = top + gy * scale + dy;
          if (y < 0 || y >= AVATAR_SIDE) continue;
          const x0 = Math.max(0, left + gx * scale);
          const x1 = Math.min(AVATAR_SIDE, left + (gx + 1) * scale);
          if (x1 > x0) out.fill(color, y * AVATAR_SIDE + x0, y * AVATAR_SIDE + x1);
        }
      })
    );
    avatar = encodePng(out, AVATAR_SIDE, AVATAR_SIDE);
  }
  return avatar;
}

/** A fresh attachment for one message (builders are not shared between messages). */
export function hostAttachment(mood: HostMood = "idle"): AttachmentBuilder {
  return new AttachmentBuilder(hostPortraitPng(mood), { name: HOST_PNG, description: HOST_ALT });
}

/**
 * The card as P'Seed says it: the first body text block becomes a section
 * with P'Seed's portrait on its right, and the portrait is attached. A card
 * with no body text, or one that already carries the portrait, is returned
 * as it is. A drawing that fails leaves the card without the portrait
 * (logged once per process), never without the card.
 */
export function hostView(view: View, mood: HostMood = "idle"): View {
  const blocks = view.blocks ?? [];
  const at = blocks.findIndex((b) => b.kind === "text" && b.text.trim().length > 0);
  if (at < 0 || (view.files ?? []).some((f) => f.name === HOST_PNG)) return view;
  let file: AttachmentBuilder;
  try {
    file = hostAttachment(mood);
  } catch (error) {
    if (!drawFailed) console.error(`[shift-quests] P'Seed portrait skipped: ${(error as Error)?.message ?? "unknown"}`);
    drawFailed = true;
    return view;
  }
  const text = (blocks[at] as Extract<Block, { kind: "text" }>).text;
  const section: Block = { kind: "section", text, thumbnail: HOST_PNG, alt: HOST_ALT };
  return { ...view, blocks: [...blocks.slice(0, at), section, ...blocks.slice(at + 1)], files: [...(view.files ?? []), file] };
}

let drawFailed = false;
