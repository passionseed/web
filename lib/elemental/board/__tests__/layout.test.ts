import { buildTeamFrame, teamFrameId } from "../frame";
import { type BoardEl, boardFixes, canonicalFor, driftOf, SECTION_KEY } from "../layout";
import { guardSave } from "../save-guard";

const TEAM = "0f8b7c1e-1111-4222-8333-444455556666";
const OWNER = "00000000-0000-4000-8000-0000000000a0";
const FRAME = teamFrameId(TEAM);
const MAP = `${FRAME}-zone-map`;
const board = () => buildTeamFrame({ teamId: TEAM, label: "water-03", ownerId: OWNER, now: 1 }) as unknown as BoardEl[];
const apply = (els: BoardEl[]) => {
  const byId = new Map(boardFixes(els, FRAME).fixes.map((f) => [f.id, f]));
  const known = new Set(els.map((el) => el.id));
  return [...els.map((el) => byId.get(el.id) ?? el), ...[...byId.values()].filter((f) => !known.has(f.id))];
};

describe("Elemental fixed layout", () => {
  it("finds nothing to fix on a fresh board", () => {
    expect(boardFixes(board(), FRAME)).toEqual({ fixes: [], tags: [] });
    expect(driftOf(board(), FRAME)).toEqual({});
  });

  it("relocks everything after Unlock all, and leaves notes unlocked", () => {
    const fixed = apply(board().map((el) => ({ ...el, locked: false })));
    const layout = canonicalFor(fixed.find((el) => el.id === FRAME)!, fixed)!.layout;
    for (const id of layout.keys()) if (id !== FRAME) expect(fixed.find((el) => el.id === id)!.locked).toBe(true);
    expect(fixed.filter((el) => el.customData?.elementalStarter).every((el) => el.locked === false)).toBe(true);
  });

  it("brings back a deleted or missing column in place, and ungroups pieces", () => {
    const original = board().find((el) => el.id === MAP)!;
    const deleted = apply(board().map((el) => (el.id === MAP ? { ...el, x: el.x + 233, isDeleted: true, groupIds: ["g"] } : el)));
    expect(deleted.find((el) => el.id === MAP)).toMatchObject({ isDeleted: false, locked: true, x: original.x, y: original.y, groupIds: [] });
    const missing = apply(board().filter((el) => el.id !== MAP));
    expect(missing.find((el) => el.id === MAP)).toMatchObject({ isDeleted: false, x: original.x });
  });

  it("follows the columns: a frame moved with its children stays; one resized from its edge goes back around them", () => {
    const original = board().find((el) => el.id === MAP)!;
    const frame0 = board().find((el) => el.id === FRAME)!;
    const together = board().map((el) => (el.id === FRAME || el.frameId === FRAME ? { ...el, x: el.x - 500, y: el.y + 40 } : el));
    expect(boardFixes(together, FRAME).fixes).toEqual([]);
    const resized = apply(board().map((el) => (el.id === FRAME ? { ...el, x: el.x - 300, width: el.width + 300 } : el)));
    expect(resized.find((el) => el.id === FRAME)).toMatchObject({ x: frame0.x, width: frame0.width });
    expect(resized.find((el) => el.id === MAP)).toMatchObject({ x: original.x });
    const onlyZonesLeft = apply(board().map((el) => (el.id === MAP ? { ...el, isDeleted: true } : el.frameId === FRAME ? { ...el, x: el.x + 50 } : el)));
    expect(onlyZonesLeft.find((el) => el.id === MAP)).toMatchObject({ isDeleted: false, x: original.x + 50 });
  });

  it("puts back retexted labels and lets columns grow but not shrink", () => {
    const title = `${MAP}-title`;
    const els = board().map((el) => (el.id === title ? { ...el, text: "x", originalText: "x" } : el.id === MAP ? { ...el, height: 10 } : el));
    const fixed = apply(els);
    expect(fixed.find((el) => el.id === title)!.originalText).toBe(board().find((el) => el.id === title)!.originalText);
    expect(fixed.find((el) => el.id === MAP)!.height).toBe(board().find((el) => el.id === MAP)!.height);
    expect(boardFixes(board().map((el) => (el.id === MAP ? { ...el, height: 2000 } : el)), FRAME).fixes).toEqual([]);
  });

  it("makes a copy of a starter a plain note, restores lost starter tags, and removes pasted columns", () => {
    const core = board().find((el) => el.id === `${MAP}-starter-0`)!;
    const zone = board().find((el) => el.id === `${FRAME}-zone-target`)!;
    const els = [
      ...board().map((el) => (el.id === core.id ? { ...el, customData: { createdBy: OWNER } } : el)),
      { ...core, id: "copy" },
      { ...zone, id: "pasted-zone" },
    ];
    const fixed = apply(els);
    expect(fixed.find((el) => el.id === "copy")!.customData).not.toHaveProperty("elementalStarter");
    expect(fixed.find((el) => el.id === "copy")!.customData).toHaveProperty("template");
    expect(fixed.find((el) => el.id === core.id)!.customData).toMatchObject({ elementalStarter: "core", card: "problem" });
    expect(fixed.find((el) => el.id === "pasted-zone")!.isDeleted).toBe(true);
  });

  it("tags notes with the column under them, else the nearest one", () => {
    const zone = board().find((el) => el.id === `${FRAME}-zone-idea`)!;
    const note = { id: "n", type: "rectangle", x: zone.x + 30, y: zone.y + 9999, width: 10, height: 10, frameId: FRAME, customData: {} } as BoardEl;
    const { tags } = boardFixes([...board(), note], FRAME, { sections: true });
    expect(tags.find((t) => t.id === "n")!.customData![SECTION_KEY]).toBe("idea");
  });
});

describe("guardSave", () => {
  const saved = () => new Map(board().map((el) => [el.id, { ...el, version: 5 }]));

  it("lets a note edit land and puts a column deletion in the same save back, as a correction", () => {
    const zone = { ...saved().get(MAP)!, isDeleted: true, version: 6 };
    const note = { ...saved().get(`${MAP}-starter-1`)!, x: 1, version: 6 };
    const { elements, corrected } = guardSave(saved(), [zone, note]);
    expect(elements.find((el) => el.id === MAP)).toMatchObject({ isDeleted: false, locked: true, version: 7 });
    expect(elements.find((el) => el.id === note.id)!.x).toBe(1);
    expect(corrected.map((el) => el.id)).toEqual([MAP]);
  });

  it("tags saved notes silently, at the version they were sent", () => {
    const note = { ...saved().get(`${FRAME}-zone-idea-starter-0`)!, version: 6 };
    const { elements, corrected } = guardSave(saved(), [note]);
    expect(elements[0]).toMatchObject({ version: 6, customData: expect.objectContaining({ [SECTION_KEY]: "idea" }) });
    expect(corrected).toEqual([]);
  });

  it("builds nothing for a team frame the save invents (not stored on the board)", () => {
    const forged = board().map((el) => ({ ...el, version: 1 }));
    const { elements, corrected } = guardSave(new Map(), forged);
    expect(elements).toHaveLength(forged.length);
    expect(corrected).toEqual([]);
    const otherTeam = buildTeamFrame({ teamId: "1a2b3c4d-1111-4222-8333-444455556666", label: "fire-07", ownerId: OWNER, now: 1 }) as unknown as BoardEl[];
    const frameOnly = otherTeam.filter((el) => el.type === "frame");
    expect(guardSave(saved(), frameOnly).elements).toHaveLength(frameOnly.length);
  });

  it("leaves boards without a team frame alone", () => {
    const plain = [{ id: "a", type: "rectangle", x: 0, y: 0, width: 1, height: 1, version: 2 }] as BoardEl[];
    expect(guardSave(new Map(), plain)).toEqual({ elements: plain, corrected: [] });
  });
});
