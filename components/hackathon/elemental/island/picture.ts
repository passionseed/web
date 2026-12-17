import "server-only";

import path from "node:path";

import { createCanvas, GlobalFonts } from "@napi-rs/canvas";

import type { Orientation } from "@/lib/elemental/island/layout";
import type { NameFont } from "@/lib/elemental/island/names";
import { renderIsland } from "@/lib/elemental/island/render";
import { buildElementalScene } from "@/lib/elemental/island/scene";
import type { ElementalPublicIsland } from "@/lib/supabase/elemental";

/**
 * The island PNG for /hackathon/island/png: the same compositor the Discord
 * bot posts (lib/elemental/island), drawn at scale 1 at request time. The page
 * upscales it with nearest-neighbour. Numbers, booleans, element keys and each
 * team's project name reach the scene; the name is drawn on its plot in place
 * of the number (Big, 2026-12-05), in Bai Jamjuree Bold on @napi-rs/canvas,
 * the same font and canvas the bot uses, so Discord and the page show the same
 * labels. The fonts reach the serverless bundle through next.config.ts
 * outputFileTracingIncludes; when they or the canvas fail, plot numbers.
 *
 * Node only: the compositor reaches SHIFT's encodePng, which uses node:zlib.
 */

const NAME_FAMILY = "Elemental Island Names";
const FONT_FILE = path.join(process.cwd(), "lib/shift-round/certificate/fonts/BaiJamjuree-Bold.ttf");
let names: NameFont | null | undefined;

/** The names font, registered once; null (numbers on the plots) when it cannot load. */
export function islandNameFont(): NameFont | null {
  if (names !== undefined) return names;
  try {
    names = GlobalFonts.registerFromPath(FONT_FILE, NAME_FAMILY) ? { createCanvas: (w, h) => createCanvas(w, h), family: NAME_FAMILY } : null;
  } catch {
    names = null;
  }
  if (!names) console.error("[elemental-island] names font not loaded: plot numbers");
  return names;
}

export function parseOrientation(value: unknown): Orientation {
  return value === "portrait" ? "portrait" : "landscape";
}

export function islandPng(island: Pick<ElementalPublicIsland, "plots" | "health">, layout: Orientation): Buffer {
  const scene = buildElementalScene(
    island.plots.map((p) => ({ slot: p.slot, element: p.element, counted: p.counted, lit: p.lit, badges: p.badges, name: p.projectName }))
  );
  return renderIsland(scene, { layout, health: island.health, names: islandNameFont() ?? undefined }).png;
}
