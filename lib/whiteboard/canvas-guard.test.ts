import { createCanvasGuard } from "./canvas-guard";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const OWNER = id(1);
const MATE = id(2);
const OTHER = id(3);
const STAFF = id(4);

type El = {
  id: string;
  type: string;
  version: number;
  versionNonce?: number;
  locked?: boolean;
  frameId?: string | null;
  containerId?: string | null;
  isDeleted?: boolean;
  x?: number;
  customData?: Record<string, unknown> | null;
};

const frame: El = { id: "F", type: "frame", version: 1, customData: { project: "p1", owner: OWNER, editors: [MATE] } };
const note: El = { id: "N", type: "rectangle", version: 1, frameId: "F", x: 0 };
const loose: El = { id: "L", type: "rectangle", version: 1, x: 0 };
const scene = [frame, note, loose];

describe("canvas guard: this browser's edits", () => {
  it("keeps allowed edits and undoes the rest", () => {
    const guard = createCanvasGuard(scene);
    const { fixes, blocked } = guard.checkLocal([frame, { ...note, version: 2, x: 50 }, { ...loose, version: 2, x: 9 }], OTHER, false);
    expect(blocked).toBe(1);
    expect(fixes).toEqual([note]);
    // The undone note and the kept edit now count as seen.
    expect(guard.checkLocal([frame, note, { ...loose, version: 2, x: 9 }], OTHER, false)).toEqual({ fixes: [], blocked: 0, changed: [] });
  });

  it("lists only this browser's own changes, not live edits it showed from others", () => {
    const guard = createCanvasGuard(scene);
    const fromOthers = { ...loose, version: 2, x: 30 };
    expect(guard.filterRemote([fromOthers]).apply).toEqual([fromOthers]);
    expect(guard.checkLocal([frame, note, fromOthers], MATE, false).changed).toEqual([]);
    const mine = { ...note, version: 2, x: 70 };
    expect(guard.checkLocal([frame, mine, fromOthers], MATE, false).changed).toEqual([mine]);
  });

  it("lets the team and the board owner edit", () => {
    expect(createCanvasGuard(scene).checkLocal([{ ...note, version: 2 }], MATE, false).blocked).toBe(0);
    expect(createCanvasGuard(scene).checkLocal([{ ...note, version: 2 }], STAFF, true).blocked).toBe(0);
  });

  it("removes something new an outsider puts into a canvas", () => {
    const { fixes } = createCanvasGuard(scene).checkLocal([{ id: "X", type: "rectangle", version: 1, frameId: "F" }], OTHER, false);
    expect(fixes[0]).toMatchObject({ id: "X", isDeleted: true, version: 2 });
  });

  it("gives a new canvas to its maker, as a new version so it syncs", () => {
    const made: El = { id: "G", type: "frame", version: 3, customData: { project: "p2" } };
    const { fixes } = createCanvasGuard(scene).checkLocal([made], OTHER, false);
    expect(fixes[0]).toMatchObject({ id: "G", version: 4, customData: { project: "p2", owner: OTHER, editors: [] } });
  });
});

describe("canvas guard: note versions", () => {
  const v1 = { v: 1, text: "แรก", at: "2026-11-01T03:00:00.000Z", by: OWNER };
  const card: El = { id: "C", type: "rectangle", version: 1, frameId: "F", customData: { card: "problem", versions: [v1] } };

  it("puts back a version someone removed (an undo, or a tampered client)", () => {
    const guard = createCanvasGuard([...scene, card]);
    const { fixes, blocked } = guard.checkLocal([{ ...card, version: 2, customData: { card: "problem", versions: [] } }], MATE, false);
    expect(blocked).toBe(0);
    expect(fixes).toHaveLength(1);
    expect(fixes[0]).toMatchObject({ id: "C", version: 3, customData: { versions: [v1] } });
  });

  it("keeps a new version as written by this person", () => {
    const guard = createCanvasGuard([...scene, card]);
    const v2 = { v: 2, text: "ใหม่", at: new Date().toISOString(), by: MATE };
    expect(guard.checkLocal([{ ...card, version: 2, customData: { card: "problem", versions: [v1, v2] } }], MATE, false)).toMatchObject({
      fixes: [],
      blocked: 0,
    });
  });
});

describe("canvas guard: live edits from others", () => {
  const from = (user: string, el: El): El => ({ ...el, customData: { ...el.customData, updatedBy: user } });

  it("shows edits outside canvases at once", () => {
    const guard = createCanvasGuard(scene);
    const free = from(OTHER, { ...loose, version: 2, x: 4 });
    expect(guard.filterRemote([free])).toEqual({ apply: [free], show: [], verify: new Map() });
    // Now trusted: the same element arriving again is no change of this browser's.
    expect(guard.checkLocal([frame, note, free], OTHER, false)).toEqual({ fixes: [], blocked: 0, changed: [] });
  });

  it("holds every edit touching a canvas for its saved copy, whoever it claims to be from", () => {
    const guard = createCanvasGuard(scene);
    const forged = from(STAFF, { ...note, version: 5, x: 99 });
    const intoCanvas = from(MATE, { ...loose, version: 2, frameId: "F" });
    const frameEdit = from(OWNER, { ...frame, version: 2, customData: { project: "p1", owner: OWNER, editors: [MATE, OTHER] } });
    const { apply, show, verify } = guard.filterRemote([forged, intoCanvas, frameEdit]);
    expect(apply).toEqual([]);
    // Claimed by someone allowed on the canvas: shown for now, locked, never trusted. A canvas's
    // own frame never is, and nor is an edit claimed by someone outside the team.
    expect(show).toEqual([{ ...intoCanvas, locked: true }]);
    expect(verify).toEqual(
      new Map([
        ["N", 5],
        ["L", 2],
        ["F", 2],
      ]),
    );
  });

  it("holds new canvases and what is in them until saved", () => {
    const guard = createCanvasGuard(scene);
    const made = from(OTHER, { id: "G", type: "frame", version: 1, customData: { project: "p2", owner: OWNER } });
    const inside = from(OTHER, { id: "Y", type: "rectangle", version: 1, frameId: "G" });
    expect([...guard.filterRemote([made, inside]).verify.keys()]).toEqual(["G", "Y"]);
  });

  it("holds text for a note on a canvas, before or after", () => {
    const guard = createCanvasGuard([...scene, { id: "T", type: "text", version: 1, containerId: "N" }]);
    const retyped = from(MATE, { id: "T", type: "text", version: 2, containerId: "N" });
    const moved = from(MATE, { id: "T", type: "text", version: 3, containerId: "L" });
    expect([...guard.filterRemote([retyped]).verify.keys()]).toEqual(["T"]);
    expect([...guard.filterRemote([moved]).verify.keys()]).toEqual(["T"]);
  });

  it("keeps holding an element once it touched a canvas, so a later fake cannot move it out first", () => {
    const guard = createCanvasGuard(scene);
    // A teammate's new note in the canvas: not saved yet, so not in the trusted copy.
    const real = from(MATE, { id: "N2", type: "rectangle", version: 1, frameId: "F" });
    expect([...guard.filterRemote([real]).verify.keys()]).toEqual(["N2"]);
    // Someone else re-sends it outside the canvas with a higher version.
    const fake = from(OTHER, { id: "N2", type: "rectangle", version: 50, frameId: null });
    expect(guard.filterRemote([fake])).toEqual({ apply: [], show: [], verify: new Map([["N2", 50]]) });
    expect(guard.isHeld("N2")).toBe(true);
    expect(guard.isHeld("L")).toBe(false);
  });

  it("trusts saved copies from the database, so later edits are judged against them", () => {
    const guard = createCanvasGuard(scene);
    const savedFrame = { ...frame, version: 2, customData: { project: "p1", owner: OWNER, editors: [MATE, OTHER] } };
    guard.trust([savedFrame]);
    // OTHER is on the team now.
    expect(guard.checkLocal([savedFrame, { ...note, version: 2, x: 3 }], OTHER, false).blocked).toBe(0);
  });

  it("ignores badly typed live edits, like a string isDeleted that browsers read as true", () => {
    const guard = createCanvasGuard(scene);
    const sneaky = from(MATE, { ...loose, version: 2, isDeleted: "false" as unknown as boolean });
    expect(guard.filterRemote([sneaky])).toEqual({ apply: [], show: [], verify: new Map() });
  });

  it("ignores live edits that push a version out of reach of later edits", () => {
    const guard = createCanvasGuard(scene);
    expect(guard.filterRemote([from(OTHER, { ...loose, version: 2_000_000 })]).apply).toEqual([]);
    expect(guard.filterRemote([from(OTHER, { ...loose, version: 2 ** 60 })]).apply).toEqual([]);
  });
});

describe("canvas guard: provisional live edits", () => {
  const from = (user: string, el: El): El => ({ ...el, customData: { ...el.customData, updatedBy: user } });
  const nonce = (el: El, versionNonce: number): El => ({ ...el, versionNonce });
  const locked = (el: El): El => ({ ...el, locked: true });

  it("shows a teammate's drag on the canvas at once, locked, while still waiting for the saved copy", () => {
    const guard = createCanvasGuard(scene);
    const dragged = nonce(from(MATE, { ...note, version: 2, x: 40 }), 7);
    expect(guard.filterRemote([dragged])).toEqual({ apply: [], show: [locked(dragged)], verify: new Map([["N", 2]]) });
    expect(guard.isProvisional(dragged)).toBe(true);
    // The same version with another nonce is not the copy that was shown.
    expect(guard.isProvisional({ ...dragged, versionNonce: 8 })).toBe(false);
  });

  it("shows a moderator's edit, and holds an outsider's without showing it", () => {
    const guard = createCanvasGuard(scene);
    const staff = from(STAFF, { ...note, version: 2, x: 1 });
    const outsider = from(OTHER, { ...note, version: 3, x: 2 });
    expect(guard.filterRemote([staff], (u) => u === STAFF).show).toEqual([locked(staff)]);
    expect(guard.filterRemote([outsider], (u) => u === STAFF)).toEqual({ apply: [], show: [], verify: new Map([["N", 3]]) });
  });

  it("does not show an edit with no sender, one into a canvas made in the same batch, or a canvas's own frame", () => {
    const guard = createCanvasGuard(scene);
    expect(guard.filterRemote([{ ...note, version: 2 }]).show).toEqual([]);
    const made = from(OTHER, { id: "G", type: "frame", version: 1, customData: { project: "p2", owner: OTHER } });
    const inside = from(OTHER, { id: "Y", type: "rectangle", version: 1, frameId: "G" });
    expect(guard.filterRemote([made, inside]).show).toEqual([]);
    const handedOver = from(OWNER, { ...frame, version: 2, customData: { project: "p1", owner: MATE, editors: [] } });
    expect(guard.filterRemote([handedOver]).show).toEqual([]);
  });

  it("does not count a provisional copy as this person's edit, and puts back an edit made on it", () => {
    const guard = createCanvasGuard(scene);
    const dragged = nonce(from(MATE, { ...note, version: 2, x: 40 }), 7);
    const [shown] = guard.filterRemote([dragged]).show;
    expect(guard.checkLocal([frame, shown, loose], OWNER, false)).toEqual({ fixes: [], blocked: 0, changed: [] });
    // Even someone allowed on the canvas: saving it would store content nobody confirmed under their name.
    const onTop = nonce({ ...shown, version: 3, x: 41, locked: false }, 9);
    expect(guard.checkLocal([frame, onTop, loose], OWNER, false)).toEqual({ fixes: [shown], blocked: 0, changed: [] });
  });

  it("puts the trusted copy back when nothing confirmed the edit, and removes one never saved", () => {
    const guard = createCanvasGuard(scene);
    const dragged = nonce(from(MATE, { ...note, version: 2, x: 40 }), 7);
    const made = nonce(from(MATE, { id: "N3", type: "rectangle", version: 1, frameId: "F" }), 3);
    const shown = guard.filterRemote([dragged, made]).show;
    const undone = guard.undoProvisional([frame, ...shown, loose], ["N", "N3"]);
    expect(undone).toEqual([note, { ...locked(made), isDeleted: true }]);
    // The removed copy stays provisional, so a saved copy that comes late still replaces it.
    expect(guard.isProvisional({ ...made, isDeleted: true })).toBe(true);
    expect(guard.isProvisional(note)).toBe(false);
  });

  it("does not show an element early again after its copy was never confirmed, until a saved copy is", () => {
    const guard = createCanvasGuard(scene);
    const first = nonce(from(MATE, { ...note, version: 2, x: 40 }), 7);
    guard.undoProvisional(guard.filterRemote([first]).show, ["N"]);
    const again = nonce(from(MATE, { ...note, version: 3, x: 50 }), 8);
    expect(guard.filterRemote([again])).toEqual({ apply: [], show: [], verify: new Map([["N", 3]]) });
    guard.trust([{ ...note, version: 3, x: 50 }]);
    expect(guard.filterRemote([nonce(from(MATE, { ...note, version: 4 }), 9)]).show).toHaveLength(1);
  });

  it("leaves alone an element this person has edited since", () => {
    const guard = createCanvasGuard(scene);
    const dragged = nonce(from(MATE, { ...note, version: 2, x: 40 }), 7);
    guard.filterRemote([dragged]);
    expect(guard.undoProvisional([nonce({ ...dragged, version: 3 }, 9)], ["N"])).toEqual([]);
  });

  it("forgets a copy that did not make it on screen, so this person's own edit is theirs", () => {
    const guard = createCanvasGuard(scene);
    const dragged = nonce(from(MATE, { ...note, version: 2, x: 40 }), 7);
    const shown = guard.filterRemote([dragged]).show;
    // This person was dragging it too and their copy won the merge.
    const mine = nonce({ ...note, version: 4, x: 90 }, 11);
    guard.dropUnshown([frame, mine, loose], shown);
    expect(guard.isProvisional(dragged)).toBe(false);
    expect(guard.checkLocal([frame, mine, loose], MATE, false)).toMatchObject({ fixes: [], changed: [mine] });
  });

  it("stops being provisional once the saved copy is trusted", () => {
    const guard = createCanvasGuard(scene);
    const dragged = nonce(from(MATE, { ...note, version: 2, x: 40 }), 7);
    guard.filterRemote([dragged]);
    guard.trust([dragged]);
    expect(guard.isProvisional(dragged)).toBe(false);
    expect(guard.checkLocal([frame, dragged, loose], OWNER, false).changed).toEqual([]);
  });
});
