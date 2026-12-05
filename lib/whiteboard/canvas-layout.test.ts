import { buildTeamFrame, teamFrameId } from "@/lib/elemental/board/frame";

import { type LayoutElement, layoutRepairs } from "./canvas-layout";

const TEAM = "0f8b7c1e-1111-4222-8333-444455556666";
const OWNER = "00000000-0000-4000-8000-0000000000a0";
const FRAME = teamFrameId(TEAM);
const MAP = `${FRAME}-zone-map`;

const board = () => buildTeamFrame({ teamId: TEAM, label: "water-03", ownerId: OWNER, now: 1 }) as unknown as LayoutElement[];
const apply = (els: LayoutElement[]) => {
  const byId = new Map(layoutRepairs(els, FRAME).map((r) => [r.id, r]));
  return els.map((el) => ({ ...el, ...byId.get(el.id) }));
};

describe("layoutRepairs", () => {
  it("leaves a fresh board alone", () => {
    expect(layoutRepairs(board(), FRAME)).toEqual([]);
  });

  it("locks every column and label again after Unlock all, and leaves the notes unlocked", () => {
    const unlocked = board().map((el) => ({ ...el, locked: false }));
    const fixed = apply(unlocked);
    const layout = fixed.filter((el) => el.customData?.zone || el.customData?.zoneLabel || el.customData?.canvasHint);
    expect(layout.length).toBeGreaterThan(0);
    expect(layout.every((el) => el.locked === true)).toBe(true);
    expect(fixed.filter((el) => el.customData?.elementalStarter).every((el) => el.locked === false)).toBe(true);
  });

  it("brings back a deleted column under its title, level with the other columns", () => {
    const original = board().find((el) => el.id === MAP)!;
    const els = board().map((el) => (el.id === MAP ? { ...el, x: el.x + 233, y: el.y + 4, locked: false, isDeleted: true } : el));
    const map = apply(els).find((el) => el.id === MAP)!;
    expect(map).toMatchObject({ isDeleted: false, locked: true, x: original.x, y: original.y });
  });

  it("brings back deleted titles and labels too", () => {
    const els = board().map((el) => (el.customData?.zoneLabel === "map" ? { ...el, isDeleted: true } : el));
    expect(apply(els).filter((el) => el.customData?.zoneLabel === "map").every((el) => !el.isDeleted && el.locked)).toBe(true);
  });

  it("does not touch a students' copy of a column, or a SHIFT canvas", () => {
    const copy = { ...board().find((el) => el.id === MAP)!, id: "copy-of-map", locked: false };
    expect(layoutRepairs([...board(), copy], FRAME)).toEqual([]);
    const shift = board().map((el) => (el.id === FRAME ? { ...el, customData: { project: FRAME } } : { ...el, locked: false }));
    expect(layoutRepairs(shift, FRAME)).toEqual([]);
  });
});
