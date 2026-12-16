import { aiTotal, parseReviewers, reviewerGap, sortByAiTotal, type AiReview } from "../ai-review";

const s = (works: number, evidence: number, problem: number, pitch: number) => ({ works, evidence, problem, pitch });
const review = (teamId: string, scores = s(3, 3, 3, 3)): AiReview => ({ teamId, scores, reviewers: [], strongest: null, weakest: null, doubts: null, attention: null, reviewedAt: "2026-12-11T00:00:00Z" });

describe("ai review", () => {
  it("totals with the judge formula, out of 100", () => {
    expect(aiTotal(s(5, 5, 5, 5))).toBe(100);
    expect(aiTotal(s(3, 3, 3, 3))).toBe(60);
    expect(aiTotal(s(3, 2.5, 2.5, 3))).toBe(54.5);
  });

  it("sorts highest total first and keeps ties in order", () => {
    const rows = [{ review: review("a", s(2, 2, 2, 2)) }, { review: review("b", s(4, 4, 4, 4)) }, { review: review("c", s(2, 2, 2, 2)) }];
    expect(sortByAiTotal(rows).map((r) => r.review.teamId)).toEqual(["b", "a", "c"]);
  });

  it("drops a malformed reviewer entry instead of throwing", () => {
    const parsed = parseReviewers([{ src: "Gemini", works: 3, evidence: 3, problem: 3, pitch: 3 }, { src: "x", works: 9, evidence: 3, problem: 3, pitch: 3 }, null, "no", { works: 3 }]);
    expect(parsed).toHaveLength(1);
    expect(parsed[0].src).toBe("Gemini");
    expect(parseReviewers("nope")).toEqual([]);
  });

  it("gives the gap between reviewers, null for fewer than two", () => {
    expect(reviewerGap([{ src: "a", scores: s(3, 3, 3, 3) }])).toBeNull();
    expect(reviewerGap([{ src: "a", scores: s(4, 4, 4, 4) }, { src: "b", scores: s(3, 3, 3, 3) }])).toBe(20);
  });
});
