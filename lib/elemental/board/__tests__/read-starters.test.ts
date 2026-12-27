import { teamFrameId, buildTeamFrame } from "../frame";
import { readTeamBoard } from "../read";

const TEAM = "0f8b7c1e-1111-4222-8333-444455556666";
const OWNER = "00000000-0000-4000-8000-0000000000a0";
const FRAME = teamFrameId(TEAM);
const MAP = `${FRAME}-zone-map`;

type El = Record<string, unknown> & { id: string; type: string; x: number; customData?: Record<string, unknown> };

/** A board whose problem map has its core note and one cause written on. */
function writtenMap(): El[] {
  const written = new Set([`${MAP}-starter-0-t`, `${MAP}-starter-1-t`]);
  return (buildTeamFrame({ teamId: TEAM, label: "water-03", ownerId: OWNER, now: 1 }) as unknown as El[]).map((el) =>
    written.has(el.id) ? { ...el, text: "written by the team", originalText: "written by the team" } : el,
  );
}

describe("readTeamBoard: starter notes", () => {
  it("counts written problem-map notes in the map", () => {
    expect(readTeamBoard(writtenMap(), FRAME).columns.map).toBe(2);
  });

  it("still counts them when the map column was deleted", () => {
    const els = writtenMap().map((el) => (el.id === MAP ? { ...el, isDeleted: true } : el));
    expect(readTeamBoard(els, FRAME).columns.map).toBe(2);
  });

  it("counts a copied cause note dragged out past the column", () => {
    const cause = writtenMap().find((el) => el.id === `${MAP}-starter-1`)!;
    const copy = { ...cause, id: "copy", x: cause.x - 2000, frameId: FRAME, boundElements: [{ id: "copy-t", type: "text" }] };
    const label = { ...writtenMap().find((el) => el.id === `${MAP}-starter-1-t`)!, id: "copy-t", containerId: "copy" };
    const els = [...writtenMap().map((el) => (el.id === MAP ? { ...el, isDeleted: true } : el)), copy, label];
    expect(readTeamBoard(els, FRAME).columns.map).toBe(3);
  });

  it("leaves untouched starters and notes outside the frame out", () => {
    const fresh = buildTeamFrame({ teamId: TEAM, label: "water-03", ownerId: OWNER, now: 1 }) as unknown as El[];
    expect(readTeamBoard(fresh.map((el) => (el.id === MAP ? { ...el, isDeleted: true } : el)), FRAME).columns.map).toBe(0);
    const away = writtenMap().map((el) => (el.id === `${MAP}-starter-1` ? { ...el, frameId: null, x: -99999 } : el));
    expect(readTeamBoard(away.map((el) => (el.id === MAP ? { ...el, isDeleted: true } : el)), FRAME).columns.map).toBe(1);
  });
});
