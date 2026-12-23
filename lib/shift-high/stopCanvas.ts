import { keyBetween } from "@/lib/elemental/canvas/fracIndex";

/**
 * A stop's optional thinking canvas on a team's real whiteboard. There is no box and no set place for
 * an answer: the team works anywhere, and the lasso says which pieces answer the stop. The canvas is
 * ordinary board pieces in one group, free to move, write on or delete.
 * Pure: no database, no React.
 */

export type BoardElement = {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  version?: number;
  index?: string | null;
  isDeleted?: boolean;
  customData?: Record<string, unknown>;
};

type Box = { x: number; y: number; width: number; height: number };

const GAP = 120;
const ORIGIN = 100;
const INK = "#1e1e1e";
const NUNITO = 6;

const live = (elements: readonly BoardElement[]) => elements.filter((el) => !el.isDeleted);
const canvasId = (stop: number, part: string): string => `shift-canvas-${stop}-${part}`;

/** The piece the board opens at after the canvas is added. */
export const canvasFocusId = (stop: number): string => canvasId(stop, "screen");

/** A blank piece of a canvas: there before the team wrote anything, so not an answer by itself. */
export function isBlankCanvas(el: { customData?: Record<string, unknown> }): boolean {
  return typeof el.customData?.shiftCanvas === "number";
}

export function hasCanvas(elements: readonly BoardElement[], stop: number): boolean {
  return live(elements).some((el) => el.customData?.shiftCanvas === stop);
}

/** What the team made, anywhere on the board. */
export function teamWork(elements: readonly BoardElement[]): BoardElement[] {
  return live(elements).filter((el) => !isBlankCanvas(el));
}

/** To the right of everything, level with the top of it, so nothing is covered. */
function freeSpot(elements: readonly BoardElement[]): { x: number; y: number } {
  const all = live(elements);
  if (all.length === 0) return { x: ORIGIN, y: ORIGIN };
  return {
    x: Math.max(...all.map((el) => el.x + Math.max(el.width, 0))) + GAP,
    y: Math.min(...all.map((el) => el.y)),
  };
}

/** The highest layer on the board, or null. A key Excalidraw would not accept is ignored. */
function topLayer(elements: readonly BoardElement[]): string | null {
  const keys = elements.map((el) => el.index).filter((key): key is string => typeof key === "string").sort((a, b) => (a < b ? 1 : -1));
  for (const key of keys) {
    try {
      keyBetween(key, null);
      return key;
    } catch {
      continue;
    }
  }
  return null;
}

/** The first-screen canvas for stop 3. Empty when it is already on the board. */
export function canvasToAdd(elements: readonly BoardElement[], stop: number): BoardElement[] {
  if (hasCanvas(elements, stop)) return [];
  const at = freeSpot(elements);
  const versions = new Map(elements.map((el) => [el.id, el.version ?? 0]));
  // Every piece needs a real layer: without one it is sorted above what the team draws later.
  let layer = topLayer(elements);
  const piece = (part: string, type: string, box: Box, extra: Record<string, unknown>): BoardElement => {
    const id = canvasId(stop, part);
    layer = keyBetween(layer, null);
    return {
      id,
      type,
      x: at.x + box.x,
      y: at.y + box.y,
      width: box.width,
      height: box.height,
      angle: 0,
      strokeColor: INK,
      backgroundColor: "transparent",
      fillStyle: "solid",
      strokeWidth: 1,
      strokeStyle: "solid",
      roughness: 0,
      opacity: 100,
      groupIds: [canvasId(stop, "group")],
      frameId: null,
      index: layer,
      roundness: null,
      seed: 1,
      version: (versions.get(id) ?? 0) + 1,
      versionNonce: 1,
      isDeleted: false,
      boundElements: null,
      updated: 1,
      link: null,
      locked: false,
      customData: { shiftCanvas: stop },
      ...extra,
    } as BoardElement;
  };
  const cell = (part: string, box: Box, color: string) => piece(part, "rectangle", box, { backgroundColor: color, strokeColor: "#b9b2a2", roundness: { type: 3 } });
  const head = (part: string, x: number, y: number, text: string) =>
    piece(`${part}-text`, "text", { x, y, width: text.length * 17, height: 40 }, {
      text,
      originalText: text,
      fontSize: 32,
      fontFamily: NUNITO,
      textAlign: "left",
      verticalAlign: "top",
      containerId: null,
      autoResize: true,
      lineHeight: 1.25,
    });

  const rows: [string, string, string, number][] = [
    ["who", "ช่วยใคร", "#fff3bf", 110],
    ["what", "ทำอะไร", "#fff3bf", 110],
    ["gain", "เขาได้อะไร", "#fff3bf", 110],
    ["said", "เขาว่ายังไง", "#d0ebff", 120],
  ];
  let y = 0;
  return [
    head("screen", 0, 0, "หน้าจอแรก"),
    cell("screen", { x: 0, y: 50, width: 300, height: 460 }, "#ffffff"),
    ...rows.flatMap(([part, label, color, height]) => {
      const top = y;
      y += height + 20;
      return [head(part, 340, top + 12, label), cell(part, { x: 520, y: top, width: 400, height }, color)];
    }),
  ];
}
