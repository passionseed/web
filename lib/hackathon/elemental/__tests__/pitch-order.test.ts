import { cleanIds, elementsBySlot, moveId, parsePitchOrder, sortByPitch } from "../pitch-order";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("parsePitchOrder", () => {
  it("keeps team ids per known element and drops the rest", () => {
    expect(parsePitchOrder({ byElement: { fire: [id(2), id(1), id(2), "nope"], lava: [id(3)], water: [] } })).toEqual({ fire: [id(2), id(1)] });
  });

  it("reads a missing or broken file as no order", () => {
    expect(parsePitchOrder(null)).toEqual({});
    expect(parsePitchOrder({ byElement: "x" })).toEqual({});
    expect(cleanIds("x")).toEqual([]);
  });
});

describe("sortByPitch", () => {
  const teams = [
    { id: id(1), element: "fire" as const, finalistAt: "2026-12-09T10:00:00Z" },
    { id: id(2), element: "water" as const, finalistAt: "2026-12-09T09:00:00Z" },
    { id: id(3), element: "fire" as const, finalistAt: "2026-12-09T08:00:00Z" },
    { id: id(4), element: "fire" as const, finalistAt: "2026-12-09T07:00:00Z" },
  ];

  it("follows the staff order within an element, then places unlisted teams by tick time", () => {
    const sorted = sortByPitch(teams, { fire: [id(1)] }, ["fire", "water"]);
    expect(sorted.map((t) => t.id)).toEqual([id(1), id(4), id(3), id(2)]);
  });

  it("groups by the given element order", () => {
    const sorted = sortByPitch(teams, {}, ["water", "fire"]);
    expect(sorted.map((t) => t.id)).toEqual([id(2), id(4), id(3), id(1)]);
  });

  it("ignores ids of teams that are no longer finalists", () => {
    expect(sortByPitch(teams, { fire: [id(9), id(3)] }, ["fire", "water"]).map((t) => t.id)).toEqual([id(3), id(4), id(1), id(2)]);
  });
});

describe("elementsBySlot", () => {
  it("orders elements by their first judging hour, the rest after", () => {
    const order = elementsBySlot([
      { element: "fire", startsAt: "2026-12-11T13:00:00+07:00" },
      { element: "water", startsAt: "2026-12-11T10:00:00+07:00" },
      { element: "fire", startsAt: "2026-12-11T09:00:00+07:00" },
      { element: null, startsAt: "2026-12-11T08:00:00+07:00" },
    ]);
    expect(order.slice(0, 2)).toEqual(["fire", "water"]);
    expect(order).toHaveLength(5);
  });
});

describe("moveId", () => {
  it("swaps with the neighbour and stays put at the ends", () => {
    expect(moveId(["a", "b", "c"], "b", -1)).toEqual(["b", "a", "c"]);
    expect(moveId(["a", "b", "c"], "c", 1)).toEqual(["a", "b", "c"]);
    expect(moveId(["a", "b"], "x", 1)).toEqual(["a", "b"]);
  });
});
