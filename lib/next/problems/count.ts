import type { Day, Moment, Problem, Project } from "../types";
import { addDays, daysBetween, weekdayOf } from "../world/dates";

/**
 * Everything the calendar says is worked out here. A guess is a guess, a day
 * somebody counted is a fact, and a day nobody counted is neither: it is never
 * read as zero.
 */

export const DAYS_NEEDED = 3;

type Guess = Pick<Problem, "days" | "timesPerDay" | "minutesEach" | "bahtEach">;

/** The owner's guess for a normal week. */
export function guessPerWeek(problem: Guess): number {
  return new Set(problem.days).size * problem.timesPerDay;
}

/** Every day of a month, "2027-01". */
export function daysOfMonth(month: string): Day[] {
  const first = `${month}-01`;
  const days: Day[] = [];
  for (let day = first; day.startsWith(month); day = addDays(day, 1)) days.push(day);
  return days;
}

export function monthOf(when: Day | Moment): string {
  return when.slice(0, 7);
}

export function nextMonth(when: Day | Moment): string {
  return monthOf(addDays(`${monthOf(when)}-28`, 5));
}

/** What a month looks like if the guess is right and nothing changes. */
export function guessForMonth(problem: Guess, month: string) {
  const days = daysOfMonth(month).filter((day) => problem.days.includes(weekdayOf(day)));
  const times = days.length * problem.timesPerDay;
  return { days, times, minutes: times * problem.minutesEach, baht: times * problem.bahtEach };
}

/** How often it was counted, in the 7 days up to and including today. */
export function countedThisWeek(problem: Pick<Problem, "marks">, now: Moment) {
  const marks = problem.marks.filter((mark) => {
    const ago = daysBetween(mark.date, now);
    return ago >= 0 && ago < 7;
  });
  return { days: marks.length, times: marks.reduce((sum, mark) => sum + mark.times, 0) };
}

export function markOn(problem: Pick<Problem, "marks">, day: Day): number | null {
  return problem.marks.find((mark) => mark.date === day)?.times ?? null;
}

export interface Side {
  /** Days somebody counted. */
  days: number;
  times: number;
  /** Times a day, on counted days only. */
  perDay: number;
}

export type BeforeAfter =
  | { ready: false; before: Side; after: Side }
  | { ready: true; before: Side; after: Side; change: "less" | "same" | "more" };

const side = (marks: Problem["marks"]): Side => {
  const times = marks.reduce((sum, mark) => sum + mark.times, 0);
  return { days: marks.length, times, perDay: marks.length ? Math.round((times / marks.length) * 10) / 10 : 0 };
};

/**
 * Before the first trial day against the days of trying, counted the same way.
 * Not ready until both sides have enough counted days, so silence can never
 * look like an improvement.
 */
export function beforeAfter(problem: Pick<Problem, "marks">, project?: Pick<Project, "trial" | "tryDays">): BeforeAfter {
  const first = [project?.trial?.startDate, ...(project?.tryDays ?? []).map((day) => day.date)].filter(Boolean).sort()[0];
  const before = side(problem.marks.filter((mark) => !first || mark.date < first));
  const after = side(first ? problem.marks.filter((mark) => mark.date >= first) : []);
  if (before.days < DAYS_NEEDED || after.days < DAYS_NEEDED) return { ready: false, before, after };
  const change = after.perDay < before.perDay ? "less" : after.perDay > before.perDay ? "more" : "same";
  return { ready: true, before, after, change };
}

/** "3 ชั่วโมง 20 นาที". Whole minutes, never a made-up decimal. */
export function thaiMinutes(minutes: number): string {
  const whole = Math.round(minutes);
  if (whole < 60) return `${whole} นาที`;
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  return rest ? `${hours.toLocaleString("en-US")} ชั่วโมง ${rest} นาที` : `${hours.toLocaleString("en-US")} ชั่วโมง`;
}

const DAY_NAMES = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์"];
export const DAY_LETTERS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

/** "ทุกวัน", "จันทร์ถึงศุกร์", "เสาร์กับอาทิตย์", "จันทร์ พุธ ศุกร์". Weeks start on Monday, as people say them. */
export function thaiDays(days: number[]): string {
  const order = [...new Set(days)].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (order.length === 0) return "ไม่แน่นอน";
  if (order.length === 7) return "ทุกวัน";
  const inRow = order.every((day, index) => index === 0 || (day + 6) % 7 === ((order[index - 1] + 6) % 7) + 1);
  if (inRow && order.length > 2) return `${DAY_NAMES[order[0]]}ถึง${DAY_NAMES[order[order.length - 1]]}`;
  if (order.length === 2) return `${DAY_NAMES[order[0]]}กับ${DAY_NAMES[order[1]]}`;
  return order.map((day) => DAY_NAMES[day]).join(" ");
}

