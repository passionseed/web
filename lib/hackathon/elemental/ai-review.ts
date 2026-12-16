import { weightedTotal, type Scores } from "./final-score";

/**
 * Elemental AI reviews: a machine read of each hand-in, for staff only. Pure
 * helpers shared by the staff scores page and the tests. Storage is
 * lib/supabase/elemental-ai-reviews.ts. The review is never counted in the
 * judges' mean (final-score.ts) and judges never see it.
 */

export type AiReviewer = { src: string; scores: Scores };

export type AiReview = {
  teamId: string;
  /** Mean of the reviewers' scores, 1 to 5 each. */
  scores: Scores;
  reviewers: AiReviewer[];
  strongest: string | null;
  weakest: string | null;
  doubts: string | null;
  attention: string | null;
  reviewedAt: string;
};

/** Out of 100, the same formula as a judge total. Rounded to 1 decimal because the blended scores have quarter points. */
export function aiTotal(scores: Scores): number {
  return Math.round(weightedTotal(scores) * 10) / 10;
}

/** The stored jsonb, defensively: a bad entry is dropped, never thrown on. */
export function parseReviewers(raw: unknown): AiReviewer[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((r): AiReviewer[] => {
    if (!r || typeof r !== "object") return [];
    const o = r as Record<string, unknown>;
    const nums = [o.works, o.evidence, o.problem, o.pitch];
    if (typeof o.src !== "string" || !nums.every((n) => typeof n === "number" && n >= 1 && n <= 5)) return [];
    return [{ src: o.src.slice(0, 40), scores: { works: o.works as number, evidence: o.evidence as number, problem: o.problem as number, pitch: o.pitch as number } }];
  });
}

/** Highest total first; ties keep the given order. */
export function sortByAiTotal<T extends { review: AiReview }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => aiTotal(b.review.scores) - aiTotal(a.review.scores));
}

/** Gap in points between the highest and lowest reviewer total; null with fewer than two reviewers. */
export function reviewerGap(reviewers: readonly AiReviewer[]): number | null {
  if (reviewers.length < 2) return null;
  const totals = reviewers.map((r) => aiTotal(r.scores));
  return Math.round((Math.max(...totals) - Math.min(...totals)) * 10) / 10;
}
