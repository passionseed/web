import { addVersion, hasUnsavedEdit, isVersionedCard, readVersions } from "./shift-cards";

/**
 * Versions that keep themselves, on canvases whose frame says so
 * (customData.autoVersions: an Elemental team board). Nobody presses "เก็บเวอร์ชัน":
 * when a person finishes editing a card that keeps versions, its text becomes
 * the next version. A person's edits within AUTO_VERSION_GAP_MS of their own
 * last version wait and go into the next one, so fixing a typo does not make
 * a version of its own. Versions only grow (the database keeps them that way),
 * so waiting is how edits are grouped. Pure: the caller applies the result.
 */

export const AUTO_VERSION_GAP_MS = 10 * 60 * 1000;

const squash = (s: string) => s.replace(/\s+/g, "");

/** Whether a frame keeps its cards' versions by itself. */
export const keepsVersions = (frame: { type?: string; customData?: Record<string, unknown> | null } | undefined): boolean =>
  frame?.type === "frame" && frame.customData?.autoVersions === true;

export type AutoVersionStep =
  /** Save this customData on the card: the new version is in it. */
  | { save: Record<string, unknown> }
  /** An edit to keep for the next version, once the gap has passed. */
  | "wait"
  /** Nothing to save: not a card that keeps versions, untouched, or already saved. */
  | "done";

export function autoVersionStep(input: {
  kind: unknown;
  customData: Record<string, unknown> | null | undefined;
  text: string;
  meId: string;
  now: number;
}): AutoVersionStep {
  const { kind, customData, text, meId, now } = input;
  if (!isVersionedCard(kind)) return "done";
  // A fill-in note still reading as its template has nothing in it to keep.
  const template = customData?.template;
  if (typeof template === "string" && squash(text) === squash(template)) return "done";
  const last = readVersions(customData).at(-1);
  if (last && !hasUnsavedEdit(customData, text)) return "done";
  if (last && last.by === meId && now - Date.parse(last.at) < AUTO_VERSION_GAP_MS) return "wait";
  const next = addVersion(kind, customData, { text, by: meId, at: new Date(now).toISOString() });
  return next ? { save: next } : "done";
}
