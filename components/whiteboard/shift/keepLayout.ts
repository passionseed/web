"use client";

import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawElement, OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import { type BoardEl, boardFixes, isTeamFrame } from "@/lib/elemental/board/layout";

/**
 * Puts an Elemental team board's layout right in this browser (boardFixes,
 * the same rule the save route applies): columns and labels locked and in
 * place again after "Unlock all", a drag or a delete, missing ones rebuilt,
 * copies of starters made plain notes, pasted copies of columns removed.
 * Like canvas fit, it stays out of undo. Returns whether anything changed.
 */
export function keepLayout(api: ExcalidrawImperativeAPI, frameIds: readonly string[]): boolean {
  const all = api.getSceneElementsIncludingDeleted();
  const els = all as unknown as BoardEl[];
  const fixes = frameIds.flatMap((id) => boardFixes(els, id).fixes);
  if (fixes.length === 0) return false;
  const byId = new Map(fixes.map((f) => [f.id, f]));
  const selected = { ...api.getAppState().selectedElementIds };
  for (const f of fixes) if (f.locked || f.isDeleted) delete selected[f.id];
  const known = new Set(all.map((el) => el.id));
  // Rebuilt from the frame builder: indexed by Excalidraw on the way in, as insertElements does.
  const added = fixes.filter((f) => !known.has(f.id)).map((f) => ({ ...f, index: null }) as unknown as OrderedExcalidrawElement);
  api.updateScene({
    elements: [
      ...all.map((el) => {
        const fix = byId.get(el.id);
        if (!fix) return el;
        const { id: _id, version: _v, versionNonce: _n, updated: _u, ...change } = fix;
        // A new version of each element, so it syncs and saves like any edit.
        return newElementWith(el as ExcalidrawElement, change as Partial<ExcalidrawElement>) as OrderedExcalidrawElement;
      }),
      ...added,
    ],
    appState: { selectedElementIds: selected },
    captureUpdate: CaptureUpdateAction.NEVER,
  });
  return true;
}

/** The Elemental team frames on the board. */
export const teamFramesIn = (api: ExcalidrawImperativeAPI): string[] =>
  (api.getSceneElements() as unknown as BoardEl[]).filter((el) => isTeamFrame(el)).map((el) => el.id);
