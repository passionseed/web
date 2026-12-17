"use client";

import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawElement, OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useCallback, useEffect, useRef } from "react";

import { accessOf, canEditCanvas, isProjectFrame } from "@/lib/whiteboard/canvas-access";
import { keepsVersions } from "@/lib/whiteboard/auto-versions";
import { type FitElement, fitCanvas } from "@/lib/whiteboard/canvas-fit";

import { adoptZoneNotes } from "./adoptZoneNotes";
import { autoSaveVersions } from "./autoSaveVersions";
import { keepLayout, teamFramesIn } from "./keepLayout";
import { isBusy } from "./sceneMemo";

/** Wait this long after an edit, so typing or a burst of changes refits once. */
const SETTLE_MS = 250;

/**
 * Applies fitCanvas to these SHIFT canvases: rows grow or shrink with their
 * notes, and what is below moves with them. `room` asks one zone for a new
 * line of notes. Returns whether anything moved.
 */
export function fitCanvases(
  api: ExcalidrawImperativeAPI,
  frameIds: readonly string[],
  room?: { zoneId: string; height: number },
): boolean {
  const all = api.getSceneElementsIncludingDeleted();
  const moves = frameIds.flatMap((id) => fitCanvas(all as unknown as FitElement[], id, room));
  if (moves.length === 0) return false;
  const byId = new Map(moves.map((m) => [m.id, m]));
  api.updateScene({
    elements: all.map((el) => {
      const move = byId.get(el.id);
      if (!move) return el;
      const { id: _id, ...change } = move;
      // A new version of each moved element, so it syncs and saves like any edit.
      return newElementWith(el as ExcalidrawElement, change as Partial<ExcalidrawElement>) as OrderedExcalidrawElement;
    }),
    // Layout follows the person's own edit; undo goes back over their edit, and the refit after it puts the rows right.
    captureUpdate: CaptureUpdateAction.NEVER,
  });
  return true;
}

type Placed = { x: number; y: number; width: number; height: number; isDeleted?: boolean };

/**
 * The canvas a loose element sits on without belonging to it: a sticky the
 * sticky tool dropped on a canvas has no frameId until it is dragged.
 */
function frameUnder(scene: ReadonlyMap<string, Placed & { id: string; type: string; customData?: Record<string, unknown> | null }>, el: Placed): string | undefined {
  const cx = el.x + el.width / 2;
  const cy = el.y + el.height / 2;
  for (const f of scene.values()) {
    if (f.isDeleted || !isProjectFrame(f)) continue;
    if (cx >= f.x && cx <= f.x + f.width && cy >= f.y && cy <= f.y + f.height) return f.id;
  }
  return undefined;
}

/**
 * Keeps the SHIFT canvases this person edits fitted to their notes. Only the
 * browser that made an edit refits, and only canvases it may change, so two
 * people never move the same rows at once. Returns the callback for
 * useWhiteboardSync's onLocalEdit.
 */
export function useCanvasFit(
  api: ExcalidrawImperativeAPI | null,
  meId: string,
  manager: boolean,
  /** Whether a teammate's live edit is on screen but not confirmed yet: layout fixes wait for it, so they never act on a copy that may change. */
  hasProvisional: () => boolean = () => false,
) {
  const pending = useRef(new Set<string>());
  // Cards this person edited on canvases that keep versions by themselves, until their version is saved.
  const edited = useRef(new Set<string>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const who = useRef({ meId, manager });
  who.current = { meId, manager };
  const provisional = useRef(hasProvisional);
  provisional.current = hasProvisional;

  const run = useCallback(() => {
    timer.current = null;
    if (!api || (pending.current.size === 0 && edited.current.size === 0)) return;
    // Not while something is being dragged or resized (here, or by a teammate whose edit is not
    // confirmed yet): refit once it is let go.
    if (isBusy(api.getAppState()) || provisional.current()) {
      timer.current = setTimeout(run, SETTLE_MS);
      return;
    }
    const frames = [...pending.current];
    pending.current.clear();
    // Typing ends without an edit of its own, so look again until they leave the card.
    if (autoSaveVersions(api, edited.current, who.current.meId)) timer.current = setTimeout(run, SETTLE_MS);
    // An Elemental board's columns stay locked and in place ("Unlock all" then Delete removed one).
    keepLayout(api, frames);
    // Stickies put in an Elemental column join it first, so the rows fit what they became.
    adoptZoneNotes(api, frames);
    fitCanvases(api, frames);
  }, [api]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // On load, an Elemental team board this person may edit gets its layout put right (rebuilt if
  // something removed it), once the scene has arrived. The save route does the same on every save.
  useEffect(() => {
    if (!api) return;
    let tries = 0;
    const heal = setInterval(() => {
      tries += 1;
      const scene = new Map(api.getSceneElementsIncludingDeleted().map((el) => [el.id, el]));
      const frames = teamFramesIn(api).filter((id) => {
        const access = accessOf(scene.get(id)!);
        return !access || canEditCanvas(access, who.current.meId, who.current.manager);
      });
      if (frames.length || tries >= 20) clearInterval(heal);
      if (frames.length && !isBusy(api.getAppState()) && !provisional.current()) keepLayout(api, frames);
    }, 1000);
    return () => clearInterval(heal);
  }, [api]);

  return useCallback(
    (changed: readonly OrderedExcalidrawElement[]) => {
      if (!api) return;
      const scene = new Map(api.getSceneElementsIncludingDeleted().map((el) => [el.id, el]));
      for (const el of changed) {
        // The canvas it is in: its own frame, its note's frame (for text), or itself.
        const containerId = (el as { containerId?: string | null }).containerId;
        const container = containerId ? scene.get(containerId) : undefined;
        const frameId = isProjectFrame(el) ? el.id : (el.frameId ?? container?.frameId ?? frameUnder(scene, el));
        const frame = frameId ? scene.get(frameId) : undefined;
        if (!frame || !isProjectFrame(frame)) continue;
        const access = accessOf(frame);
        if (access && !canEditCanvas(access, who.current.meId, who.current.manager)) continue;
        pending.current.add(frame.id);
        if (keepsVersions(frame)) {
          const cardId = containerId ?? (el.type === "rectangle" && el.customData?.card ? el.id : null);
          if (cardId) edited.current.add(cardId);
        }
      }
      if (pending.current.size && !timer.current) timer.current = setTimeout(run, SETTLE_MS);
    },
    [api, run],
  );
}
