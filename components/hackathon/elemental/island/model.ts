import { EVIDENCE_ZONES, type EvidenceZone } from "@/lib/elemental/board/contract";
import { BOARD_COPY } from "@/lib/elemental/board/copy";
import { cleanBoxes, zoneBit } from "@/lib/elemental/board/evidence";
import { ELEMENT_KEYS, type ElementKey } from "@/lib/elemental/core/elements";
import type { ElementHealth } from "@/lib/elemental/island/healing";
import { elementalLayout, plazaCentrePx, type Orientation } from "@/lib/elemental/island/layout";
import { cleanName } from "@/lib/elemental/island/names";
import { placePlot } from "@/lib/elemental/island/overlays";
import { MAX_STAGE } from "@/lib/elemental/island/scene";
import { sectorOf } from "@/lib/elemental/island/sectors";
import type { ElementalPublicPlot } from "@/lib/supabase/elemental";

/**
 * What /hackathon/island shows, worked out from the public plots: one level
 * bar per element and the legend. Pure, so the page and its tests agree.
 */

export interface ElementLevel {
  element: ElementKey;
  /** Counted tester entries on this element's teams (elemental_bot_totals levels). */
  level: number;
  /** Live teams on this element. */
  teams: number;
  /** Bar fill, 0..1: this level over the highest level (0 when nothing is counted yet). */
  fill: number;
}

/** The five level bars, in the fixed element order. */
export function elementLevels(plots: readonly ElementalPublicPlot[]): ElementLevel[] {
  const level = new Map<ElementKey, number>(ELEMENT_KEYS.map((e) => [e, 0]));
  const teams = new Map<ElementKey, number>(ELEMENT_KEYS.map((e) => [e, 0]));
  for (const p of plots) {
    level.set(p.element, (level.get(p.element) ?? 0) + p.counted);
    teams.set(p.element, (teams.get(p.element) ?? 0) + 1);
  }
  const top = Math.max(0, ...level.values());
  return ELEMENT_KEYS.map((element) => {
    const n = level.get(element) ?? 0;
    return { element, level: n, teams: teams.get(element) ?? 0, fill: top > 0 ? n / top : 0 };
  });
}

/** A plot number as the island's tag and the Discord legend print it: two digits at least. */
export function plotLabel(slot: number): string {
  return String(slot).padStart(2, "0");
}

/**
 * A short tag that changes whenever the picture would: the PNG URL carries it,
 * so a refreshed page fetches the new picture and an unchanged one stays cached.
 */
export function pictureVersion(plots: readonly ElementalPublicPlot[], health: Readonly<ElementHealth>): string {
  const parts = plots.map((p) => `${p.slot}:${p.element}:${p.counted}:${p.lit ? 1 : 0}:${p.badges}`);
  parts.push(ELEMENT_KEYS.map((e) => health[e]).join(","));
  // FNV-1a, 32-bit: a cache key, not a security boundary.
  let h = 0x811c9dc5;
  for (const ch of parts.join("|")) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** The PNG's size at scale 1 per layout (lib/elemental/island/layout.ts; a picture test holds them equal). */
export const PICTURE_SIZE: Readonly<Record<Orientation, { width: number; height: number }>> = {
  landscape: { width: 1600, height: 1152 },
  portrait: { width: 1152, height: 1600 },
};

/** The plaza's middle, percent of the picture: where the close-up opens for anyone without a plot. */
export function plazaPoint(orientation: Orientation): { x: number; y: number } {
  const layout = elementalLayout(orientation);
  const centre = plazaCentrePx(layout);
  return { x: (centre.x / layout.width) * 100, y: (centre.y / layout.height) * 100 };
}

/** The plaza's box, percent of the picture: the tap target that opens the event board. */
export function plazaBox(orientation: Orientation): { x: number; y: number; w: number; h: number } {
  const layout = elementalLayout(orientation);
  const p = layout.plaza;
  return {
    x: ((p.x * layout.tile) / layout.width) * 100,
    y: ((p.y * layout.tile) / layout.height) * 100,
    w: ((p.w * layout.tile) / layout.width) * 100,
    h: ((p.h * layout.tile) / layout.height) * 100,
  };
}

// ---- The live island: plot hotspots, the plot sheet and the viewer's own plot ----

/** A plot's tap target over the picture, in percent of the picture's size (so it holds at any zoom). */
export interface PlotHotspot {
  slot: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Each plot's tap target in this layout, in slot order: the box a full-grown
 * tree takes with its flag and tag (overlays.ts placePlot at stage 7), so the
 * target never shrinks with a young tree and never moves as it grows.
 */
export function plotHotspots(plots: readonly Pick<ElementalPublicPlot, "slot" | "element">[], orientation: Orientation): PlotHotspot[] {
  const layout = elementalLayout(orientation);
  return [...plots]
    .filter((p) => sectorOf(p.slot) != null)
    .sort((a, b) => a.slot - b.slot)
    .map((p) => {
      const { box } = placePlot(layout, { slot: p.slot, element: p.element, sector: sectorOf(p.slot)!, stage: MAX_STAGE, lit: false, badges: 0, name: null });
      const pct = (v: number, of: number) => Math.round((v / of) * 10000) / 100;
      return { slot: p.slot, x: pct(box.x, layout.width), y: pct(box.y, layout.height), w: pct(box.w, layout.width), h: pct(box.h, layout.height) };
    });
}

/** One of the board's 7 evidence columns on the sheet, in board order. */
export interface SheetColumn {
  zone: EvidenceZone;
  /** The column's title as the team's board prints it (lib/elemental/board/copy.ts). */
  title: string;
  filled: boolean;
}

/** What a plot's sheet shows. Everyone sees this; nothing here names a person. */
export interface PlotSheetModel {
  slot: number;
  /** The team's project name as the map draws it (names.ts cleanName), or the plot number. */
  name: string;
  /** True when name is the plot number (the team has no project name yet). */
  numbered: boolean;
  element: ElementKey;
  /** Tree stage 0..7, as the island draws it. */
  stage: number;
  columns: SheetColumn[];
  filled: number;
  /**
   * False when the tree stage and the columns disagree: the island came from
   * the older read (before 20261206050000), where the stage is still the
   * tester count and no columns are stored. The sheet then shows the stage
   * only, never 7 empty columns next to a grown tree.
   */
  columnsKnown: boolean;
}

/** The 7 columns from a stored bitmask (bit i = EVIDENCE_ZONES[i]; evidence.ts holds the rule). */
export function sheetColumns(boxes: unknown): SheetColumn[] {
  const n = cleanBoxes(boxes);
  return EVIDENCE_ZONES.map((zone) => ({ zone, title: BOARD_COPY.columns[zone].title, filled: (n & zoneBit(zone)) !== 0 }));
}

export function plotSheet(plot: Pick<ElementalPublicPlot, "slot" | "element" | "projectName" | "counted" | "boxes">): PlotSheetModel {
  const name = cleanName(plot.projectName);
  const columns = sheetColumns(plot.boxes);
  const stage = Math.min(MAX_STAGE, Math.max(0, Math.floor(plot.counted) || 0));
  const filled = columns.filter((c) => c.filled).length;
  return {
    slot: plot.slot,
    name: name ?? plotLabel(plot.slot),
    numbered: !name,
    element: plot.element,
    stage,
    columns,
    filled,
    columnsKnown: stage === filled,
  };
}

/**
 * The signed-in student's own plot, when they have one on this island: their
 * team's slot and the link to their team board (null when the board is on
 * another account or not made yet). Never set for a signed-out visitor or
 * on the shared screen.
 */
export interface IslandViewer {
  slot: number;
  boardHref: string | null;
}

/** The viewer's plot when it is really on this island, else null (the public view). */
export function viewerPlot<P extends Pick<ElementalPublicPlot, "slot">>(plots: readonly P[], viewer: IslandViewer | null | undefined): P | null {
  if (!viewer) return null;
  return plots.find((p) => p.slot === viewer.slot) ?? null;
}

/**
 * A short key that changes whenever the live island's art would: the scene,
 * the names on the plots, lanterns, badges and health. The canvas rebuilds
 * its layers only when it changes, so the shared screen's refresh with the
 * same island keeps every frame as it was.
 */
export function liveVersion(plots: readonly ElementalPublicPlot[], health: Readonly<ElementHealth>): string {
  return `${pictureVersion(plots, health)}:${plots.map((p) => cleanName(p.projectName) ?? "").join("\u0001")}`;
}
