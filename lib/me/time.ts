/** How long a student has before TCAS, and what is next, from their saved year and today. Pure. */

import { bangkokToday } from "@/lib/content/shift-cohort";
import { MYTCAS_LINK, ROUND_1_WINDOWS, TCAS_DATES, type TcasDate, type UniversityWindow } from "@/lib/content/tcas-dates";
import { type Grade, gradeOn, type TcasYear } from "@/lib/tcas/year";

import { TIME_COPY, WINDOWS_COPY } from "./tcas-copy";
import type { MeLink } from "./types";
import { dateRange } from "./when";

export type DateRow = { what: string; when: string; note: string | null; href: string | null };

export type TimeLeft = {
  /** False when nobody has told us the grade yet: the page asks. */
  answered: boolean;
  grade: Grade | null;
  /** Null when there is nothing to count down to. */
  title: string | null;
  text: string | null;
  /** The next one or two national dates. */
  dates: DateRow[];
  /** Round 1 at the universities we have checked. */
  windows: DateRow[];
  more: MeLink | null;
};

const DATES_SHOWN = 2;
const lastDay = (date: { start: string; end: string | null }) => date.end ?? date.start;

/** A date shows through its last day and is gone the next. */
export function stillAhead<T extends { start: string; end: string | null }>(dates: readonly T[] | undefined, today: string): T[] {
  return (dates ?? []).filter((date) => today <= lastDay(date));
}

const nationalRow = (date: TcasDate): DateRow => ({ what: date.what, when: dateRange(date.start, date.end), note: null, href: null });

/** One that hasn't opened yet shows its first day, so it never reads as open. */
export function windowRow(window: UniversityWindow, today: string): DateRow {
  const when = today < window.start ? WINDOWS_COPY.opens(dateRange(window.start, window.end)) : WINDOWS_COPY.until(dateRange(window.end, window.end));
  return { what: window.university, when, note: window.note, href: window.source };
}

export function timeLeft(year: TcasYear | null, now: Date): TimeLeft {
  const today = bangkokToday(now);
  const grade = year === null ? null : gradeOn(year, today);
  const nothing: TimeLeft = { answered: year !== null, grade, title: null, text: null, dates: [], windows: [], more: null };
  if (year === null || year === "other") return nothing;
  if (grade === "m4" || grade === "m5") return { ...nothing, ...TIME_COPY[grade](year) };

  // Round 4 runs past the day ม.6 ends, so the dates decide here, not the grade.
  const dates = stillAhead(TCAS_DATES[year], today).slice(0, DATES_SHOWN).map(nationalRow);
  const windows = stillAhead(ROUND_1_WINDOWS[year], today).map((w) => windowRow(w, today));
  if (windows.length > 0) return { ...nothing, ...TIME_COPY.closing(year), dates, windows };
  if (dates.length > 0) return { ...nothing, ...TIME_COPY.next(year), dates };
  return grade === "m6" ? { ...nothing, ...TIME_COPY.noDates(year), more: { href: MYTCAS_LINK, label: "mytcas.com" } } : nothing;
}
