/**
 * Which TCAS a student sits, and the grade that makes them today. Pure: no database, no React.
 *
 * We save the TCAS year, not the grade: a grade is wrong by next May, the year never is.
 * "TCAS70" admits for academic year 2570, so its applicants are in ม.6 during 2569.
 */

import { bangkokToday } from "@/lib/content/shift-cohort";

export const GRADES = ["m4", "m5", "m6", "other"] as const;
export type Grade = (typeof GRADES)[number];

/** Two digits (70), or "other" for someone who told us they are not in ม.4 to ม.6. */
export type TcasYear = number | "other";

/** Where the answer lives in the account's own user metadata. */
export const TCAS_YEAR_KEY = "tcas_year";

/**
 * The day everyone moves up a grade. Thai schools open term 1 on 16 May; the summer break before
 * it runs 1 April to 15 May 2027.
 * Source: https://www.xn--12ca0ezbc4ai2ee1bzl.com/news/20503/ (school calendar for 2569, in
 * company-brain's market research of 2026-11-01), and the ministry's usual date as reported in
 * https://mgronline.com/qol/detail/9560000130994. A year the ministry moves it needs an edit here.
 */
export const SCHOOL_YEAR_STARTS = "05-16";

const YEARS_TO_GO = { m6: 0, m5: 1, m4: 2 } as const;

export function isGrade(value: unknown): value is Grade {
  return GRADES.includes(value as Grade);
}

/** The TCAS year of whoever is in ม.6 on this day (YYYY-MM-DD, Bangkok). */
function yearOfM6(today: string): number {
  const ce = Number(today.slice(0, 4));
  const schoolYear = today.slice(5) >= SCHOOL_YEAR_STARTS ? ce : ce - 1;
  return schoolYear + 543 + 1 - 2500;
}

/** What to save for someone in this grade on this day. */
export function tcasYearFor(grade: Grade, today: string): TcasYear {
  return grade === "other" ? "other" : yearOfM6(today) + YEARS_TO_GO[grade];
}

/** The grade a saved year means today. Null once they have left ม.6. */
export function gradeOn(year: TcasYear, today: string): Grade | null {
  if (year === "other") return "other";
  const toGo = year - yearOfM6(today);
  return (["m6", "m5", "m4"] as const)[toGo] ?? null;
}

/** The account's own answer, or null when they were never asked. Anyone can edit their own metadata, so only a sane value counts. */
export function savedTcasYear(metadata: Record<string, unknown> | null | undefined): TcasYear | null {
  const value = metadata?.[TCAS_YEAR_KEY];
  if (value === "other") return value;
  return Number.isInteger(value) && Number(value) >= 60 && Number(value) <= 99 ? Number(value) : null;
}

/** A SHIFT application: the grade they gave, and when. */
export type AppliedGrade = { grade: unknown; createdAt: string };

/** Their own answer wins. Otherwise the newest SHIFT application, read with the date it was sent. */
export function knownTcasYear(metadata: Record<string, unknown> | null | undefined, applied: AppliedGrade[]): TcasYear | null {
  const own = savedTcasYear(metadata);
  if (own !== null) return own;
  const newest = applied
    .filter((a) => isGrade(a.grade) && !Number.isNaN(Date.parse(a.createdAt)))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
  return newest ? tcasYearFor(newest.grade as Grade, bangkokToday(new Date(newest.createdAt))) : null;
}
