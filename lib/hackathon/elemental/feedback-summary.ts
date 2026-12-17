import { QUESTIONS, type Answers } from "./feedback";

/**
 * Totals of the Elemental feedback, for staff (/admin/hackathon/feedback).
 * Counts and averages only: no single answer, and never the open-text
 * answers, leave this function (Big, 2026-12-13: staff see totals only).
 */

export type ScaleTotal = { kind: "scale"; id: string; th: string; answered: number; average: number | null; counts: { value: number; count: number }[] };
export type ChoiceTotal = { kind: "choice" | "multi"; id: string; th: string; answered: number; counts: { value: string; th: string; count: number }[] };
export type TextTotal = { kind: "text"; id: string; th: string; answered: number };
export type QuestionTotal = ScaleTotal | ChoiceTotal | TextTotal;

/** NPS from 0 to 10 answers: % 9 and 10 minus % 0 to 6. Null with no answers. */
export function nps(values: readonly number[]): number | null {
  if (!values.length) return null;
  const promoters = values.filter((v) => v >= 9).length;
  const detractors = values.filter((v) => v <= 6).length;
  return Math.round(((promoters - detractors) / values.length) * 100);
}

export function summarizeFeedback(rows: readonly Answers[]): { total: number; questions: QuestionTotal[]; nps: number | null } {
  const questions = QUESTIONS.map((q): QuestionTotal => {
    if (q.kind === "scale") {
      const values = rows.map((r) => r[q.id]).filter((v): v is number => typeof v === "number" && v >= q.min && v <= q.max);
      const counts = Array.from({ length: q.max - q.min + 1 }, (_, i) => q.min + i).map((value) => ({ value, count: values.filter((v) => v === value).length }));
      const average = values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null;
      return { kind: "scale", id: q.id, th: q.th, answered: values.length, average, counts };
    }
    if (q.kind === "choice" || q.kind === "multi") {
      const picks = rows.map((r) => r[q.id]).map((v) => (Array.isArray(v) ? v : typeof v === "string" ? [v] : []));
      return {
        kind: q.kind,
        id: q.id,
        th: q.th,
        answered: picks.filter((p) => p.length > 0).length,
        counts: q.options.map((o) => ({ value: o.value, th: o.th, count: picks.filter((p) => p.includes(o.value)).length })),
      };
    }
    return { kind: "text", id: q.id, th: q.th, answered: rows.filter((r) => typeof r[q.id] === "string" && (r[q.id] as string).trim()).length };
  });
  const recommend = rows.map((r) => r.recommend).filter((v): v is number => typeof v === "number");
  return { total: rows.length, questions, nps: nps(recommend) };
}
