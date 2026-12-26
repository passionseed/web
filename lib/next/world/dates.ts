import type { Day, Moment } from "../types";

const DAY_MS = 86_400_000;
const WEEKDAYS = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์"];
const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** Days are read as UTC on purpose, so the same world looks the same on every phone. */
const utc = (day: Day) => Date.parse(`${day}T00:00:00Z`);

export const dayOf = (moment: Moment): Day => moment.slice(0, 10);
export const timeOf = (moment: Moment): string => moment.slice(11, 16);
export const hourOf = (moment: Moment): number => Number(moment.slice(11, 13)) + Number(moment.slice(14, 16)) / 60;
export const weekdayOf = (day: Day): number => new Date(utc(dayOf(day))).getUTCDay();

export function addDays(day: Day, count: number): Day {
  return new Date(utc(dayOf(day)) + count * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from a to b. Same day is 0. */
export function daysBetween(a: Day | Moment, b: Day | Moment): number {
  return Math.round((utc(dayOf(b)) - utc(dayOf(a))) / DAY_MS);
}

export function addMinutes(moment: Moment, minutes: number): Moment {
  return new Date(Date.parse(`${moment}:00Z`) + minutes * 60_000).toISOString().slice(0, 16);
}

/** "จันทร์ 18 ม.ค." */
export function thaiDay(day: Day | Moment): string {
  const date = new Date(utc(dayOf(day)));
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}

/** "วันนี้", "เมื่อวาน", "พรุ่งนี้", "3 วันก่อน", then the date. */
export function thaiAgo(when: Day | Moment, now: Moment): string {
  const days = daysBetween(when, now);
  if (days === 0) return "วันนี้";
  if (days === 1) return "เมื่อวาน";
  if (days === -1) return "พรุ่งนี้";
  if (days > 1 && days < 7) return `${days} วันก่อน`;
  return thaiDay(when);
}
