/**
 * Whether a pointer update from Excalidraw should go out as this person's cursor.
 *
 * During a pinch or a two-finger pan Excalidraw reports every finger in turn,
 * each from its own spot. Sending them all made the cursor flick between the
 * fingers on everyone else's screen (Elemental boards, 7 Dec). Like Excalidraw's
 * own collab app, stay quiet while two or more pointers are down; the cursor
 * moves again once one finger lifts.
 */
export function shouldSendCursor(update: { pointersMap?: { size: number } }): boolean {
  return (update.pointersMap?.size ?? 0) < 2;
}
