import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  buildReviewInboxItems,
  normalizeScoreAwarded,
  reviewStatusToSubmissionStatus,
  type HackathonReviewStatus,
  type HackathonSubmissionScope,
} from "@/lib/hackathon/admin-submissions";
import { enqueueEmbedJob } from "@/lib/embeddings/jobs";
import { recalculateAndUpsertTeamScore } from "@/lib/hackathon/team-score";

const reviewSchema = z.object({
  review_status: z.enum(["pending_review", "passed", "revision_required"]),
  score_awarded: z.union([z.number(), z.string(), z.null()]).optional(),
  feedback: z.string().max(5000).optional(),
});

function getHackathonServiceClient() {
  return createServiceClient(
    process.env.HACKATHON_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.HACKATHON_SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return null;

  const { data: roles } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id)
    .eq("role", "admin");

  return roles?.length ? user : null;
}

function pickOne<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

async function getRecipientParticipantIds(params: {
  serviceClient: any;
  scope: HackathonSubmissionScope;
  submission: any;
}) {
  if (params.scope === "individual") {
    return [params.submission.participant_id].filter(Boolean);
  }

  const { data, error } = await params.serviceClient
    .from("hackathon_team_members")
    .select("participant_id")
    .eq("team_id", params.submission.team_id);

  if (error) throw error;
  return ((data ?? []) as Array<{ participant_id: string }>).map((member) => member.participant_id).filter(Boolean);
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ scope: string; id: string }> }
) {
  const admin = await requireAdmin();
  if (!admin) return NextResponse.json({ error: "Not authorized" }, { status: 403 });

  const { scope: rawScope, id } = await params;
  if (rawScope !== "individual" && rawScope !== "team") {
    return NextResponse.json({ error: "Invalid submission scope" }, { status: 400 });
  }

  const parsed = reviewSchema.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid review payload" }, { status: 400 });
  }

  const scope = rawScope as HackathonSubmissionScope;
  const serviceClient = getHackathonServiceClient();
  const table =
    scope === "individual"
      ? "hackathon_phase_activity_submissions"
      : "hackathon_phase_activity_team_submissions";

  // Narrow the submission SELECT — we don't need `revisions` jsonb, file_urls,
  // full text etc. to save a grade. This alone trims a lot of payload on
  // programs with long answers or many revisions.
  const baseColumns =
    scope === "individual"
      ? "id, participant_id, status"
      : "id, team_id, status";

  const { data: submission, error: submissionError } = await serviceClient
    .from(table)
    .select(`
      ${baseColumns},
      hackathon_phase_activities(id, title),
      hackathon_phase_activity_assessments(id, points_possible)
    `)
    .eq("id", id)
    .single();

  if (submissionError || !submission) {
    return NextResponse.json({ error: "Submission not found" }, { status: 404 });
  }

  const activity = pickOne((submission as any).hackathon_phase_activities);
  const assessment = pickOne((submission as any).hackathon_phase_activity_assessments);
  const pointsPossible =
    typeof assessment?.points_possible === "number" ? assessment.points_possible : null;
  const scoreAwarded = normalizeScoreAwarded(parsed.data.score_awarded ?? null, pointsPossible);
  const feedback = parsed.data.feedback?.trim() ?? "";
  const reviewStatus = parsed.data.review_status as HackathonReviewStatus;
  const now = new Date().toISOString();

  const reviewKey =
    scope === "individual"
      ? { column: "individual_submission_id", value: id }
      : { column: "team_submission_id", value: id };

  const reviewTarget: { individual_submission_id: string | null; team_submission_id: string | null } =
    scope === "individual"
      ? { individual_submission_id: id, team_submission_id: null }
      : { individual_submission_id: null, team_submission_id: id };

  // Run the two independent reads in parallel — they both need `submission`
  // but don't depend on each other. Saves one round-trip in the happy path.
  const [recipientParticipantIds, existingReviewResult] = await Promise.all([
    getRecipientParticipantIds({ serviceClient, scope, submission }),
    serviceClient
      .from("hackathon_submission_reviews")
      .select("id, ai_draft, override_log")
      .eq(reviewKey.column, reviewKey.value)
      .maybeSingle(),
  ]);

  const existingReview = existingReviewResult.data;
  const existingReviewError = existingReviewResult.error;

  if (existingReviewError) {
    console.error("[admin/hackathon/submissions/review] review lookup error", existingReviewError);
    return NextResponse.json({ error: "Failed to check existing review" }, { status: 500 });
  }

  if (recipientParticipantIds.length === 0) {
    return NextResponse.json({ error: "No participants found for submission" }, { status: 400 });
  }

  // Build override log entry if admin changed the AI draft outcome
  const draft = (existingReview as any)?.ai_draft as {
    status?: string;
    score_awarded?: number | null;
    feedback?: string;
    reasoning?: string | null;
  } | null;
  const existingLog = ((existingReview as any)?.override_log as unknown[]) ?? [];
  let overrideLog = Array.isArray(existingLog) ? existingLog : [];

  const draftChanged =
    draft != null &&
    (draft.status !== reviewStatus ||
      draft.score_awarded !== scoreAwarded ||
      draft.feedback !== feedback);

  if (draftChanged) {
    const entry = {
      ai_draft: {
        status: draft.status ?? null,
        score_awarded: draft.score_awarded ?? null,
        feedback: draft.feedback ?? null,
        reasoning: draft.reasoning ?? null,
      },
      final_review: {
        status: reviewStatus,
        score_awarded: scoreAwarded,
        feedback: feedback,
      },
      captured_at: now,
      activity_id: activity?.id ?? null,
    };
    overrideLog = [...overrideLog, entry];
  }

  const reviewPayload = {
    submission_scope: scope,
    ...reviewTarget,
    review_status: reviewStatus,
    score_awarded: scoreAwarded,
    points_possible: pointsPossible,
    feedback,
    reviewed_by_user_id: admin.id,
    reviewed_at: now,
    // Any manual review clears the pending AI draft — it's been acted upon.
    ai_draft: null,
    ai_draft_generated_at: null,
    ai_draft_model: null,
    ai_draft_source: null,
  };

  const reviewResult = existingReview
    ? await serviceClient
        .from("hackathon_submission_reviews")
        .update(reviewPayload)
        .eq("id", existingReview.id)
        .select("*")
        .single()
    : await serviceClient
        .from("hackathon_submission_reviews")
        .insert(reviewPayload)
        .select("*")
        .single();

  if (reviewResult.error) {
    console.error("[admin/hackathon/submissions/review] review save error", reviewResult.error);
    return NextResponse.json({ error: "Failed to save review" }, { status: 500 });
  }

  // Capture override log in a separate, best-effort update so that a
  // capture failure (missing column, constraint violation, etc.) does NOT
  // block the review from being saved.
  if (draftChanged && overrideLog.length > 0) {
    try {
      const { error: overrideError } = await serviceClient
        .from("hackathon_submission_reviews")
        .update({ override_log: overrideLog })
        .eq("id", reviewResult.data.id);

      if (overrideError) {
        console.error(
          "[override capture FAILED] could not write override_log for review",
          reviewResult.data.id,
          overrideError
        );
      }
    } catch (err) {
      console.error(
        "[override capture FAILED] exception writing override_log for review",
        reviewResult.data.id,
        err
      );
    }
  }

  const inboxItems = buildReviewInboxItems({
    submissionScope: scope,
    recipientParticipantIds,
    activityTitle: activity?.title ?? "Hackathon submission",
    reviewStatus,
    scoreAwarded,
    pointsPossible,
    feedback,
    submissionId: id,
  });

  // Run the two remaining writes in parallel. They're independent — updating
  // the submission row's status and inserting inbox notifications don't care
  // about each other. The review row has already been written above, which
  // is the only thing the admin UI needs for correctness.
  const [submissionUpdateResult, inboxResult] = await Promise.all([
    serviceClient
      .from(table)
      .update({
        status: reviewStatusToSubmissionStatus(reviewStatus),
        updated_at: now,
      })
      .eq("id", id),
    serviceClient
      .from("hackathon_participant_inbox_items")
      .insert(inboxItems),
  ]);

  if (submissionUpdateResult.error) {
    console.error("[admin/hackathon/submissions/review] submission status error", submissionUpdateResult.error);
    return NextResponse.json({ error: "Review saved, but submission status update failed" }, { status: 500 });
  }
  if (inboxResult.error) {
    console.error("[admin/hackathon/submissions/review] inbox insert error", inboxResult.error);
    return NextResponse.json({ error: "Review saved, but inbox notification failed" }, { status: 500 });
  }

  // Skip the push-token COUNT query — it only powered a cosmetic
  // "(N push target(s))" hint in the toast and added ~200–500ms for nothing
  // (this endpoint never actually sends a push).

  // Resolve teamId for score update and embed job
  let resolvedTeamId: string | null = scope === "team" ? (submission as any).team_id : null;
  if (!resolvedTeamId && scope === "individual") {
    const { data: mem } = await serviceClient
      .from("hackathon_team_members")
      .select("team_id")
      .eq("participant_id", (submission as any).participant_id)
      .maybeSingle();
    resolvedTeamId = mem?.team_id ?? null;
  }

  // Update team score in hackathon_team_scores (non-blocking, best-effort)
  if (resolvedTeamId) {
    recalculateAndUpsertTeamScore(serviceClient, resolvedTeamId).catch((err) => {
      console.error("[admin/hackathon/submissions/review] score upsert error", err);
    });
  }

  // Re-embed team direction vector (non-blocking)
  if (resolvedTeamId) {
    await enqueueEmbedJob(resolvedTeamId, "review");
  }

  return NextResponse.json({
    review: reviewResult.data,
    inbox_count: inboxItems.length,
  });
}
