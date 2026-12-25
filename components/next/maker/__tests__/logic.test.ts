import { createWorld } from "@/lib/next/world/seed";
import { addPoint, addStroke, makerStep, MAX_STROKES, MAX_VALUES, minutesFrom, strokePath, tally, theirTurn, toFrame, nameOf, startingPair, stillToDraw } from "../logic";

describe("the counter", () => {
  it("never goes below nothing or past what a visit can hold", () => {
    expect(tally(0, -1)).toBe(0);
    expect(tally(3, 1)).toBe(4);
    expect(tally(500, 1)).toBe(500);
  });

  it("logs at least one minute and at most four hours", () => {
    expect(minutesFrom(0)).toBe(1);
    expect(minutesFrom(20)).toBe(20);
    expect(minutesFrom(9999)).toBe(240);
  });
});

describe("drawing", () => {
  it("keeps points inside the frame whatever the finger does", () => {
    const box = { left: 10, top: 10, width: 600, height: 440 };
    expect(toFrame(310, 230, box)).toEqual([150, 110]);
    expect(toFrame(-50, 9999, box)).toEqual([0, 220]);
  });

  it("caps a line and the number of lines", () => {
    let points: number[] = [];
    for (let step = 0; step < 1000; step += 1) points = addPoint(points, step * 3, 0);
    expect(points).toHaveLength(MAX_VALUES);
    const full = Array.from({ length: MAX_STROKES }, () => ({ width: 4, points: [1, 1] }));
    expect(addStroke(full, { width: 4, points: [2, 2] })).toBe(full);
    expect(addStroke([], { width: 4, points: [] })).toEqual([]);
  });

  it("skips a finger that barely moved, and draws a tap as a dot", () => {
    expect(addPoint([10, 10], 11, 10)).toEqual([10, 10]);
    expect(strokePath([5, 6])).toBe("M5 6l0.01 0");
    expect(strokePath([0, 0, 10, 0, 20, 10])).toBe("M0 0Q10 0 15 5L20 10");
  });
});

describe("which step", () => {
  it("is the maker's only when the maker has a job", () => {
    expect(["talk", "visit", "sketch", "build", "fixing"].map((stage) => makerStep(stage as never))).toEqual(["talk", "visit", "sketch", "build", "fixing"]);
    expect(["choosing", "agree", "trying", "kept", "stopped"].map((stage) => makerStep(stage as never))).toEqual(Array(5).fill(undefined));
  });

  it("names who has it otherwise", () => {
    const world = createWorld();
    const clinic = world.projects[3];
    expect(theirTurn(world, clinic, "choosing")).toContain("สองแบบ");
  });
});

it("never makes a name or a partner the thing that blocks", () => {
  expect(nameOf("  ", 1)).toBe("แบบที่ 2");
  expect(stillToDraw([{ strokes: [] }, { strokes: [{ width: 4, points: [1, 1] }] }])).toBe("ยังไม่ได้วาดแบบที่ 1");
  expect(startingPair(["mind", "te", "ploy"], "te")).toEqual(["te", "mind"]);
});
