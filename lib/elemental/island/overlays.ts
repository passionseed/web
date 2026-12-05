/**
 * Where each Elemental plot's pieces go, in native pixels at scale 1: the
 * tree, the element flag, the lantern, the plot number tag and the badge
 * pips. Pure geometry; render.ts draws it and tests check it.
 *
 * Every piece stays inside the plot's own cell, 32 px wide (the tree's
 * width) and from the tree's top to 24 px below the soil line, so no plot
 * ever covers a neighbour in either layout (landscape rows are 48 px apart
 * with a 32 px stagger; portrait columns are 48 px apart and rows 64 px):
 *
 *   flag (left, planted beside the trunk) | tree | lantern (right, on the soil)
 *   number tag (top edge on the soil line, 2 x digit pixels), or the team's
 *   name label in its place (names.ts: wider than the cell, up to the gap to
 *   the next plot on the row, so labels never touch each other)
 *   badge pips (one row under the tag)
 */
import type { SceneRect } from "../../../bot/src/quests/island/scene";
import { flagSprite } from "../../../bot/assets/elemental/sprites";

import { elementalLayout, treeBase, type ElementalLayout, type Orientation } from "./layout";
import { MAX_BADGE_PIPS, MAX_STAGE, type ElementalScene } from "./scene";
import { LABEL_ROOM_MAX, LABEL_SPACING, labelHeight, nameRect, type FittedName, type LabelRoom } from "./names";
import { TAG_GLYPH, plotTag } from "./pixelFont";
import type { SectorElement } from "./sectors";
import { bitmap, spriteBox } from "./surface";

/** A sprite to draw: its key and top-left corner. */
export interface PlacedSprite {
  sprite: string;
  x: number;
  y: number;
}

/** One plot as drawn. */
export interface PlotDrawing {
  slot: number;
  element: SectorElement;
  /** The sector the slot sits in (where healing reads its health). */
  sector: SectorElement;
  stage: number;
  tree: PlacedSprite & { w: number; h: number };
  flag: PlacedSprite;
  /** Only a lit lantern is drawn. */
  lantern: PlacedSprite | null;
  /** The number tag's rect, or the name label's when the plot has a name. */
  tag: SceneRect;
  /** The team's name as drawn in tag, or null: the plot shows its number. */
  name: FittedName | null;
  pips: PlacedSprite[];
  /** Everything above, as one box. */
  box: SceneRect;
}

/** Flag foot this many px above the soil line; its pole stands at the tree box's left edge. */
const FLAG_LIFT = 4;
/** Lantern foot this many px above the soil line, at the tree box's right edge. */
const LANTERN_LIFT = 2;
/** Badge pips: horizontal step between pips, and the gap under the tag. */
const PIP_STEP = 6;
const PIP_GAP = 0;

function union(rects: readonly SceneRect[]): SceneRect {
  const x0 = Math.min(...rects.map((r) => r.x));
  const y0 = Math.min(...rects.map((r) => r.y));
  const x1 = Math.max(...rects.map((r) => r.x + r.w));
  const y1 = Math.max(...rects.map((r) => r.y + r.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function rectOf(p: PlacedSprite): SceneRect {
  const { w, h } = spriteBox(p.sprite);
  return { x: p.x, y: p.y, w, h };
}

/** Clamps a stage to 0..MAX_STAGE (anything not a finite number is 0). */
export function stageOf(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : 0;
  return Math.min(Math.max(n, 0), MAX_STAGE);
}

/** Clamps a badge count to 0..MAX_BADGE_PIPS (anything not a finite number is 0). */
export function pipsOf(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.floor(value) : 0;
  return Math.min(Math.max(n, 0), MAX_BADGE_PIPS);
}

/** What placePlot reads from a scene plot. */
export interface PlotPlacement {
  slot: number;
  element: SectorElement;
  sector: SectorElement;
  stage: number;
  lit: boolean;
  badges: number;
  /** The team's project name (cleanName), or null. */
  name?: string | null;
}

/** One plot's drawing in this layout; with a fitted name (names.ts), its label takes the number tag's place. */
export function placePlot(layout: ElementalLayout, plot: PlotPlacement, name: FittedName | null = null, room?: LabelRoom): PlotDrawing {
  const { cx, baseY } = treeBase(layout, plot.slot);
  const stage = stageOf(plot.stage);
  const treeSprite = `stage_${stage}`;
  const size = spriteBox(treeSprite);
  const tree = { sprite: treeSprite, x: cx - Math.floor(size.w / 2), y: baseY - size.h, w: size.w, h: size.h };

  const flagName = flagSprite(plot.element);
  const flagSize = spriteBox(flagName);
  const flag = { sprite: flagName, x: tree.x, y: baseY - FLAG_LIFT - flagSize.h };

  let lantern: PlacedSprite | null = null;
  if (plot.lit) {
    const l = spriteBox("lantern");
    lantern = { sprite: "lantern", x: tree.x + tree.w - l.w, y: baseY - LANTERN_LIFT - l.h };
  }

  const tag = name ? nameRect(name, cx, baseY, room) : plotTag(plot.slot, cx, baseY, TAG_GLYPH);

  const count = pipsOf(plot.badges);
  const pip = spriteBox("pip");
  const rowW = count > 0 ? (count - 1) * PIP_STEP + pip.w : 0;
  const pipX = cx - Math.floor(rowW / 2);
  const pips = Array.from({ length: count }, (_, k) => ({ sprite: "pip", x: pipX + k * PIP_STEP, y: tag.y + tag.h + PIP_GAP }));

  const box = union([{ x: tree.x, y: tree.y, w: tree.w, h: tree.h }, rectOf(flag), tag, ...(lantern ? [rectOf(lantern)] : []), ...pips.map(rectOf)]);
  return { slot: plot.slot, element: plot.element, sector: plot.sector, stage, tree, flag, lantern, tag, name, pips, box };
}

/** Every plot's drawing, in slot order. */
export function placePlots(scene: Pick<ElementalScene, "plots">, layout: ElementalLayout): PlotDrawing[] {
  return [...scene.plots].sort((a, b) => a.slot - b.slot).map((plot) => placePlot(layout, plot));
}

/** A plot's box on the picture (tree, flag, lantern, tag and pips), at scale 1. */
export interface ElementalPlotBox {
  slot: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The box each plot takes on the picture renderIsland draws for this scene and orientation, in slot order. */
export function plotBoxes(scene: Pick<ElementalScene, "plots">, orientation: Orientation): ElementalPlotBox[] {
  return placePlots(scene, elementalLayout(orientation)).map(({ slot, box }) => ({ slot, left: box.x, top: box.y, width: box.w, height: box.h }));
}

/** Each row's opaque columns of a sprite, [min, max] from its left edge, or null for an empty row. */
const rowSpans = new Map<string, ([number, number] | null)[]>();
function spansOf(sprite: string): ([number, number] | null)[] {
  let spans = rowSpans.get(sprite);
  if (spans) return spans;
  const b = bitmap(sprite);
  spans = [];
  for (let j = 0; j < b.h; j++) {
    let lo = -1;
    let hi = -1;
    for (let i = 0; i < b.w; i++) {
      if (!b.px[j * b.w + i]) continue;
      if (lo < 0) lo = i;
      hi = i;
    }
    spans.push(lo < 0 ? null : [lo, hi]);
  }
  rowSpans.set(sprite, spans);
  return spans;
}

/**
 * How far each plot's name label may reach on each side of its tree's
 * centre, by the real free space around it in this picture: half the gap to
 * the nearest label it would share a line with on that side, and up to the
 * nearest pixel of another plot's tree, flag or lantern in the label's band,
 * less LABEL_SPACING; never past the land box (where every crop cuts); never over LABEL_ROOM_MAX in all.
 * With shareLines false, the half-gap rule is left out: the room trees, flags, lanterns and the land box
 * allow (growLabels reads it with the labels as drawn). A label wider than one side allows slides toward
 * the other (names.ts nameRect). Labels placed this way never touch, and
 * never cover a tree.
 */
export function labelRooms(
  layout: ElementalLayout,
  plots: readonly Pick<PlotPlacement, "slot" | "stage" | "element" | "lit">[],
  shareLines = true
): Map<number, LabelRoom> {
  const placed = plots.map((p) => {
    const { cx, baseY } = treeBase(layout, p.slot);
    const tree = `stage_${stageOf(p.stage)}`;
    const size = spriteBox(tree);
    const treeX = cx - Math.floor(size.w / 2);
    const flag = spriteBox(flagSprite(p.element));
    const boxes: SceneRect[] = [{ x: treeX, y: baseY - FLAG_LIFT - flag.h, w: flag.w, h: flag.h }];
    if (p.lit) {
      const l = spriteBox("lantern");
      boxes.push({ x: treeX + size.w - l.w, y: baseY - LANTERN_LIFT - l.h, w: l.w, h: l.h });
    }
    return { slot: p.slot, cx, baseY, tree, treeX, treeY: baseY - size.h, boxes };
  });
  const out = new Map<number, LabelRoom>();
  const LABEL_H = labelHeight(layout.orientation);
  for (const a of placed) {
    let left = LABEL_ROOM_MAX;
    let right = LABEL_ROOM_MAX;
    const top = a.baseY;
    const bottom = a.baseY + LABEL_H;
    // The room left by something spanning columns [lo, hi] in the label's band.
    const block = (lo: number, hi: number) => {
      if (hi < a.cx) left = Math.min(left, a.cx - hi - 1 - LABEL_SPACING);
      else if (lo > a.cx) right = Math.min(right, lo - a.cx - LABEL_SPACING);
      else left = right = 0;
    };
    for (const b of placed) {
      if (b === a) continue;
      // Another label on the same line: each keeps to its half of the gap.
      if (shareLines && Math.abs(b.baseY - a.baseY) < LABEL_H + 1) {
        const half = (Math.abs(b.cx - a.cx) - LABEL_SPACING) / 2;
        if (b.cx < a.cx) left = Math.min(left, half);
        else right = Math.min(right, half);
      }
      // Another plot's tree: its opaque pixels on the label's rows.
      const spans = spansOf(b.tree);
      for (let y = Math.max(top, b.treeY); y < Math.min(bottom, b.treeY + spans.length); y++) {
        const span = spans[y - b.treeY];
        if (span) block(b.treeX + span[0], b.treeX + span[1]);
      }
      for (const r of b.boxes) if (r.y < bottom && r.y + r.h > top) block(r.x, r.x + r.w - 1);
    }
    // Both sides together at most LABEL_ROOM_MAX, the bigger side trimmed first. Hemmed in on both sides
    // (a tall canopy below on each diagonal) the room may be under LABEL_MIN: the label then takes
    // LABEL_MIN, a plot number's width, centred in its room (names.ts), so a named plot never shows a number.
    // Never past the land box: every crop (the nightly card, the web's portrait, the GIFs) cuts there.
    const land = layout.landBoxPx;
    left = Math.min(left, a.cx - land.x);
    right = Math.min(right, land.x + land.w - a.cx);
    let l = Math.max(0, Math.floor(left));
    let r = Math.max(0, Math.floor(right));
    if (l + r > LABEL_ROOM_MAX) {
      if (l >= r) l = Math.max(LABEL_ROOM_MAX / 2, LABEL_ROOM_MAX - r);
      r = Math.min(r, LABEL_ROOM_MAX - l);
    }
    out.set(a.slot, { left: l, right: r });
  }
  return out;
}

/**
 * Second pass over the labels as placed: each label cut short (its name ends
 * in an ellipsis), in slot order, grows into the room its neighbours' labels
 * left unused, up to what trees, flags, lanterns and the land box allow
 * (hard: labelRooms with shareLines false) and LABEL_SPACING short of every
 * other tag and badge pip as drawn now. A short neighbour's unused half thus
 * goes to a long name beside it. Labels only grow into free space, one at a
 * time, so they still never touch. refit gives the name fitted to a room (or
 * null to keep it).
 */
export function growLabels(
  layout: ElementalLayout,
  drawings: PlotDrawing[],
  plots: readonly PlotPlacement[],
  hard: ReadonlyMap<number, LabelRoom>,
  refit: (plot: PlotPlacement, room: number) => FittedName | null
): PlotDrawing[] {
  const out = [...drawings];
  const H = labelHeight(layout.orientation);
  out.forEach((d, i) => {
    if (!d.name || !d.name.lines[d.name.lines.length - 1].endsWith("\u2026")) return;
    const limit = hard.get(d.slot);
    if (!limit) return;
    const { cx, baseY } = treeBase(layout, d.slot);
    let left = limit.left;
    let right = limit.right;
    const top = baseY;
    const bottom = baseY + H;
    out.forEach((o, j) => {
      if (j === i) return;
      for (const r of [o.tag, ...o.pips.map(rectOf)]) {
        if (r.y >= bottom || r.y + r.h <= top) continue;
        if (r.x + r.w - 1 < cx) left = Math.min(left, cx - (r.x + r.w) - LABEL_SPACING);
        else if (r.x > cx) right = Math.min(right, r.x - cx - LABEL_SPACING);
        else left = right = 0;
      }
    });
    let l = Math.max(0, Math.floor(left));
    let r = Math.max(0, Math.floor(right));
    if (l + r > LABEL_ROOM_MAX) {
      if (l >= r) l = Math.max(LABEL_ROOM_MAX / 2, LABEL_ROOM_MAX - r);
      r = Math.min(r, LABEL_ROOM_MAX - l);
    }
    if (l + r <= d.tag.w) return;
    const name = refit(plots[i], l + r);
    if (!name || name.w <= d.name.w) return;
    out[i] = placePlot(layout, plots[i], name, { left: l, right: r });
  });
  return out;
}
