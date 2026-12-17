/**
 * Draws the Elemental island as a PNG, in either layout:
 * - landscape, 1600 x 1152 px at scale 1, for Discord;
 * - portrait, 1152 x 1600 px at scale 1, for the 1080 x 1920 card (E14).
 *
 * Composed here on E04's layouts, with SHIFT's island art, DIGITS, tagRect
 * and encodePng imported read-only. SHIFT's own renderIsland is never called:
 * its layout is internal and cannot turn portrait.
 *
 * Draw order: tiles (plaza included), the country's terrain and landforms
 * (terrain.ts), the well, every tree, healing's paint
 * (healing.ts: the sick look of sectors below full health), then each plot's element flag and lantern,
 * every plot's tag and the badge pips on top. The tag is the team's name
 * (names.ts) when the caller passes a font and the plot has a name, else the
 * plot number (2 x digit pixels).
 *
 * The scene carries numbers, booleans, element keys and each team's project
 * name, and render reads it field by field. Deterministic: the same scene and
 * options (and fonts) always give the same pixels and the same PNG bytes.
 */
import { encodePng } from "../../../bot/src/quests/island/render";
import { spriteSize } from "../../../bot/src/quests/island/scene";

import { paintHealth } from "./healing";
import { elementalLayout, plazaCentrePx, tileAt, type ElementalLayout, type Orientation } from "./layout";
import { paintTerrain } from "./terrain";
import { growLabels, labelRooms, placePlot, type PlotDrawing } from "./overlays";
import { namesFor, type NameFont } from "./names";
import { drawTags, normalizeHealth, readPlots } from "./plots";
import type { ElementalScene } from "./scene";
import { SECTOR_ORDER, type SectorElement } from "./sectors";
import { Surface } from "./surface";

export { encodePng };
// Moved to plots.ts (no PNG encoder, so the browser can load them); kept here for existing callers.
export { drawTags, normalizeHealth, readPlots };

export interface ElementalRenderOptions {
  layout: Orientation;
  /**
   * Health per element sector, 0..1 (healing.ts healthFor). Absent, or 1 for
   * every element, draws the healthy island; a missing element or a value
   * that is not a number counts as 1.
   */
  health?: Partial<Record<SectorElement, number>>;
  /** A canvas and font for team names (names.ts); left out, every plot shows its number. */
  names?: NameFont;
}

export interface ElementalPixels {
  /** Packed RGBA, row-major (SHIFT's packing; encodePng reads it). */
  px: Uint32Array;
  width: number;
  height: number;
  layout: ElementalLayout;
  /** Each plot as drawn, in slot order. */
  plots: PlotDrawing[];
}

export interface RenderedElementalIsland {
  png: Buffer;
  width: number;
  height: number;
  /** Always 1: the layouts are sized to be drawn at native scale. */
  scale: 1;
  orientation: Orientation;
}

/**
 * The island's pixels at scale 1, before PNG encoding: for callers that
 * compose it into a bigger picture (E14 crops portrait to layout.landBoxPx).
 * Throws ElementalSceneError for a bad plot, RenderError for a missing sprite.
 */
export function renderIslandPixels(scene: Pick<ElementalScene, "plots">, options: ElementalRenderOptions): ElementalPixels {
  const orientation: Orientation = options?.layout === "portrait" ? "portrait" : "landscape";
  const layout = elementalLayout(orientation);
  const inputs = readPlots(scene);
  const fitName = namesFor(options?.names, orientation);
  const rooms = fitName ? labelRooms(layout, inputs) : null;
  let plots = inputs.map((p) => {
    const room = rooms?.get(p.slot);
    return placePlot(layout, p, fitName?.(p.name, room && room.left + room.right) ?? null, room);
  });
  if (fitName) plots = growLabels(layout, plots, inputs, labelRooms(layout, inputs, false), (p, room) => fitName(p.name, room));
  const surface = new Surface(layout.width, layout.height);
  const t = layout.tile;

  for (let y = 0; y < layout.rows; y++) {
    for (let x = 0; x < layout.cols; x++) surface.sprite(tileAt(layout, x, y), x * t, y * t);
  }
  // The country's regions and landforms over SHIFT's ground.
  paintTerrain(surface, layout, plots.map((p) => p.slot));
  const centre = plazaCentrePx(layout);
  const well = spriteSize("well");
  surface.sprite("well", Math.round(centre.x - well.w / 2), Math.round(centre.y - well.h / 2));

  for (const p of plots) surface.sprite(p.tree.sprite, p.tree.x, p.tree.y);

  const health = normalizeHealth(options?.health);
  if (SECTOR_ORDER.some((e) => health[e] < 1)) {
    paintHealth(surface, {
      layout,
      health,
      trees: plots.map((p) => ({ slot: p.slot, sector: p.sector, stage: p.stage, ...p.tree })),
    });
  }

  for (const p of plots) {
    surface.sprite(p.flag.sprite, p.flag.x, p.flag.y);
    if (p.lantern) surface.sprite(p.lantern.sprite, p.lantern.x, p.lantern.y);
  }
  // Tags after every tree and flag, so nothing hides a name or a number.
  drawTags(surface, plots);
  for (const p of plots) for (const pip of p.pips) surface.sprite(pip.sprite, pip.x, pip.y);

  return { px: surface.px, width: surface.width, height: surface.height, layout, plots };
}

/** The island as a PNG at scale 1, in the layout asked for. Throws like renderIslandPixels. */
export function renderIsland(scene: Pick<ElementalScene, "plots">, options: ElementalRenderOptions): RenderedElementalIsland {
  const { px, width, height, layout } = renderIslandPixels(scene, options);
  return { png: encodePng(px, width, height), width, height, scale: 1, orientation: layout.orientation };
}
