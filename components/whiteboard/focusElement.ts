import type { ExcalidrawImperativeAPI, NormalizedZoomValue } from "@excalidraw/excalidraw/types";

/** The part of Excalidraw's API focusing needs (the whole API fits). */
export type FocusApi = Pick<ExcalidrawImperativeAPI, "getSceneElements" | "getAppState" | "scrollToContent">;

/** The part of the API opening fitted needs. */
export type FitApi = Pick<ExcalidrawImperativeAPI, "getSceneElements" | "updateScene">;

/** How much of the screen a focused frame fills. */
const FRAME_FILL = 0.9;

/**
 * Brings one element into view, for `/whiteboard/<id>?focus=<elementId>`
 * (the SHIFT High island's "เปิดแคนวาส" and "ดูบนแคนวาส"). A frame (a SHIFT
 * canvas) fills the screen; anything else, a note say, is centred without
 * zooming in: at most the current zoom and never past 100%. Only a live
 * element counts: false, and nothing moves, when it is missing or deleted.
 */
export function focusElement(api: FocusApi, id: string, reduced: boolean): boolean {
  const element = api.getSceneElements().find((el) => el.id === id && !el.isDeleted);
  if (!element) return false;
  const animate = !reduced;
  if (element.type === "frame" || element.type === "magicframe") {
    api.scrollToContent(element, { fitToViewport: true, viewportZoomFactor: FRAME_FILL, animate });
    return true;
  }
  const zoom = api.getAppState().zoom.value;
  api.scrollToContent(element, {
    fitToViewport: true,
    viewportZoomFactor: FRAME_FILL,
    maxZoom: Math.min(Number.isFinite(zoom) && zoom > 0 ? zoom : 1, 1),
    animate,
  });
  return true;
}

/** The least zoom a board opens fitted at; below it text is unreadable, so the board keeps Excalidraw's own opening (centred at 100%). */
export const OPEN_FIT_MIN_ZOOM = 0.25;

/**
 * The zoom and scroll that fit and centre every live element in `viewport` at
 * `FRAME_FILL`, capped at 100%, or null when there is nothing to fit. Rotation
 * is ignored: the box only decides how far out to zoom.
 */
export function openingView(
  elements: ReadonlyArray<{ x: number; y: number; width: number; height: number; isDeleted?: boolean }>,
  viewport: { width: number; height: number },
): { zoom: number; scrollX: number; scrollY: number } | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    if (el.isDeleted) continue;
    minX = Math.min(minX, el.x, el.x + el.width);
    minY = Math.min(minY, el.y, el.y + el.height);
    maxX = Math.max(maxX, el.x, el.x + el.width);
    maxY = Math.max(maxY, el.y, el.y + el.height);
  }
  const w = maxX - minX;
  const h = maxY - minY;
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0 || viewport.width <= 0 || viewport.height <= 0) return null;
  const zoom = Math.min((viewport.width * FRAME_FILL) / w, (viewport.height * FRAME_FILL) / h, 1);
  // Excalidraw draws a scene point at (x + scrollX) * zoom: centre the box.
  return { zoom, scrollX: viewport.width / (2 * zoom) - (minX + w / 2), scrollY: viewport.height / (2 * zoom) - (minY + h / 2) };
}

/**
 * On opening a board, shows all of it when it still reads at that size (an
 * Elemental team board on a laptop: all six columns, not the first one and
 * empty dots). Bigger boards and phones keep Excalidraw's opening. Only the
 * view moves; nothing is edited. Sets the view itself: Excalidraw's own fit
 * rounds the zoom down to a 10% step (29% became 20%). True when it fitted.
 */
export function fitOnOpen(api: FitApi, viewport: { width: number; height: number }): boolean {
  const view = openingView(api.getSceneElements(), viewport);
  if (!view || view.zoom < OPEN_FIT_MIN_ZOOM) return false;
  api.updateScene({
    appState: { zoom: { value: view.zoom as NormalizedZoomValue }, scrollX: view.scrollX, scrollY: view.scrollY },
  });
  return true;
}
