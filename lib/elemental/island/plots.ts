/**
 * The Elemental island's plots as every drawer reads them: the scene's rows
 * checked field by field, health clamped, and the plot tags. Split out of
 * render.ts so the browser's live island (frames.ts) can load them without
 * the PNG encoder (node:zlib). render.ts re-exports them. Pure.
 */
import { pipsOf, stageOf, type PlotDrawing, type PlotPlacement } from "./overlays";
import { drawTag } from "./pixelFont";
import { cleanName, drawName } from "./names";
import { ElementalSceneError, type ElementalScene } from "./scene";
import { ELEMENTAL_SLOTS, SECTOR_ORDER, sectorOf, type SectorElement } from "./sectors";
import type { Surface } from "./surface";

/** Health per element sector, 0..1 (healing.ts healthFor); see ElementalRenderOptions.health. */
export type HealthInput = Partial<Record<SectorElement, number>> | undefined;

/** Health per element, each clamped to 0..1; missing or not a finite number is 1. */
export function normalizeHealth(health: HealthInput): Record<SectorElement, number> {
  return Object.fromEntries(
    SECTOR_ORDER.map((e) => {
      const v = health?.[e];
      return [e, typeof v === "number" && Number.isFinite(v) ? Math.min(Math.max(v, 0), 1) : 1];
    })
  ) as Record<SectorElement, number>;
}

function isElement(value: unknown): value is SectorElement {
  return typeof value === "string" && (SECTOR_ORDER as readonly string[]).includes(value);
}

/** The scene's plots, read field by field and checked, in slot order. Nothing else reaches the picture. */
export function readPlots(scene: Pick<ElementalScene, "plots">): PlotPlacement[] {
  const seen = new Set<number>();
  const plots = Array.isArray(scene?.plots) ? scene.plots : [];
  return plots
    .map((p) => {
      const slot = p?.slot;
      // The detail echoes a number only: a stray string (a name passed by mistake) never reaches an error or a log.
      if (typeof slot !== "number") throw new ElementalSceneError("bad_slot", typeof slot);
      if (!Number.isInteger(slot) || slot < 1 || slot > ELEMENTAL_SLOTS) throw new ElementalSceneError("bad_slot", String(slot));
      if (seen.has(slot)) throw new ElementalSceneError("duplicate_slot", String(slot));
      seen.add(slot);
      if (!isElement(p.element)) throw new ElementalSceneError("bad_element", `slot ${slot}`);
      return { slot, element: p.element, stage: stageOf(p.stage), lit: p.lit === true, badges: pipsOf(p.badges), name: cleanName(p.name) };
    })
    .sort((a, b) => a.slot - b.slot)
    .map((p) => ({ ...p, sector: sectorOf(p.slot)! }));
}

/** Every plot's tag: its name label, or its number. */
export function drawTags(surface: Surface, plots: readonly PlotDrawing[]): void {
  for (const p of plots) {
    if (p.name) drawName(surface, p.name, p.tag);
    else drawTag(surface, p.slot, p.tag);
  }
}
