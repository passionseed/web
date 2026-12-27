import { parseRubric, parseRubricValue, rubricFromRow, rubricToScore, rubricTotal, scoreOutOf90 } from "@/lib/hackathon/elemental/onsite-rubric";

describe("onsite rubric", () => {
  it("accepts 1.0 to 5.0 with one decimal only", () => {
    expect(parseRubricValue("3.8")).toBe(3.8);
    expect(parseRubricValue("5")).toBe(5);
    expect(parseRubricValue(1)).toBe(1);
    for (const bad of ["0.9", "5.1", "3.85", "", "x", null, "-1"]) expect(parseRubricValue(bad)).toBeNull();
  });

  it("weights the criteria 35, 30, 25 out of 90", () => {
    const r = { works: 3.8, evidence: 4.6, problem: 3.2 };
    expect(rubricTotal(r)).toBe(70.2);
    expect(rubricToScore(r)).toBe(78);
    expect(rubricTotal({ works: 5, evidence: 5, problem: 5 })).toBe(90);
    expect(rubricToScore({ works: 1, evidence: 1, problem: 1 })).toBe(20);
  });

  it("needs all three values", () => {
    expect(parseRubric((f) => (f === "problem" ? null : "3"))).toBeNull();
    expect(parseRubric(() => "2.5")).toEqual({ works: 2.5, evidence: 2.5, problem: 2.5 });
  });

  it("reads stored rows, and none for quick-scale rows", () => {
    expect(rubricFromRow({ works: 4, evidence: 3.5, problem: 2 })).toEqual({ works: 4, evidence: 3.5, problem: 2 });
    expect(rubricFromRow({ works: null, evidence: null, problem: null })).toBeNull();
  });

  it("shows a 0-100 score out of 90", () => {
    expect(scoreOutOf90(78)).toBe(70.2);
  });
});
