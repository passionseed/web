import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { parseReviewers, type AiReview } from "@/lib/hackathon/elemental/ai-review";
import { createAdminClient } from "@/utils/supabase/admin";

import { isMissingRelation } from "./elemental-final-scores";

/**
 * AI review storage, service role only. The staff scores page calls this after
 * requireAdmin. Nothing here is reachable from a judge route.
 */

export const AI_REVIEWS_MIGRATION = "20261211120000_elemental_ai_reviews.sql";
const COLUMNS = "team_id, works, evidence, problem, pitch, reviews, strongest, weakest, doubts, attention, reviewed_at";

type Row = {
  team_id: string;
  works: number | string;
  evidence: number | string;
  problem: number | string;
  pitch: number | string;
  reviews: unknown;
  strongest: string | null;
  weakest: string | null;
  doubts: string | null;
  attention: string | null;
  reviewed_at: string;
};

export type AiReviews = { status: "ok"; byTeam: Map<string, AiReview> } | { status: "not_migrated"; migration: string } | { status: "error"; message: string };

export async function loadAiReviews(db: ReturnType<typeof createAdminClient> = createAdminClient()): Promise<AiReviews> {
  const { data, error } = await db.from("elemental_ai_reviews").select(COLUMNS).eq("edition", ELEMENTAL.slug).range(0, 999);
  if (error) {
    if (isMissingRelation(error)) return { status: "not_migrated", migration: AI_REVIEWS_MIGRATION };
    return { status: "error", message: error.code ?? "unknown" };
  }
  const byTeam = new Map<string, AiReview>();
  for (const r of (data ?? []) as unknown as Row[]) {
    byTeam.set(r.team_id, {
      teamId: r.team_id,
      scores: { works: Number(r.works), evidence: Number(r.evidence), problem: Number(r.problem), pitch: Number(r.pitch) },
      reviewers: parseReviewers(r.reviews),
      strongest: r.strongest,
      weakest: r.weakest,
      doubts: r.doubts,
      attention: r.attention,
      reviewedAt: r.reviewed_at,
    });
  }
  return { status: "ok", byTeam };
}
