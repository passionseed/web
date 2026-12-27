"use client";

import { CaptureUpdateAction, newElementWith } from "@excalidraw/excalidraw";
import type { ExcalidrawElement, ExcalidrawTextElement, OrderedExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";

import { autoVersionStep } from "@/lib/whiteboard/auto-versions";

/**
 * Saves the next version of each card this person edited on a canvas that
 * keeps versions by itself (autoVersionStep), once they have stopped typing on
 * it. Removes the cards that are settled from `cards`; the ones still waiting
 * stay for a later edit. Like canvas fit, it is not an undo step. Returns
 * whether one of them is still being typed on, so the caller looks again.
 */
export function autoSaveVersions(api: ExcalidrawImperativeAPI, cards: Set<string>, meId: string, now = Date.now()): boolean {
  if (cards.size === 0) return false;
  const all = api.getSceneElementsIncludingDeleted();
  const editing = api.getAppState().editingTextElement;
  const labels = new Map<string, ExcalidrawTextElement>();
  for (const el of all) if (el.type === "text" && el.containerId && !el.isDeleted) labels.set(el.containerId, el);
  const saves = new Map<string, Record<string, unknown>>();
  let typing = false;
  for (const id of [...cards]) {
    const card = all.find((el) => el.id === id && !el.isDeleted);
    if (!card) {
      cards.delete(id);
      continue;
    }
    // Still typing on it: its version waits until they leave the text.
    if (editing && (editing.id === labels.get(id)?.id || editing.id === id)) {
      typing = true;
      continue;
    }
    const label = labels.get(id);
    const step = autoVersionStep({
      kind: card.customData?.card,
      customData: card.customData,
      text: label?.originalText ?? label?.text ?? "",
      meId,
      now,
    });
    if (step === "wait") continue;
    cards.delete(id);
    if (step !== "done") saves.set(id, step.save);
  }
  if (saves.size === 0) return typing;
  api.updateScene({
    elements: all.map((el) => {
      const customData = saves.get(el.id);
      return customData ? (newElementWith(el as ExcalidrawElement, { customData }) as OrderedExcalidrawElement) : el;
    }),
    captureUpdate: CaptureUpdateAction.NEVER,
  });
  return typing;
}
