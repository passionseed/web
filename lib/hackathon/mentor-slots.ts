/**
 * Turns a mentor's weekly availability (mentor_availability: day_of_week
 * 0 = Mon, hour, minute 0 or 30, Bangkok wall-clock time) into concrete
 * bookable 30-minute starts, minus what's already booked. Pure, so the
 * student slot route, the booking route and the tests share it.
 *
 * Most mentors get the next 14 days. Elemental problem owners only get their
 * own dates (6 to 9 Dec 2026), so their weekly rows never repeat into later
 * weeks; the routes pass those dates in.
 */

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;
const HALF_HOUR_MS = 30 * 60 * 1000;
/** A slot must start at least this far ahead to be bookable. */
export const BOOKING_LEAD_MS = 30 * 60 * 1000;

export type WeeklyAvailability = { day_of_week: number; hour: number; minute?: number | null };

/** Bangkok midnight of a "YYYY-MM-DD" date, as UTC milliseconds. */
function bangkokMidnight(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) - BANGKOK_OFFSET_MS;
}

/** Bangkok dates from today, "YYYY-MM-DD", `days` of them. */
export function nextBangkokDates(now: Date, days = 14): string[] {
  const today = new Date(now.getTime() + BANGKOK_OFFSET_MS);
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  return Array.from({ length: days }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
}

/** A booking's start, floored to its half hour, as an ISO string. */
const halfHourKey = (iso: string) => new Date(Math.floor(new Date(iso).getTime() / HALF_HOUR_MS) * HALF_HOUR_MS).toISOString();

export function openMentorSlots({
  availability,
  booked,
  now,
  dates,
}: {
  availability: readonly WeeklyAvailability[];
  /** Starts of pending and confirmed bookings for this mentor. */
  booked: readonly string[];
  now: Date;
  /** Bangkok dates to offer, "YYYY-MM-DD". */
  dates: readonly string[];
}): string[] {
  const avail = new Set(availability.map((a) => `${a.day_of_week}:${a.hour}:${a.minute ?? 0}`));
  const taken = new Set(booked.map(halfHourKey));
  const slots: string[] = [];
  for (const date of dates) {
    const midnight = bangkokMidnight(date);
    const dayOfWeek = (new Date(midnight + BANGKOK_OFFSET_MS).getUTCDay() + 6) % 7;
    for (let hour = 0; hour <= 23; hour++) {
      for (const minute of [0, 30]) {
        if (!avail.has(`${dayOfWeek}:${hour}:${minute}`)) continue;
        const start = midnight + (hour * 60 + minute) * 60 * 1000;
        if (start <= now.getTime() + BOOKING_LEAD_MS) continue;
        const iso = new Date(start).toISOString();
        if (taken.has(iso)) continue;
        slots.push(iso);
      }
    }
  }
  return slots;
}

/** Whether a requested start is one of the open slots (same instant, any ISO spelling). */
export function isOpenSlot(slot: unknown, open: readonly string[]): boolean {
  if (typeof slot !== "string" || slot.length > 40) return false;
  const t = new Date(slot).getTime();
  if (Number.isNaN(t)) return false;
  return open.includes(new Date(t).toISOString());
}
