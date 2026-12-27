import type { ScheduleDay } from "@/lib/hackathon/elemental/guidebook";

/**
 * The event board on the island: which SCHEDULE day (guidebook.ts) is today,
 * in Bangkok time, and which are past. SCHEDULE names its days the Thai way
 * ("ศ. 4 ธ.ค."), without a year: Elemental runs in December 2026.
 */
export const EVENT_YEAR = 2026;

const THAI_MONTHS: Readonly<Record<string, number>> = {
  "ม.ค.": 1,
  "ก.พ.": 2,
  "มี.ค.": 3,
  "เม.ย.": 4,
  "พ.ค.": 5,
  "มิ.ย.": 6,
  "ก.ค.": 7,
  "ส.ค.": 8,
  "ก.ย.": 9,
  "ต.ค.": 10,
  "พ.ย.": 11,
  "ธ.ค.": 12,
};

const pad = (n: number) => String(n).padStart(2, "0");

/** "ศ. 4 ธ.ค." -> "2026-12-04"; null when the label has no day and month. */
export function scheduleDate(day: string, year: number = EVENT_YEAR): string | null {
  const match = /(\d{1,2})\s*([฀-๿]{1,3}\.[฀-๿]{1,2}\.)/.exec(day);
  const month = match ? THAI_MONTHS[match[2]] : undefined;
  if (!match || !month) return null;
  return `${year}-${pad(month)}-${pad(Number(match[1]))}`;
}

/** The calendar date in Bangkok for an instant, as "YYYY-MM-DD". */
export function bangkokDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export type DayState = "past" | "today" | "later";

/** Each schedule day against `now` (Bangkok): a day it cannot read counts as later, never dimmed by mistake. */
export function dayStates(days: readonly ScheduleDay[], now: Date): DayState[] {
  const today = bangkokDate(now);
  return days.map((d) => {
    const date = scheduleDate(d.day);
    if (!date) return "later";
    return date < today ? "past" : date === today ? "today" : "later";
  });
}
