"use client";

import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawElement, OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import { type LayoutElement, layoutRepairs } from "@/lib/whiteboard/canvas-layout";

/**
 * Locks an Elemental board's columns and labels again, and brings back any
 * that were deleted (layoutRepairs). Like canvas fit, it follows the person's
 * own edit and stays out of undo. Returns whether anything changed.
 */
export function keepLayout(api: ExcalidrawImperativeAPI, frameIds: readonly string[]): boolean {
  const all = api.getSceneElementsIncludingDeleted();
  const repairs = frameIds.flatMap((id) => layoutRepairs(all as unknown as LayoutElement[], id));
  if (repairs.length === 0) return false;
  const byId = new Map(repairs.map((r) => [r.id, r]));
  const selected = { ...api.getAppState().selectedElementIds };
  for (const id of byId.keys()) delete selected[id];
  api.updateScene({
    elements: all.map((el) => {
      const repair = byId.get(el.id);
      if (!repair) return el;
      const { id: _id, ...change } = repair;
      // A new version of each element, so it syncs and saves like any edit.
      return newElementWith(el as ExcalidrawElement, change as Partial<ExcalidrawElement>) as OrderedExcalidrawElement;
    }),
    appState: { selectedElementIds: selected },
    captureUpdate: CaptureUpdateAction.NEVER,
  });
  return true;
}
