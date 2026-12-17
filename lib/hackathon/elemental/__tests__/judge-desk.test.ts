import { anchorWeights, compareRows, deskKey, draftTotal, firstOpen, nextOpen, sameEntry } from "../judge-desk";

describe("judge desk helpers", () => {
  it("hides the total until all four criteria have a score", () => {
    expect(draftTotal({ works: 10, evidence: 10, problem: 10 })).toBeNull();
    expect(draftTotal({ works: 10, evidence: 10, problem: 10, pitch: 10 })).toBe(100);
    expect(draftTotal({ works: 6, evidence: 6, problem: 6, pitch: 6 })).toBe(60);
  });

  it("moves to the next criterion without a score, wrapping round", () => {
    expect(firstOpen({})).toBe("works");
    expect(nextOpen({ works: 4 }, "works")).toBe("evidence");
    expect(nextOpen({ works: 4, evidence: 2, problem: 1 }, "problem")).toBe("pitch");
    expect(nextOpen({ evidence: 2, problem: 1, pitch: 3 }, "pitch")).toBe("works");
    expect(nextOpen({ works: 1, evidence: 2, problem: 1, pitch: 3 }, "evidence")).toBeNull();
  });

  it("lights both rubric neighbours for a score between two of 1, 5 and 10", () => {
    expect(anchorWeights(5)).toEqual({ 1: "none", 5: "full", 10: "none" });
    expect(anchorWeights(10)).toEqual({ 1: "none", 5: "none", 10: "full" });
    expect(anchorWeights(3)).toEqual({ 1: "half", 5: "half", 10: "none" });
    expect(anchorWeights(8)).toEqual({ 1: "none", 5: "half", 10: "half" });
    expect(anchorWeights(undefined)).toEqual({ 1: "none", 5: "none", 10: "none" });
  });

  it("treats an empty and a blank note as the same row", () => {
    const scores = { works: 1, evidence: 2, problem: 3, pitch: 4 };
    expect(sameEntry({ scores, comment: "" }, { scores: { ...scores }, comment: "  " })).toBe(true);
    expect(sameEntry({ scores, comment: "" }, { scores: { ...scores, pitch: 5 }, comment: "" })).toBe(false);
  });

  it("ranks scored teams by total, equal totals in pitch order, unscored apart", () => {
    const entries: Record<string, { scores: Record<string, number>; comment: string }> = {
      a: { scores: { works: 6, evidence: 6, problem: 6, pitch: 6 }, comment: "" },
      b: { scores: { works: 10, evidence: 10, problem: 10, pitch: 10 }, comment: "" },
      c: { scores: { works: 6, evidence: 6, problem: 6, pitch: 6 }, comment: "" },
      d: { scores: { works: 5 }, comment: "" },
    };
    const { scored, open } = compareRows(
      ["a", "b", "c", "d"].map((id) => ({ id })),
      (id) => entries[id]
    );
    expect(scored.map((t) => [t.id, t.total])).toEqual([
      ["b", 100],
      ["a", 60],
      ["c", 60],
    ]);
    expect(open.map((t) => t.id)).toEqual(["d"]);
  });

  it("answers to 1 to 9, 0 for 10, and the arrow keys only", () => {
    expect(deskKey("Digit3", "3")).toEqual({ kind: "score", value: 3 });
    expect(deskKey("Numpad5", "5")).toEqual({ kind: "score", value: 5 });
    expect(deskKey("ArrowRight", "ArrowRight")).toEqual({ kind: "team", delta: 1 });
    expect(deskKey("ArrowUp", "ArrowUp")).toEqual({ kind: "criterion", delta: -1 });
    expect(deskKey("Digit9", "9")).toEqual({ kind: "score", value: 9 });
    expect(deskKey("Digit0", "0")).toEqual({ kind: "score", value: 10 });
    expect(deskKey("KeyA", "a")).toBeNull();
  });

  it("reads the number row on a Thai keyboard by the physical key", () => {
    expect(deskKey("Digit1", "ๅ")).toEqual({ kind: "score", value: 1 });
    expect(deskKey("Digit4", "ภ")).toEqual({ kind: "score", value: 4 });
    expect(deskKey("", "2")).toEqual({ kind: "score", value: 2 });
  });
});
