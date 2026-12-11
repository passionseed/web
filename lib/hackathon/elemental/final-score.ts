import { CRITERIA, type Criterion } from "./guidebook";
import type { OwnerElement } from "./owner-link";

/**
 * Elemental final scores (HAC-107): the one formula, the judge payload and the
 * staff summary. Pure: shared by the judge page, the save route, the staff
 * page and the tests. Storage is lib/supabase/elemental-final-scores.ts; the
 * doc is docs/hackathon/elemental-final-scores.md.
 *
 * Formula (Big may change it; raw scores are kept so no migration is needed):
 *   judge total = sum over the four criteria of (score / 10) × points   (out of 100)
 *   team result = mean of its judges' totals
 * Equal means are ties. There is no tie-break rule.
 */

/** Database columns, in the same order as CRITERIA (35, 30, 25, 10 points). */
export const SCORE_FIELDS = ["works", "evidence", "problem", "pitch"] as const;
export type ScoreField = (typeof SCORE_FIELDS)[number];
export type Scores = Record<ScoreField, number>;

export const SCORE_MIN = 1;
/** Scores are 1 to 10 (Angpao, 2026-12-11; they were 1 to 5 until then). */
export const SCORE_MAX = 10;
export const COMMENT_MAX = 2000;

/** Each column with the guidebook criterion students were told about. */
export function scoreCriteria(): { field: ScoreField; criterion: Criterion }[] {
  if (CRITERIA.length !== SCORE_FIELDS.length) throw new Error("CRITERIA and SCORE_FIELDS differ in length");
  return SCORE_FIELDS.map((field, i) => ({ field, criterion: CRITERIA[i] }));
}

const isScore = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= SCORE_MIN && v <= SCORE_MAX;

/** Out of 100. Rounded to 2 decimals (with the guidebook points it is always a whole number). */
export function weightedTotal(scores: Scores): number {
  const total = scoreCriteria().reduce((sum, { field, criterion }) => sum + (scores[field] / SCORE_MAX) * criterion.points, 0);
  return Math.round(total * 100) / 100;
}

export type TeamResult = { count: number; mean: number | null; spread: number | null; min: number | null; max: number | null };

/** Mean of the judges' totals; spread is highest minus lowest. */
export function teamResult(totals: readonly number[]): TeamResult {
  if (totals.length === 0) return { count: 0, mean: null, spread: null, min: null, max: null };
  const min = Math.min(...totals);
  const max = Math.max(...totals);
  const mean = Math.round((totals.reduce((a, b) => a + b, 0) / totals.length) * 100) / 100;
  return { count: totals.length, mean, spread: Math.round((max - min) * 100) / 100, min, max };
}

/** Sorted by mean, highest first, unscored last. Equal means share a rank (1, 1, 3) and are marked as ties. */
export function rankByMean<T extends { result: TeamResult; label: string }>(rows: readonly T[]): (T & { rank: number | null; tied: boolean })[] {
  const sorted = [...rows].sort((a, b) => (b.result.mean ?? -1) - (a.result.mean ?? -1) || a.label.localeCompare(b.label, "th"));
  return sorted.map((row) => {
    const mean = row.result.mean;
    if (mean === null) return { ...row, rank: null, tied: false };
    const first = sorted.findIndex((r) => r.result.mean === mean);
    const tied = sorted.filter((r) => r.result.mean === mean).length > 1;
    return { ...row, rank: first + 1, tied };
  });
}

// ---------------------------------------------------------------------------
// Who scored

const ORG = /^[a-z0-9][a-z0-9-]{1,47}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export type JudgeKey = `org:${string}` | `staff:${string}`;

export function orgJudge(org: string): JudgeKey {
  if (!ORG.test(org)) throw new Error("Invalid org slug");
  return `org:${org}`;
}

export function staffJudge(userId: string): JudgeKey {
  if (!UUID.test(userId)) throw new Error("Invalid staff id");
  return `staff:${userId}`;
}

export function parseJudgeKey(value: unknown): JudgeKey | null {
  if (typeof value !== "string") return null;
  if (value.startsWith("org:") && ORG.test(value.slice(4))) return value as JudgeKey;
  if (value.startsWith("staff:") && UUID.test(value.slice(6))) return value as JudgeKey;
  return null;
}

/** What staff see for a judge: the org slug, or "staff" for a staff account. */
export function judgeLabel(judge: string): string {
  return judge.startsWith("org:") ? judge.slice(4) : "staff";
}

// ---------------------------------------------------------------------------
// Input from the judge page and the staff form

export type ScoreInput = { teamId: string; scores: Scores; comment: string | null };
export type ScoreInputCheck = { ok: true; value: ScoreInput } | { ok: false; error: string };

/** Checks { teamId, scores: { works, evidence, problem, pitch }, comment }. Errors are Thai, shown as is. */
export function checkScoreInput(raw: unknown): ScoreInputCheck {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (typeof v.teamId !== "string" || !UUID.test(v.teamId)) return { ok: false, error: "ไม่พบทีมนี้ โหลดหน้าใหม่แล้วลองอีกครั้ง" };
  const s = (v.scores && typeof v.scores === "object" ? v.scores : {}) as Record<string, unknown>;
  if (!SCORE_FIELDS.every((f) => isScore(s[f]))) return { ok: false, error: "ให้คะแนนครบทั้ง 4 ข้อ ข้อละ 1 ถึง 10" };
  const comment = typeof v.comment === "string" ? v.comment.trim() : "";
  if (comment.length > COMMENT_MAX) return { ok: false, error: `ความเห็นยาวได้ไม่เกิน ${COMMENT_MAX} ตัวอักษร` };
  const scores = Object.fromEntries(SCORE_FIELDS.map((f) => [f, s[f] as number])) as Scores;
  return { ok: true, value: { teamId: v.teamId, scores, comment: comment || null } };
}

// ---------------------------------------------------------------------------
// The judge payload: the submitted work only (privacy rule, HAC-107)

/**
 * Everything a judge's browser receives about a team. The consent students
 * and parents accepted says judges see only the submitted work, so this has
 * the team's public label, its element and the hand-in, nothing else: no
 * member names, contacts, schools, ages, Discord names, staff notes or memos,
 * voice data or island rank. The test in __tests__/final-score.test.ts fails
 * if a member field gets through.
 */
export type JudgeWork = { title: string | null; clipUrl: string | null; description: string | null; prototypeUrl: string | null };
export type JudgeOwnScore = { scores: Scores; comment: string | null; updatedAt: string };
export type JudgeTeam = { id: string; label: string; element: OwnerElement; work: JudgeWork; mine: JudgeOwnScore | null };

export const JUDGE_TEAM_KEYS = ["id", "label", "element", "work", "mine"] as const;
export const JUDGE_WORK_KEYS = ["title", "clipUrl", "description", "prototypeUrl"] as const;

/** http(s) links only, so a typed javascript: link can't run on the judge page. */
export function safeLink(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

export type ScoringTeamSource = {
  id: string;
  label: string;
  element: OwnerElement;
  /** The web hand-in (hackathon_event_handins), when there is one. */
  handin: { projectName?: unknown; videoUrl?: unknown; description?: unknown; prototypeUrl?: unknown } | null;
  /** The Discord /handin link (elemental_teams.handin_url), the fallback clip. */
  botClipUrl: unknown;
};

/** Builds the judge's view of one team, field by field: nothing else on the source object can leak. */
export function toJudgeTeam(source: ScoringTeamSource, mine: JudgeOwnScore | null): JudgeTeam {
  const h = source.handin;
  return {
    id: source.id,
    label: source.label,
    element: source.element,
    work: {
      title: text(h?.projectName, 120),
      clipUrl: safeLink(h?.videoUrl) ?? safeLink(source.botClipUrl),
      description: text(h?.description, 4000),
      prototypeUrl: safeLink(h?.prototypeUrl),
    },
    mine: mine ? { scores: { ...pickScores(mine.scores) }, comment: mine.comment, updatedAt: mine.updatedAt } : null,
  };
}

function pickScores(s: Scores): Scores {
  return Object.fromEntries(SCORE_FIELDS.map((f) => [f, s[f]])) as Scores;
}

/**
 * Judges score finalists only (Big, 2026-12-09). Staff mark them by hand on the
 * staff page; a finalist needs no hand-in. With none marked, judges get an
 * empty list, never every team.
 */
export function finalistsOnly<T extends { finalist: boolean }>(teams: readonly T[]): T[] {
  return teams.filter((t) => t.finalist);
}

/** Which elements' teams a judge scores. Owners: their element. Orgs on the all-teams list: every element. */
export function judgeElements(input: { element: OwnerElement | null; allTeams: boolean }): OwnerElement[] | "all" {
  if (input.allTeams) return "all";
  return input.element ? [input.element] : [];
}

/** ELEMENTAL_FINAL_JUDGES_ALL_TEAMS="org-a,org-b": orgs that score every finalist of every element (empty by default). */
export function allTeamsJudges(raw: string | undefined = process.env.ELEMENTAL_FINAL_JUDGES_ALL_TEAMS): Set<string> {
  return new Set((raw ?? "").split(",").map((s) => s.trim()).filter((s) => ORG.test(s)));
}

// ---------------------------------------------------------------------------
// The staff summary

export type ScoreRow = { teamId: string; judge: string; scores: Scores; comment: string | null; enteredBy: string | null; updatedAt: string };
export type StaffTeamInput = { id: string; label: string; title: string | null; element: OwnerElement; handedIn: boolean; finalist: boolean };
export type StaffJudgeLine = { judge: string; total: number; scores: Scores; comment: string | null; enteredByStaff: boolean; updatedAt: string };
export type StaffTeam = StaffTeamInput & { judges: StaffJudgeLine[]; result: TeamResult; expected: number; short: boolean };

/**
 * Per team: each judge's total, the mean, the count and the spread. "Expected"
 * is the most judges any team of the same element has (or `expected` when
 * staff set it), so a team is flagged short when it has fewer.
 */
export function summarizeScores(teams: readonly StaffTeamInput[], rows: readonly ScoreRow[], expected: number | null = null): (StaffTeam & { rank: number | null; tied: boolean })[] {
  const byTeam = new Map<string, ScoreRow[]>();
  for (const r of rows) byTeam.set(r.teamId, [...(byTeam.get(r.teamId) ?? []), r]);
  const counted = teams.map((t) => {
    const judges = (byTeam.get(t.id) ?? [])
      .map((r) => ({ judge: r.judge, total: weightedTotal(r.scores), scores: r.scores, comment: r.comment, enteredByStaff: r.enteredBy !== null, updatedAt: r.updatedAt }))
      .sort((a, b) => a.judge.localeCompare(b.judge));
    return { ...t, judges, result: teamResult(judges.map((j) => j.total)) };
  });
  const maxByElement = new Map<string, number>();
  for (const t of counted) maxByElement.set(t.element, Math.max(maxByElement.get(t.element) ?? 0, t.result.count));
  const withFlags = counted.map((t) => {
    const want = expected ?? Math.max(1, maxByElement.get(t.element) ?? 0);
    return { ...t, expected: want, short: t.result.count < want };
  });
  return rankByMean(withFlags);
}

function csvCell(value: string | number | null): string {
  let s = value === null ? "" : String(value);
  // A cell starting with = + - @ runs as a formula in a spreadsheet.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** team, element, mean, judge count, rank, tied; sorted by mean. Tied rows share a rank, so the first line is not a winner by itself. */
export function scoresCsv(teams: readonly { label: string; element: string; result: TeamResult; rank?: number | null; tied?: boolean }[]): string {
  const lines = [["team", "element", "mean", "judges", "rank", "tied"].join(",")];
  for (const t of teams) {
    lines.push([csvCell(t.label), csvCell(t.element), csvCell(t.result.mean), csvCell(t.result.count), csvCell(t.rank ?? null), t.tied ? "yes" : ""].join(","));
  }
  return `${lines.join("\n")}\n`;
}
