"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { SCORE_FIELDS, checkScoreInput, parseJudgeKey, staffJudge } from "@/lib/hackathon/elemental/final-score";
import { FinalScoresLockedError, loadScoringTeams, saveScore, setScoresLock, setTeamFinalist } from "@/lib/supabase/elemental-final-scores";

const PAGE = "/admin/hackathon/elemental/scores";

const TEAM_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * Marks or unmarks one team as a finalist (Big, 2026-12-09). Judges see and
 * score only finalists. Saved at once from the checkbox; scores a judge already
 * gave a team stay when it is unmarked (staff still see them).
 */
export async function setFinalistAction(teamId: string, finalist: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  if (typeof teamId !== "string" || !TEAM_ID.test(teamId) || typeof finalist !== "boolean") return { ok: false, error: "Bad request." };
  try {
    if (!(await setTeamFinalist(teamId, finalist))) return { ok: false, error: "Team not found (archived?). Reload the page." };
  } catch (error) {
    console.error("[final scores] finalist save failed", (error as { code?: string } | null)?.code ?? "unknown");
    return { ok: false, error: "Not saved: the database refused. Is the finalists migration applied?" };
  }
  revalidatePath(PAGE);
  return { ok: true };
}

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
