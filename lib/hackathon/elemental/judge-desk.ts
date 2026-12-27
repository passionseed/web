import { SCORE_FIELDS, weightedTotal, type ScoreField, type Scores } from "./final-score";

/**
 * Pure helpers for the judge desk (the judge's scoring page). The design
 * choices and the cognitive science behind them are in
 * docs/hackathon/elemental-judge-desk.md.
 */

export type Draft = Partial<Record<ScoreField, number>>;
export type Entry = { scores: Draft; comment: string };

export const isComplete = (d: Draft): d is Scores => SCORE_FIELDS.every((f) => typeof d[f] === "number");

/** Out of 100 once all four are given; null before, so a judge never works back from a total. */
export const draftTotal = (d: Draft): number | null => (isComplete(d) ? weightedTotal(d) : null);

/** The first criterion without a score, or null when all four have one. */
export const firstOpen = (d: Draft): ScoreField | null => SCORE_FIELDS.find((f) => d[f] === undefined) ?? null;

/** After scoring `after`, the next criterion without a score (wrapping round), or null when none is left. */
export function nextOpen(d: Draft, after: ScoreField): ScoreField | null {
  const start = SCORE_FIELDS.indexOf(after);
  for (let step = 1; step <= SCORE_FIELDS.length; step++) {
    const f = SCORE_FIELDS[(start + step) % SCORE_FIELDS.length];
    if (d[f] === undefined) return f;
  }
  return null;
}

const normComment = (c: string | null | undefined) => (c ?? "").trim();

/** True when two entries would save the same row. */
export function sameEntry(a: Entry, b: Entry): boolean {
  return SCORE_FIELDS.every((f) => a.scores[f] === b.scores[f]) && normComment(a.comment) === normComment(b.comment);
}

/**
 * The rubric has words for the lowest, the middle and the highest score: 1, 5
 * and 10. Any other score sits between two of them, so both neighbours light
 * up half-way.
 */
export const ANCHOR_LEVELS = [1, 5, 10] as const;
export type AnchorLevel = (typeof ANCHOR_LEVELS)[number];
export type AnchorWeight = "full" | "half" | "none";

export function anchorWeights(value: number | undefined): Record<AnchorLevel, AnchorWeight> {
  const out: Record<AnchorLevel, AnchorWeight> = { 1: "none", 5: "none", 10: "none" };
  if (value === undefined) return out;
  if (value === 1 || value === 5 || value === 10) out[value] = "full";
  else if (value > 1 && value < 5) out[1] = out[5] = "half";
  else if (value > 5 && value < 10) out[5] = out[10] = "half";
  return out;
}

/**
 * The compare view: teams with all four scores, highest total first (equal
 * totals keep pitch order), then the rest in pitch order.
 */
export function compareRows<T extends { id: string }>(teams: readonly T[], entryOf: (id: string) => Entry): { scored: (T & { total: number })[]; open: T[] } {
  const scored: (T & { total: number; at: number })[] = [];
  const open: T[] = [];
  teams.forEach((t, at) => {
    const total = draftTotal(entryOf(t.id).scores);
    if (total === null) open.push(t);
    else scored.push({ ...t, total, at });
  });
  scored.sort((a, b) => b.total - a.total || a.at - b.at);
  return { scored: scored.map(({ at: _at, ...rest }) => rest as T & { total: number }), open };
}

/** Keys the desk answers to; null when the key is not one of them. */
export type DeskKey = { kind: "score"; value: number } | { kind: "team"; delta: -1 | 1 } | { kind: "criterion"; delta: -1 | 1 };

/**
 * By the physical key (`code`), so the number row works on a Thai keyboard,
 * where it types ๅ / - ภ ถ; `key` is the fallback for browsers without `code`.
 */
export function deskKey(code: string, key: string = ""): DeskKey | null {
  // 1 to 9 give that score; 0 gives 10.
  const digit = /^(?:Digit|Numpad)([0-9])$/.exec(code)?.[1] ?? (/^[0-9]$/.test(key) ? key : null);
  if (digit) return { kind: "score", value: digit === "0" ? 10 : Number(digit) };
  key = key || code;
  if (key === "ArrowLeft") return { kind: "team", delta: -1 };
  if (key === "ArrowRight") return { kind: "team", delta: 1 };
  if (key === "ArrowUp") return { kind: "criterion", delta: -1 };
  if (key === "ArrowDown") return { kind: "criterion", delta: 1 };
  return null;
}
