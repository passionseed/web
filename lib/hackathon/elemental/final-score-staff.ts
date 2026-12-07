import { summarizeScores, type ScoreRow, type StaffTeamInput } from "./final-score";
import { loadJudgeSlots } from "./owner-judge-store";
import { FINAL_SCORES_MIGRATION, isMissingRelation, loadAllScores, loadScoresLock, loadScoringTeams } from "@/lib/supabase/elemental-final-scores";

/** Everything the staff page and the CSV need. Server only; callers check requireAdmin first. */
export type StaffScores =
  | { status: "ok"; lockedAt: string | null; teams: ReturnType<typeof summarizeScores>; judgeOrgs: string[]; rows: ScoreRow[] }
  | { status: "not_migrated"; migration: string }
  | { status: "error"; message: string };

export async function loadStaffScores(expected: number | null = null): Promise<StaffScores> {
  try {
    const [teams, rows, lockedAt, slots] = await Promise.all([loadScoringTeams("all"), loadAllScores(), loadScoresLock(), loadJudgeSlots().catch(() => [])]);
    const scored = new Set(rows.map((r) => r.teamId));
    const input: StaffTeamInput[] = teams
      .filter((t) => t.handedIn || scored.has(t.id))
      .map((t) => ({ id: t.id, label: t.label, title: typeof t.handin?.projectName === "string" ? t.handin.projectName : null, element: t.element, handedIn: t.handedIn }));
    const judgeOrgs = [...new Set([...slots.map((s) => s.org), ...rows.filter((r) => r.judge.startsWith("org:")).map((r) => r.judge.slice(4))])].sort();
    return { status: "ok", lockedAt, teams: summarizeScores(input, rows, expected), judgeOrgs, rows };
  } catch (error) {
    if (isMissingRelation(error as { code?: string; message?: string })) return { status: "not_migrated", migration: FINAL_SCORES_MIGRATION };
    const code = (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.name : "unknown");
    return { status: "error", message: String(code) };
  }
}

export function parseExpected(raw: unknown): number | null {
  const n = typeof raw === "string" ? Number(raw) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= 20 ? n : null;
}
