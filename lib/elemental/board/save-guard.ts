import { type BoardEl, boardFixes, canonicalFor, isTeamFrame, teamFrameIdsIn } from "./layout";

/**
 * The server half of the fixed Elemental layout (layout.ts). Before a save is
 * merged, every change it makes to a team board's layout is put back, missing
 * or deleted layout is rebuilt, copies of starters and columns are cleaned,
 * and each saved note is tagged with its section. Everything else in the save
 * lands as sent. Layout fixes go back to the saver as corrections, so their
 * browser shows them at once; section tags are written silently (same version),
 * so they never race a student's next edit.
 */

const random = () => Math.floor(Math.random() * 2 ** 31);

/** The ids the guard needs from the database for these frames: the frames, their layout and starters, and the saved elements. */
export function idsToLoad(frames: readonly BoardEl[], incoming: readonly BoardEl[]): string[] {
  const ids = new Set(incoming.map((el) => el.id));
  for (const frame of frames) {
    const canon = canonicalFor(frame);
    if (!canon) continue;
    for (const id of canon.layout.keys()) ids.add(id);
    for (const id of canon.starters.keys()) ids.add(id);
  }
  return [...ids];
}

/**
 * The save as it may be stored. `saved` holds the database copies of the
 * frames, their layout and starters and the incoming ids (idsToLoad).
 */
export function guardSave(
  saved: ReadonlyMap<string, BoardEl>,
  incoming: readonly BoardEl[],
  now = Date.now(),
): { elements: BoardEl[]; corrected: BoardEl[] } {
  // Only team frames already stored on this board, live. A frame the save itself
  // invents gets no layout built for it, so a save can't make the server add more
  // than it sent (and a new frame arrives already built by frame.ts).
  const frameIds = teamFrameIdsIn(incoming).filter((id) => {
    const frame = saved.get(id);
    return isTeamFrame(frame) && !frame.isDeleted;
  });
  if (frameIds.length === 0) return { elements: [...incoming], corrected: [] };
  // What the board will be after this save: an incoming copy wins only where Postgres will take it (a higher version).
  const scene = new Map(saved);
  for (const el of incoming) {
    const before = saved.get(el.id);
    if (!before || (el.version ?? 0) > (before.version ?? 0)) scene.set(el.id, el);
  }
  const out = new Map(incoming.map((el) => [el.id, el]));
  const sent = new Set(incoming.filter((el) => scene.get(el.id) === el).map((el) => el.id));
  const corrected: BoardEl[] = [];
  for (const frameId of frameIds) {
    const { fixes, tags } = boardFixes([...scene.values()], frameId, { sections: true, sectionIds: sent });
    for (const fix of fixes) {
      const version = Math.max(fix.version ?? 0, saved.get(fix.id)?.version ?? 0, out.get(fix.id)?.version ?? 0) + 1;
      const el = { ...fix, version, versionNonce: random(), updated: now };
      out.set(el.id, el);
      scene.set(el.id, el);
      corrected.push(el);
    }
    for (const tag of tags) {
      out.set(tag.id, tag);
      scene.set(tag.id, tag);
    }
  }
  return { elements: [...out.values()], corrected };
}
