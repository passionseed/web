"use server";

import { createAdminClient } from "@/utils/supabase/admin";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import {
  BETA_EVIDENCE_MAX_BYTES,
  postBetaEvidence,
} from "@/lib/beta/discord-webhook";
import { BETA_FORM_TOKEN } from "@/lib/beta/form";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Evidence must follow its registration within this window. */
const EVIDENCE_WINDOW_MS = 30 * 60 * 1000;

/** Evidence posts allowed per registration (a retry, not a stream). */
const EVIDENCE_POSTS_PER_SUBMISSION = 2;

type EvidenceResult = { ok: true } | { ok: false; error: string };

/**
 * Forward a beta registrant's invite screenshot to the team's Discord channel.
 *
 * This is a public endpoint (no sign-in on the beta form), so it only accepts
 * an image for a beta registration made in the last 30 minutes, a couple of
 * times per registration, and takes the name and email from that saved
 * registration rather than from the caller.
 */
export async function sendBetaEvidenceToDiscord(
  file: File,
  submissionId: string,
): Promise<EvidenceResult> {
  if (typeof submissionId !== "string" || !UUID_RE.test(submissionId)) {
    return { ok: false, error: "invalid_submission" };
  }
  if (
    !(file instanceof Blob) ||
    !file.type.startsWith("image/") ||
    file.size === 0 ||
    file.size > BETA_EVIDENCE_MAX_BYTES
  ) {
    return { ok: false, error: "invalid_file" };
  }

  try {
    const supabaseAdmin = createAdminClient();

    const { data: submission } = await supabaseAdmin
      .from("ps_submissions")
      .select("id, form_id, created_at")
      .eq("id", submissionId)
      .maybeSingle();
    if (!submission) return { ok: false, error: "invalid_submission" };

    const createdAt = new Date(submission.created_at).getTime();
    if (!Number.isFinite(createdAt) || Date.now() - createdAt > EVIDENCE_WINDOW_MS) {
      return { ok: false, error: "expired" };
    }

    const { data: form } = await supabaseAdmin
      .from("ps_feedback_forms")
      .select("id")
      .eq("id", submission.form_id)
      .eq("token", BETA_FORM_TOKEN)
      .maybeSingle();
    if (!form) return { ok: false, error: "invalid_submission" };

    const limit = await checkRateLimit(
      `beta-evidence:${submissionId}`,
      EVIDENCE_POSTS_PER_SUBMISSION,
    );
    if (!limit.allowed) return { ok: false, error: "rate_limited" };

    const [{ data: fields }, { data: answers }] = await Promise.all([
      supabaseAdmin
        .from("ps_form_fields")
        .select("id, label")
        .eq("form_id", submission.form_id),
      supabaseAdmin
        .from("ps_submission_answers")
        .select("field_id, answer_text")
        .eq("submission_id", submissionId),
    ]);

    const labelById = new Map(
      (fields ?? []).map((field: { id: string; label: string }) => [field.id, field.label]),
    );
    const answerFor = (label: string) =>
      (answers ?? []).find(
        (answer: { field_id: string; answer_text: string | null }) =>
          labelById.get(answer.field_id) === label,
      )?.answer_text ?? "";

    await postBetaEvidence(file, {
      fullName: answerFor("Full name"),
      email: answerFor("Email address"),
    });
    return { ok: true };
  } catch (error) {
    console.error("Error forwarding beta evidence:", error);
    return { ok: false, error: "server_error" };
  }
}
