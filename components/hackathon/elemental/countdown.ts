import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { bangkokDate, daysBetween } from "@/lib/hackathon/elemental/bangkok-date";

import { thaiDayDate } from "./journey-steps";

/**
 * The sign-up deadline in words, for the hero, the price block and the fixed
 * bar. The day comes from ELEMENTAL.registrationClosesOn and the time from
 * the programme's "ปิดรับสมัคร" slot (facts.ts), never from here.
 */

/** The programme's closing slot: same day as registrationClosesOn, a deadline. */
const CLOSING_SLOT = ELEMENTAL.schedule.find((s) => s.kind === "due" && s.date === ELEMENTAL.registrationClosesOn);

/** "23:59": the time sign-up closes on its last day. */
export function registrationCloseTime(): string {
  if (!CLOSING_SLOT?.time) {
    throw new Error("countdown: ELEMENTAL.schedule needs a timed deadline on registrationClosesOn");
  }
  return CLOSING_SLOT.time;
}

/** "ปิดรับสมัคร ศ. 4 ธ.ค. 23:59". */
export function deadlineLineTh(): string {
  return `ปิดรับสมัคร ${thaiDayDate(ELEMENTAL.registrationClosesOn)} ${registrationCloseTime()}`;
}

/**
 * "เหลืออีก 5 วัน" before the last day, "ปิดคืนนี้ 23:59" on it, and null once
 * it has passed. Days are Bangkok calendar days, so the count turns over at
 * midnight in Thailand whatever the device's time zone.
 */
export function registrationCountdownTh(now: Date): string | null {
  const days = daysBetween(bangkokDate(now), ELEMENTAL.registrationClosesOn);
  if (days < 0) return null;
  if (days === 0) return `ปิดคืนนี้ ${registrationCloseTime()}`;
  return `เหลืออีก ${days} วัน`;
}
