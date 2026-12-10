import { anchorWeights, compareRows, deskKey, draftTotal, firstOpen, nextOpen, sameEntry } from "../judge-desk";

describe("judge desk helpers", () => {
  it("hides the total until all four criteria have a score", () => {
    expect(draftTotal({ works: 5, evidence: 5, problem: 5 })).toBeNull();
    expect(draftTotal({ works: 5, evidence: 5, problem: 5, pitch: 5 })).toBe(100);
    expect(draftTotal({ works: 3, evidence: 3, problem: 3, pitch: 3 })).toBe(60);
  });

  it("moves to the next criterion without a score, wrapping round", () => {
    expect(firstOpen({})).toBe("works");
    expect(nextOpen({ works: 4 }, "works")).toBe("evidence");
    expect(nextOpen({ works: 4, evidence: 2, problem: 1 }, "problem")).toBe("pitch");
    expect(nextOpen({ evidence: 2, problem: 1, pitch: 3 }, "pitch")).toBe("works");
    expect(nextOpen({ works: 1, evidence: 2, problem: 1, pitch: 3 }, "evidence")).toBeNull();
  });

  it("lights both rubric neighbours for a 2 or a 4", () => {
    expect(anchorWeights(3)).toEqual({ 1: "none", 3: "full", 5: "none" });
    expect(anchorWeights(2)).toEqual({ 1: "half", 3: "half", 5: "none" });
    expect(anchorWeights(4)).toEqual({ 1: "none", 3: "half", 5: "half" });
    expect(anchorWeights(undefined)).toEqual({ 1: "none", 3: "none", 5: "none" });
  });

  it("treats an empty and a blank note as the same row", () => {
    const scores = { works: 1, evidence: 2, problem: 3, pitch: 4 };
    expect(sameEntry({ scores, comment: "" }, { scores: { ...scores }, comment: "  " })).toBe(true);
    expect(sameEntry({ scores, comment: "" }, { scores: { ...scores, pitch: 5 }, comment: "" })).toBe(false);
  });

  it("ranks scored teams by total, equal totals in pitch order, unscored apart", () => {
    const entries: Record<string, { scores: Record<string, number>; comment: string }> = {
      a: { scores: { works: 3, evidence: 3, problem: 3, pitch: 3 }, comment: "" },
      b: { scores: { works: 5, evidence: 5, problem: 5, pitch: 5 }, comment: "" },
      c: { scores: { works: 3, evidence: 3, problem: 3, pitch: 3 }, comment: "" },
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

  it("answers to 1 to 5 and the arrow keys only", () => {
    expect(deskKey("Digit3", "3")).toEqual({ kind: "score", value: 3 });
    expect(deskKey("Numpad5", "5")).toEqual({ kind: "score", value: 5 });
    expect(deskKey("ArrowRight", "ArrowRight")).toEqual({ kind: "team", delta: 1 });
    expect(deskKey("ArrowUp", "ArrowUp")).toEqual({ kind: "criterion", delta: -1 });
    expect(deskKey("Digit6", "6")).toBeNull();
    expect(deskKey("KeyA", "a")).toBeNull();
  });

  it("reads the number row on a Thai keyboard by the physical key", () => {
    expect(deskKey("Digit1", "ๅ")).toEqual({ kind: "score", value: 1 });
    expect(deskKey("Digit4", "ภ")).toEqual({ kind: "score", value: 4 });
    expect(deskKey("", "2")).toEqual({ kind: "score", value: 2 });
  });
});
