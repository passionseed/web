"use client";

import { CaptureUpdateAction, convertToExcalidrawElements, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawElement, OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import { zoneNoteOf, zoneNoteSkeleton } from "@/lib/whiteboard/shift-cards";
import { type AdoptElement, zoneAdoptions } from "@/lib/whiteboard/zone-adopt";

/**
 * Brings the stickies a person put in an Elemental column into that column
 * (zoneAdoptions): its colour, its card kind, the canvas. A blank sticky
 * becomes the column's fill-in note in the same place, selected, unless
 * someone is typing. Like canvas fit, it follows the person's own edit and
 * stays out of undo. Returns whether anything changed.
 */
export function adoptZoneNotes(api: ExcalidrawImperativeAPI, frameIds: readonly string[]): boolean {
  const all = api.getSceneElementsIncludingDeleted();
  const adoptions = frameIds.flatMap((id) => zoneAdoptions(all as unknown as AdoptElement[], id));
  if (adoptions.length === 0) return false;

  const appState = api.getAppState();
  const typing = Boolean(appState.editingTextElement);
  const byId = new Map(all.map((el) => [el.id, el]));
  const changes = new Map<string, Partial<ExcalidrawElement>>();
  const added: ExcalidrawElement[] = [];
  const selected = { ...appState.selectedElementIds };

  for (const a of adoptions) {
    const sticky = byId.get(a.id);
    const zone = byId.get(a.zoneId);
    const note = zone ? zoneNoteOf(zone) : null;
    if (a.blank && !typing && sticky && zone && note) {
      // The column's own note where the blank sticky was, so the team gets its fill-in lines.
      const made = convertToExcalidrawElements([{ ...zoneNoteSkeleton(zone.customData?.zone, note), x: sticky.x, y: sticky.y }]).map(
        // Indexed by Excalidraw on the way in, as insertElements does.
        (el) => ({ ...el, frameId: a.change.frameId, index: null }) as unknown as ExcalidrawElement,
      );
      added.push(...made);
      changes.set(a.id, { isDeleted: true });
      for (const id of a.textIds) changes.set(id, { isDeleted: true });
      if (selected[a.id]) {
        delete selected[a.id];
        const rect = made.find((el) => el.type === "rectangle");
        if (rect) selected[rect.id] = true;
      }
      continue;
    }
    changes.set(a.id, a.change as Partial<ExcalidrawElement>);
    for (const id of a.textIds) changes.set(id, { frameId: a.change.frameId });
  }

  api.updateScene({
    elements: [
      ...all.map((el) => {
        const change = changes.get(el.id);
        // A new version of each changed element, so it syncs and saves like any edit.
        return change ? (newElementWith(el as ExcalidrawElement, change) as OrderedExcalidrawElement) : el;
      }),
      ...(added as OrderedExcalidrawElement[]),
    ],
    appState: { selectedElementIds: selected },
    captureUpdate: CaptureUpdateAction.NEVER,
  });
  return true;
}
