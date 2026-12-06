import { accessOf, canEditCanvas, canvasAccessMap, enforceCanvasAccessIn, isProjectFrame } from "./canvas-access";
import { MAX_VERSION_JUMP } from "./core";

/**
 * The browser side of canvas access (see canvas-access.ts). It keeps the last
 * trusted copy of every element: what the database sent, plus this browser's
 * own allowed edits. It checks this browser's edits against that copy
 * (undoing the ones the person may not make, and settling owners and note
 * versions the way Postgres will), and sorts live edits from others.
 *
 * A live edit says who sent it, but the sender writes that themselves, so it
 * proves nothing. Live edits that touch a SHIFT canvas are therefore never
 * trusted as they arrive: the browser fetches the saved copy once the sender's
 * save has gone through Postgres, which checked it. Meanwhile an edit whose
 * claimed sender may change that canvas is shown at once as a provisional copy
 * (so a teammate's drag moves live). It is locked, never saved or sent on from
 * here, and nobody here can edit it (an edit on it is put back), so a forged
 * one can never be saved under someone else's name. It is put back to the
 * trusted copy if no saved copy confirms it, and then not shown early again
 * until one does. Everything else on the board stays live.
 */

type Versioned = {
  id: string;
  type: string;
  version: number;
  versionNonce?: number;
  updated?: number;
  isDeleted?: boolean;
  frameId?: string | null;
  containerId?: string | null;
  customData?: Record<string, unknown> | null;
};

/** A new version of an element, bumped the way Excalidraw's newElementWith does, so it syncs and saves. */
function bump<T extends Versioned>(el: T, updates: Partial<T>): T {
  return {
    ...el,
    ...updates,
    version: el.version + 1,
    versionNonce: Math.floor(Math.random() * 2 ** 31),
    updated: Date.now(),
  };
}

const optional = (value: unknown, type: string) => value === undefined || value === null || typeof value === type;

/**
 * Whether the fields canvas access reads have the types browsers and Postgres agree on.
 * The server rejects anything else; a live edit from a tampered client gets the same treatment.
 */
export const wellFormed = (el: Versioned): boolean =>
  typeof el.id === "string" &&
  typeof el.type === "string" &&
  Number.isSafeInteger(el.version) &&
  el.version >= 0 &&
  optional(el.isDeleted, "boolean") &&
  optional(el.frameId, "string") &&
  optional(el.containerId, "string") &&
  optional(el.customData?.project, "string");

export type CanvasGuard<T extends Versioned> = {
  /**
   * Checks this browser's edits since the last check. `fixes` are elements to
   * put back into the scene: edits undone (something new put into someone
   * else's canvas is removed), canvas owners set, and note versions restored.
   * `blocked` counts the edits that were not allowed, and `changed` lists
   * every element this browser changed since the last check.
   */
  checkLocal(elements: readonly T[], me: string, manager: boolean): { fixes: T[]; blocked: number; changed: T[] };
  /**
   * Sorts live edits from others: `apply` can be shown and trusted now;
   * `verify` touch a SHIFT canvas and must come from the database instead (id
   * to the version the sender announced). `show` are the ones in `verify` whose
   * claimed sender may change that canvas: shown now as provisional copies
   * until the saved copy arrives. `manager` says whether a user moderates the board.
   */
  filterRemote(remote: readonly T[], manager?: (userId: string) => boolean): { apply: T[]; show: T[]; verify: Map<string, number> };
  /** Whether this exact copy (version and nonce) is a provisional one from someone else, not trusted. */
  isProvisional(el: T): boolean;
  /** Forgets provisional copies from `shown` that did not make it into the scene (this person's own edit won). */
  dropUnshown(scene: readonly T[], shown: readonly T[]): void;
  /**
   * The trusted copies to put back for these ids where the scene still shows a
   * provisional copy (one that is not trusted yet is removed). They stay
   * provisional, so a saved copy that comes later still replaces them, and
   * these elements are not shown early again until a saved copy is trusted.
   */
  undoProvisional(scene: readonly T[], ids: Iterable<string>): T[];
  /** Whether live edits to this element always wait for the saved copy (it has touched a canvas). */
  isHeld(id: string): boolean;
  /** Copies from the database (fetched, or the answer to a save): trusted as they are. */
  trust(saved: readonly T[]): void;
};

export function createCanvasGuard<T extends Versioned>(initial: readonly T[]): CanvasGuard<T> {
  // Kept up to date one element at a time, so checking an edit costs the size of the edit.
  const trusted = new Map<string, T>(initial.map((el) => [el.id, el]));
  const access = canvasAccessMap(initial);
  // Elements whose live edits have touched a canvas. They keep waiting for the saved copy: before
  // that arrives this browser cannot tell whether a later live edit (say, one that moves the
  // element out of the canvas first) is real.
  const held = new Set<string>();
  // Every canvas a held element's live edits have touched: a later one is shown only to people
  // allowed on all of them, so nobody can show a teammate's note dragged out of its canvas.
  const heldIn = new Map<string, Set<string>>();
  // Copies shown from others' live edits that the database has not confirmed yet, as shown.
  const provisional = new Map<string, T>();
  // Elements whose provisional copy was never confirmed: not shown early again until a saved copy is.
  const distrusted = new Set<string>();
  const sameCopy = (a: T | undefined, b: T) => a !== undefined && a.version === b.version && a.versionNonce === b.versionNonce;
  const isProvisional = (el: T) => sameCopy(provisional.get(el.id), el);
  const remember = (el: T) => {
    trusted.set(el.id, el);
    const canvas = accessOf(el);
    if (canvas) access.set(el.id, canvas);
    else access.delete(el.id);
  };

  /**
   * The canvases a live edit touches: one it was in or is going into, itself, or its note's.
   * `unknown` is set when one of them is not a trusted canvas yet (a new one in the same batch).
   */
  const canvasesOf = (el: T, batch: ReadonlyMap<string, T>): { ids: Set<string>; unknown: boolean } => {
    const known = trusted.get(el.id);
    const ids = new Set<string>();
    let unknown = false;
    const add = (id: string | null | undefined) => {
      if (!id) return;
      if (access.has(id)) ids.add(id);
      else if (isProjectFrame(batch.get(id))) unknown = true;
    };
    if (access.has(el.id)) ids.add(el.id);
    else if (isProjectFrame(el) || isProjectFrame(known)) unknown = true;
    add(known?.frameId);
    add(el.frameId);
    for (const containerId of [known?.containerId, el.containerId]) {
      if (!containerId) continue;
      add(batch.get(containerId)?.frameId);
      add(trusted.get(containerId)?.frameId);
    }
    return { ids, unknown };
  };

  return {
    checkLocal(elements, me, manager) {
      const changed: T[] = [];
      const fixes: T[] = [];
      for (const el of elements) {
        // Provisional copies from others are not this person's edits.
        if (trusted.get(el.id)?.version === el.version || isProvisional(el)) continue;
        // An edit on top of one would save content nobody confirmed under this person's name: put it back.
        const shown = provisional.get(el.id);
        if (shown) fixes.push(shown);
        else changed.push(el);
      }
      if (changed.length === 0) return { fixes, blocked: 0, changed };
      const originals = new Map(changed.map((el) => [el.id, el]));
      const { allowed, dropped } = enforceCanvasAccessIn(trusted, access, changed, me, manager);

      for (const el of allowed) {
        const original = originals.get(el.id)!;
        if (el === original) {
          remember(el);
          continue;
        }
        const fixed = bump(original, { customData: el.customData } as Partial<T>);
        remember(fixed);
        fixes.push(fixed);
      }
      for (const el of dropped) {
        const before = trusted.get(el.id);
        const fixed = before ?? bump(el, { isDeleted: true } as Partial<T>);
        remember(fixed);
        fixes.push(fixed);
      }
      return { fixes, blocked: dropped.length, changed };
    },

    filterRemote(remote, manager) {
      const batch = new Map<string, T>();
      for (const el of remote) {
        if (!wellFormed(el)) continue;
        // Nobody's edit raises a version this far; an element pushed out of reach would block everyone's later edits.
        if (el.version > (trusted.get(el.id)?.version ?? 0) + MAX_VERSION_JUMP) continue;
        const queued = batch.get(el.id);
        if (!queued || el.version >= queued.version) batch.set(el.id, el);
      }
      const apply: T[] = [];
      const show: T[] = [];
      const verify = new Map<string, number>();
      for (const el of batch.values()) {
        const { ids, unknown } = canvasesOf(el, batch);
        if (!held.has(el.id) && ids.size === 0 && !unknown) {
          apply.push(el);
          continue;
        }
        held.add(el.id);
        verify.set(el.id, el.version);
        const canvases = heldIn.get(el.id) ?? new Set<string>();
        for (const id of ids) canvases.add(id);
        heldIn.set(el.id, canvases);
        // Shown at once only when its claimed sender may change every canvas it touched.
        const by = el.customData?.updatedBy;
        // A canvas not trusted yet (a new one) cannot be judged, a canvas's own frame (its owner and
        // team) is never shown early, and nor is an element whose last early copy was never confirmed.
        if (unknown || canvases.size === 0 || typeof by !== "string") continue;
        if (access.has(el.id) || isProjectFrame(el) || distrusted.has(el.id)) continue;
        const mod = manager?.(by) ?? false;
        const allowed = [...canvases].every((id) => {
          const canvas = access.get(id);
          return canvas !== undefined && canEditCanvas(canvas, by, mod);
        });
        if (allowed) {
          // Locked, so nobody here starts editing a copy that is not confirmed yet.
          const copy = { ...el, locked: true } as T;
          provisional.set(el.id, copy);
          show.push(copy);
        }
      }
      for (const el of apply) {
        if ((trusted.get(el.id)?.version ?? -1) < el.version) remember(el);
      }
      return { apply, show, verify };
    },

    isHeld: (id) => held.has(id),

    isProvisional,

    dropUnshown(scene, shown) {
      if (shown.length === 0) return;
      const inScene = new Map(scene.map((el) => [el.id, el]));
      for (const el of shown) {
        if (sameCopy(provisional.get(el.id), el) && !sameCopy(inScene.get(el.id), el)) provisional.delete(el.id);
      }
    },

    undoProvisional(scene, ids) {
      const wanted = new Set(ids);
      const out: T[] = [];
      for (const el of scene) {
        if (!wanted.has(el.id) || !isProvisional(el)) continue;
        const back = trusted.get(el.id);
        // Never confirmed: removed at the same version, and still provisional so a late saved copy replaces it.
        const undone = back ?? ({ ...el, isDeleted: true } as T);
        if (back) provisional.delete(el.id);
        else provisional.set(el.id, undone);
        distrusted.add(el.id);
        out.push(undone);
      }
      return out;
    },

    trust(saved) {
      for (const el of saved) {
        remember(el);
        distrusted.delete(el.id);
        const p = provisional.get(el.id);
        if (p && el.version >= p.version) provisional.delete(el.id);
      }
    },
  };
}
