import { buildTeamFrame } from "@/lib/elemental/board/frame";

import { type AdoptElement, zoneAdoptions } from "./zone-adopt";

const TEAM = "0f8b7c1e-1111-4222-8333-444455556666";
const FRAME = `elemental-${TEAM}`;
const board = () => buildTeamFrame({ teamId: TEAM, label: "water-03", ownerId: "o", now: 1 }) as unknown as AdoptElement[];
const zoneOf = (els: AdoptElement[], key: string) => els.find((el) => el.customData?.zone === key)!;

/** A plain sticky from the sticky tool: square, its border its fill, no tags. */
const sticky = (id: string, at: { x: number; y: number }, extra: Partial<AdoptElement> = {}): AdoptElement => ({
  id,
  type: "rectangle",
  x: at.x,
  y: at.y,
  width: 200,
  height: 200,
  backgroundColor: "#ffc9c9",
  strokeColor: "#ffc9c9",
  frameId: FRAME,
  ...extra,
});
const words = (id: string, containerId: string, text: string): AdoptElement => ({ id, type: "text", x: 0, y: 0, width: 10, height: 10, containerId, text, originalText: text, frameId: FRAME });
const lowIn = (zone: AdoptElement) => ({ x: zone.x + 40, y: zone.y + zone.height - 260 });

describe("zoneAdoptions", () => {
  it("leaves a fresh board as built", () => {
    expect(zoneAdoptions(board(), FRAME)).toEqual([]);
  });

  it("brings a written sticky into its column: the column's colour and card kind", () => {
    const els = board();
    const problem = zoneOf(els, "problem");
    const [a] = zoneAdoptions([...els, sticky("s", lowIn(problem), { boundElements: [{ id: "s-t", type: "text" }] }), words("s-t", "s", "แม่ค้ารอคิวนาน")], FRAME);
    expect(a).toMatchObject({
      id: "s",
      zoneId: problem.id,
      blank: false,
      textIds: ["s-t"],
      change: { backgroundColor: "#ffb3d1", strokeColor: "#ffb3d1", frameId: FRAME, customData: { card: "problem" } },
    });
  });

  it("drops the card kind in a column that is not a SHIFT kind (pitch), and keeps other tags", () => {
    const els = board();
    const pitch = zoneOf(els, "pitch");
    const [a] = zoneAdoptions([...els, sticky("s", lowIn(pitch), { customData: { card: "idea", createdBy: "u1" }, boundElements: [{ id: "t", type: "text" }] }), words("t", "s", "ขอลองอีก")], FRAME);
    expect(a.change.customData).toEqual({ createdBy: "u1" });
    expect(a.change.backgroundColor).toBe("#b5f0b0");
  });

  it("marks a blank sticky to become the column's note", () => {
    const els = board();
    const [a] = zoneAdoptions([...els, sticky("s", lowIn(zoneOf(els, "interview")))], FRAME);
    expect(a.blank).toBe(true);
  });

  it("takes in a sticky dropped on the canvas without joining it", () => {
    const els = board();
    const [a] = zoneAdoptions([...els, sticky("s", lowIn(zoneOf(els, "idea")), { frameId: null })], FRAME);
    expect(a.change.frameId).toBe(FRAME);
  });

  it("leaves alone what already belongs, bot notes, the prototype and before → after, shapes and things outside the columns", () => {
    const els = board();
    const test = zoneOf(els, "test");
    const joined = sticky("j", lowIn(zoneOf(els, "target")), { backgroundColor: "#d7b8ff", strokeColor: "#d7b8ff", customData: { card: "target", template: "x" } });
    const bot = sticky("b", lowIn(test), { customData: { card: "test", source: "tester" } });
    const proto = els.find((el) => el.customData?.elementalStarter === "prototype")!;
    const movedProto = { ...proto, x: zoneOf(els, "pitch").x + 40 };
    const big = sticky("big", lowIn(test), { width: 600, height: 600 });
    const locked = sticky("l", lowIn(test), { locked: true });
    const outside = sticky("o", { x: 0, y: 0 }, { frameId: null });
    const otherCanvas = sticky("x", lowIn(test), { frameId: "someone-else" });
    const rest = els.filter((el) => el.id !== proto.id);
    expect(zoneAdoptions([...rest, joined, bot, movedProto, big, locked, outside, otherCanvas], FRAME)).toEqual([]);
  });

  it("does nothing on a SHIFT canvas, whose zones carry no note", () => {
    const els: AdoptElement[] = [
      { id: "f", type: "frame", x: 0, y: 0, width: 1000, height: 1000, customData: { project: "p" } },
      { id: "z", type: "rectangle", x: 0, y: 0, width: 800, height: 800, frameId: "f", backgroundColor: "#eee", locked: true, customData: { zone: "test" } },
      sticky("s", { x: 100, y: 100 }, { frameId: "f" }),
    ];
    expect(zoneAdoptions(els, "f")).toEqual([]);
  });
});
