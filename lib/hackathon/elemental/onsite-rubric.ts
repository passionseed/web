import { CRITERIA, type Criterion } from "./guidebook";

/**
 * The onsite estimate as the judges will score (Big, 2026-12-07): three
 * smooth sliders, 1.0 to 5.0 in 0.1 steps, on the first three final criteria
 * (guidebook CRITERIA, the same words students read). The pitch (10 points)
 * waits for Demo Day, so a staff estimate is out of 90.
 *
 * Stored as the three values plus the old 0-100 `score` column
 * (elemental_team_onsite_scores), so the island rank keeps working on
 * `score`: score = round(total / 90 * 100). A score saved before the sliders
 * existed (the quick scale) has no criteria and still counts.
 */

export const RUBRIC_FIELDS = ["works", "evidence", "problem"] as const;
export type RubricField = (typeof RUBRIC_FIELDS)[number];
export type Rubric = Record<RubricField, number>;

export const RUBRIC_MIN = 1;
export const RUBRIC_MAX = 5;
export const RUBRIC_STEP = 0.1;
export const RUBRIC_DEFAULT = 3;
/** Points the three sliders can give (35 + 30 + 25). */
export const RUBRIC_OUT_OF = 90;

export function rubricCriteria(): { field: RubricField; criterion: Criterion }[] {
  return RUBRIC_FIELDS.map((field, i) => ({ field, criterion: CRITERIA[i] }));
}

/** A value from 1.0 to 5.0 with at most one decimal, or null. */
export function parseRubricValue(raw: unknown): number | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const text = String(raw).trim();
  if (!/^\d(\.\d)?$/.test(text)) return null;
  const n = Number(text);
  return n >= RUBRIC_MIN && n <= RUBRIC_MAX ? n : null;
}

/** All three values, or null if any is missing or out of range. */
export function parseRubric(get: (field: RubricField) => unknown): Rubric | null {
  const out = {} as Rubric;
  for (const field of RUBRIC_FIELDS) {
    const v = parseRubricValue(get(field));
    if (v === null) return null;
    out[field] = v;
  }
  return out;
}

/** Out of 90, one decimal. */
export function rubricTotal(r: Rubric): number {
  const total = rubricCriteria().reduce((sum, { field, criterion }) => sum + (r[field] / RUBRIC_MAX) * criterion.points, 0);
  return Math.round(total * 10) / 10;
}

/** The 0-100 value kept in `score`, which the island rank reads. */
export function rubricToScore(r: Rubric): number {
  return Math.round((rubricTotal(r) / RUBRIC_OUT_OF) * 100);
}

/** A 0-100 score shown out of 90, one decimal. */
export function scoreOutOf90(score: number): number {
  return Math.round(score * 0.9 * 10) / 10;
}

/** A stored row's criteria, or null when it has none (a quick-scale score). */
export function rubricFromRow(row: Partial<Record<RubricField, unknown>>): Rubric | null {
  return parseRubric((f) => (row[f] === null || row[f] === undefined ? null : String(Number(row[f]))));
}
