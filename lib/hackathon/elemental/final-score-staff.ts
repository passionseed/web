import { safeLink, summarizeScores, type ScoreRow, type StaffTeamInput } from "./final-score";
import type { OwnerElement } from "./owner-link";
import { loadJudgeSlots } from "./owner-judge-store";
import { elementsBySlot, sortByPitch, type PitchOrder } from "./pitch-order";
import { loadPitchOrder } from "./pitch-order-store";
import { FINALISTS_MIGRATION, FINAL_SCORES_MIGRATION, finalistsReady, isMissingRelation, loadAllScores, loadScoresLock, loadScoringTeams } from "@/lib/supabase/elemental-final-scores";

/** One live team for the finalist picker and the staff score form. The hand-in title and clip are staff-only here. */
export type FinalistPick = { id: string; label: string; element: OwnerElement; finalist: boolean; finalistAt: string | null; title: string | null; clipUrl: string | null };

/** Everything the staff page and the CSV need. Server only; callers check requireAdmin first. */
export type StaffScores =
  | {
      status: "ok";
      lockedAt: string | null;
      teams: ReturnType<typeof summarizeScores>;
      judgeOrgs: string[];
      rows: ScoreRow[];
      /** Every live team, in sign-up order, for the finalist picker. */
      picks: FinalistPick[];
      /** Finalists in pitch order, elements in judging-slot order (pitch-order.ts). */
      pitchLine: FinalistPick[];
      /** Null when the pitch order could be read; else why not. */
      pitchOrderError: string | null;
      /** Null once the finalists column exists; else the migration that adds it. */
      finalistsMigration: string | null;
    }
  | { status: "not_migrated"; migration: string }
  | { status: "error"; message: string };

export async function loadStaffScores(expected: number | null = null): Promise<StaffScores> {
  try {
    let pitchOrderError: string | null = null;
    const [teams, rows, lockedAt, slots, ready, order] = await Promise.all([
      loadScoringTeams("all"),
      loadAllScores(),
      loadScoresLock(),
      loadJudgeSlots().catch(() => []),
      finalistsReady(),
      loadPitchOrder().catch((error: unknown): PitchOrder => {
        pitchOrderError = error instanceof Error ? error.message : "unknown";
        return {};
      }),
    ]);
    const scored = new Set(rows.map((r) => r.teamId));
    const titleOf = (t: (typeof teams)[number]) => (typeof t.handin?.projectName === "string" && t.handin.projectName.trim() ? t.handin.projectName.trim() : null);
    const input: StaffTeamInput[] = teams
      .filter((t) => t.finalist || t.handedIn || scored.has(t.id))
      .map((t) => ({ id: t.id, label: t.label, title: titleOf(t), element: t.element, handedIn: t.handedIn, finalist: t.finalist }));
    const picks: FinalistPick[] = teams.map((t) => ({
      id: t.id,
      label: t.label,
      element: t.element,
      finalist: t.finalist,
      finalistAt: t.finalistAt,
      title: titleOf(t),
      clipUrl: safeLink(t.handin?.videoUrl) ?? safeLink(t.botClipUrl),
    }));
    const judgeOrgs = [...new Set([...slots.map((s) => s.org), ...rows.filter((r) => r.judge.startsWith("org:")).map((r) => r.judge.slice(4))])].sort();
    const pitchLine = sortByPitch(
      picks.filter((p) => p.finalist),
      order,
      elementsBySlot(slots)
    );
    return {
      status: "ok",
      lockedAt,
      teams: summarizeScores(input, rows, expected),
      judgeOrgs,
      rows,
      picks,
      pitchLine,
      pitchOrderError,
      finalistsMigration: ready ? null : FINALISTS_MIGRATION,
    };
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
