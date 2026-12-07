"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { SCORE_FIELDS, checkScoreInput, parseJudgeKey, staffJudge } from "@/lib/hackathon/elemental/final-score";
import { FinalScoresLockedError, loadScoringTeams, saveScore, setScoresLock } from "@/lib/supabase/elemental-final-scores";

const PAGE = "/admin/hackathon/elemental/scores";

/** Lock or unlock judging. While locked the database refuses every score write, staff ones too. */
export async function setScoresLockAction(formData: FormData) {
  await requireAdmin();
  await setScoresLock(formData.get("lock") === "1");
  revalidatePath(PAGE);
  redirect(PAGE);
}

/** Staff type in a judge's scores for them; the row is marked entered by this staff account. */
export async function staffScoreAction(formData: FormData) {
  const user = await requireAdmin();
  const rawJudge = String(formData.get("judge") ?? "");
  const judge = rawJudge === "me" ? staffJudge(user.id) : parseJudgeKey(rawJudge);
  const check = checkScoreInput({
    teamId: formData.get("teamId"),
    scores: Object.fromEntries(SCORE_FIELDS.map((f) => [f, Number(formData.get(f))])),
    comment: formData.get("comment"),
  });
  let result = "saved";
  if (!judge) result = "bad-judge";
  else if (!check.ok) result = "bad-input";
  else {
    const teams = await loadScoringTeams("all");
    if (!teams.some((t) => t.id === check.value.teamId)) result = "bad-team";
    else {
      try {
        await saveScore({ ...check.value, judge, enteredBy: user.id });
      } catch (error) {
        result = error instanceof FinalScoresLockedError ? "locked" : "failed";
        if (result === "failed") console.error("[final scores] staff save failed", (error as { code?: string } | null)?.code ?? "unknown");
      }
    }
  }
  revalidatePath(PAGE);
  redirect(`${PAGE}?result=${result}`);
}
