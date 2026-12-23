/**
 * One stop's box on a team's real whiteboard: an Excalidraw frame, made the first time anyone in the
 * team opens the stop, to the right of what the team already has. Nothing already there moves.
 * The id depends only on the stop, so two teammates opening it together still get one box.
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
  isDeleted?: boolean;
  frameId?: string | null;
  containerId?: string | null;
  customData?: Record<string, unknown>;
};

type Box = { x: number; y: number; width: number; height: number };

const FRAME = { width: 1000, height: 640 };
const GAP = 200;
/** Excalidraw sizes a frame from its children when x or y is 0, so an empty board starts away from it. */
const ORIGIN = 100;
const CANVAS_HEIGHT = 560;
const PAD = 40;
const INK = "#1e1e1e";
const NUNITO = 6;

export const stopFrameId = (stop: number): string => `shift-stop-${stop}`;
const canvasId = (stop: number, part: string): string => `shift-stop-${stop}-canvas-${part}`;

const live = (elements: readonly BoardElement[]) => elements.filter((el) => !el.isDeleted);

export function stopFrame(elements: readonly BoardElement[], stop: number): BoardElement | null {
  return live(elements).find((el) => el.id === stopFrameId(stop) && el.type === "frame") ?? null;
}

export function hasCanvas(elements: readonly BoardElement[], stop: number): boolean {
  return live(elements).some((el) => el.customData?.shiftCanvas === stop);
}

/** The box itself or a piece of its blank canvas: there before the team wrote anything. */
export function isStopFurniture(el: { customData?: Record<string, unknown> }): boolean {
  return typeof el.customData?.shiftStop === "number" || typeof el.customData?.shiftCanvas === "number";
}

/** What the team put in the box: in the frame, or lying over it. The frame and the blank canvas are not work. */
export function teamPieces(elements: readonly BoardElement[], stop: number): BoardElement[] {
  const frame = stopFrame(elements, stop);
  if (!frame) return [];
  return live(elements).filter((el) => {
    if (el.type === "frame" || isStopFurniture(el)) return false;
    if (el.frameId === frame.id) return true;
    const x = el.x + el.width / 2;
    const y = el.y + el.height / 2;
    return x >= frame.x && x <= frame.x + frame.width && y >= frame.y && y <= frame.y + frame.height;
  });
}

/** Everything the panel's picture shows: the team's pieces on the canvas, if there is one. */
export function boxContents(elements: readonly BoardElement[], stop: number): BoardElement[] {
  const pieces = new Set(teamPieces(elements, stop).map((el) => el.id));
  return live(elements).filter((el) => pieces.has(el.id) || el.customData?.shiftCanvas === stop);
}

function base(id: string, type: string, box: Box, extra: Record<string, unknown>): BoardElement {
  return {
    id,
    type,
    ...box,
    angle: 0,
    strokeColor: INK,
    backgroundColor: "transparent",
    fillStyle: "solid",
    strokeWidth: 1,
    strokeStyle: "solid",
    roughness: 0,
    opacity: 100,
    groupIds: [],
    frameId: null,
    index: null,
    roundness: null,
    seed: 1,
    version: 1,
    versionNonce: 1,
    isDeleted: false,
    boundElements: null,
    updated: 1,
    link: null,
    locked: false,
    ...extra,
  } as BoardElement;
}

/** A free spot to the right of everything, level with the top of it. */
function freeSpot(elements: readonly BoardElement[]): { x: number; y: number } {
  const all = live(elements);
  if (all.length === 0) return { x: ORIGIN, y: ORIGIN };
  return {
    x: Math.max(...all.map((el) => el.x + Math.max(el.width, 0))) + GAP,
    y: Math.min(...all.map((el) => el.y)),
  };
}

/** The first-screen canvas for stop 3. Locked, so writing over it never drags it away. */
function firstScreenCanvas(stop: number, at: { x: number; y: number }): BoardElement[] {
  const customData = { shiftCanvas: stop };
  const frameId = stopFrameId(stop);
  const head = (part: string, x: number, y: number, text: string) =>
    base(canvasId(stop, `${part}-text`), "text", { x: at.x + x, y: at.y + y, width: text.length * 17, height: 40 }, {
      text,
      originalText: text,
      fontSize: 32,
      fontFamily: NUNITO,
      textAlign: "left",
      verticalAlign: "top",
      containerId: null,
      autoResize: true,
      lineHeight: 1.25,
      locked: true,
      frameId,
      customData,
    });
  const cell = (part: string, box: Box, color: string) =>
    base(canvasId(stop, part), "rectangle", { ...box, x: at.x + box.x, y: at.y + box.y }, {
      backgroundColor: color,
      strokeColor: "#b9b2a2",
      roundness: { type: 3 },
      locked: true,
      frameId,
      customData,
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

/**
 * The elements to add so the stop's box (and its canvas, if asked for) is on the board.
 * Empty when everything is already there. A box the team deleted comes back empty, in a new spot.
 */
export function elementsToOpen(elements: readonly BoardElement[], stop: number, title: string, canvas: boolean): BoardElement[] {
  const existing = stopFrame(elements, stop);
  const addCanvas = canvas && !hasCanvas(elements, stop);
  if (existing && !addCanvas) return [];

  const buried = elements.find((el) => el.id === stopFrameId(stop) && el.isDeleted);
  const spot = existing ?? { ...freeSpot(elements), ...FRAME };
  const frame: BoardElement = existing
    ? { ...existing }
    : base(stopFrameId(stop), "frame", { x: spot.x, y: spot.y, width: spot.width, height: spot.height }, {
        name: title,
        customData: { shiftStop: stop },
        version: (buried?.version ?? 0) + 1,
      });
  if (!addCanvas) return [frame];

  // The canvas goes under the team's own space, and the box grows to hold it.
  const top = frame.y + frame.height;
  const versions = new Map(elements.map((el) => [el.id, el.version ?? 0]));
  const blank = firstScreenCanvas(stop, { x: frame.x + PAD, y: top }).map((el) => ({ ...el, version: (versions.get(el.id) ?? 0) + 1 }));
  return [{ ...frame, height: frame.height + CANVAS_HEIGHT, version: (frame.version ?? 0) + (existing ? 1 : 0) }, ...blank];
}
