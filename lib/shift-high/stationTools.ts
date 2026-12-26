import type { ExcalidrawElementSkeleton } from "@excalidraw/excalidraw/data/transform";

import { stationByN } from "@/lib/content/shift-high";
import { STATION_TOOLS } from "@/lib/content/shift-high/station-tools";

/**
 * The station frame a team drops on its board from เครื่องมือสถานีนี้: one Excalidraw frame
 * named after the station, with a column per line of the station's pass checklist. Lassoing the
 * frame picks everything in it (withCompanions), so the frame is one answer.
 */

export type ResolvedBox = { prompt: string; slots: string[] };

/** The frame's boxes with their prompts filled in from the station's checklist. */
export function frameworkBoxes(n: number): ResolvedBox[] {
  const station = stationByN(n);
  const tool = STATION_TOOLS[n];
  if (!station || !tool) return [];
  return tool.framework.boxes.flatMap((box) => {
    const prompt = station.cleared[box.from];
    return prompt ? [{ prompt, slots: box.slots }] : [];
  });
}

export function frameTitle(n: number): string {
  const station = stationByN(n);
  const tool = STATION_TOOLS[n];
  return station && tool ? `สถานี ${n} · ${station.question} · ${tool.framework.name}` : "";
}

const INK = "#1e1e1e";
const SOFT = "#6b6b6b";
const FONT = 6; // Nunito, as in lib/whiteboard/templates.ts
const COL = 360;
const GAP = 40;
const PAD = 40;
const HEAD = 120;
const SLOT = 130;
const SLOT_GAP = 16;
const EMPTY = 420;
const TITLE = 70;

/** Width and height of station n's frame, in scene units. */
export function frameSize(n: number): { width: number; height: number } {
  const boxes = frameworkBoxes(n);
  const tallest = Math.max(0, ...boxes.map(columnHeight));
  return { width: PAD * 2 + boxes.length * COL + Math.max(0, boxes.length - 1) * GAP, height: PAD * 2 + TITLE + tallest };
}

function columnHeight(box: ResolvedBox): number {
  const body = box.slots.length === 0 ? EMPTY : box.slots.length * SLOT + (box.slots.length - 1) * SLOT_GAP;
  return HEAD + SLOT_GAP + body;
}

/** The frame and its contents as skeletons, top-left at 0,0. Children come before the frame. */
export function frameworkSkeleton(n: number): ExcalidrawElementSkeleton[] {
  const boxes = frameworkBoxes(n);
  if (boxes.length === 0) return [];
  const { width, height } = frameSize(n);
  const tag = { shiftHighTool: n };
  const out: ExcalidrawElementSkeleton[] = [];
  const children: string[] = [];
  const add = (el: Record<string, unknown>) => {
    const id = `st${n}-${out.length}`;
    out.push({ ...el, id, customData: tag } as unknown as ExcalidrawElementSkeleton);
    children.push(id);
  };

  const station = stationByN(n)!;
  add({ type: "text", x: PAD, y: PAD, text: station.question, fontSize: 32, fontFamily: FONT, strokeColor: INK });

  boxes.forEach((box, i) => {
    const x = PAD + i * (COL + GAP);
    let y = PAD + TITLE;
    add({
      type: "rectangle",
      x,
      y,
      width: COL,
      height: HEAD,
      backgroundColor: "#f1f0ec",
      strokeColor: "transparent",
      fillStyle: "solid",
      roughness: 0,
      roundness: { type: 3 },
      label: { text: `${i + 1}. ${box.prompt}`, fontSize: 18, fontFamily: FONT, strokeColor: INK, textAlign: "left", verticalAlign: "top" },
    });
    y += HEAD + SLOT_GAP;
    const slots = box.slots.length === 0 ? [""] : box.slots;
    for (const name of slots) {
      const h = box.slots.length === 0 ? EMPTY : SLOT;
      add({ type: "rectangle", x, y, width: COL, height: h, strokeColor: "#bdbcb6", backgroundColor: "transparent", strokeStyle: "dashed", roughness: 0, roundness: { type: 3 } });
      if (name) add({ type: "text", x: x + 12, y: y + 10, text: name, fontSize: 14, fontFamily: FONT, strokeColor: SOFT });
      y += h + SLOT_GAP;
    }
  });

  out.push({ type: "frame", id: `st${n}-frame`, x: 0, y: 0, width, height, name: frameTitle(n), children, customData: tag } as unknown as ExcalidrawElementSkeleton);
  return out;
}

export type Box = { x: number; y: number; width: number; height: number };

const overlaps = (a: Box, b: Box, margin: number) =>
  a.x < b.x + b.width + margin && b.x < a.x + a.width + margin && a.y < b.y + b.height + margin && b.y < a.y + a.height + margin;

/**
 * The centre of a `size` box near `center` that overlaps none of `taken` (with a margin): the
 * centre itself, then rings around it, nearest first. Failing that, just right of everything.
 */
export function findEmptySpot(taken: readonly Box[], size: { width: number; height: number }, center: { x: number; y: number }, margin = 60) {
  const fits = (c: { x: number; y: number }) => {
    const box = { x: c.x - size.width / 2, y: c.y - size.height / 2, width: size.width, height: size.height };
    return !taken.some((t) => overlaps(box, t, margin));
  };
  if (fits(center)) return center;
  const step = Math.max(120, Math.min(size.width, size.height) / 3);
  for (let ring = 1; ring <= 24; ring++) {
    const r = ring * step;
    const around: { x: number; y: number }[] = [];
    const count = 8 * ring;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2;
      around.push({ x: center.x + Math.cos(a) * r, y: center.y + Math.sin(a) * r });
    }
    const hit = around.find(fits);
    if (hit) return hit;
  }
  const right = Math.max(...taken.map((t) => t.x + t.width));
  return { x: right + margin + size.width / 2, y: center.y };
}
