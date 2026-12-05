/**
 * Mentor times for Elemental problem owners (Big, 2026-11-30). An owner who
 * chose mentor taps the hours they're free on Sun 6 to Wed 9 Dec 2026
 * (Bangkok time) on their owner page. Student teams book those hours through
 * the existing student booking (mentor_profiles, mentor_availability,
 * mentor_bookings), always in the team's group voice room.
 *
 * mentor_availability is weekly (day_of_week 0 = Mon, hour, minute 0 or 30),
 * and the four days are four different weekdays, so each cell maps to one
 * weekday. The student slot route only offers an owner mentor's hours on
 * these dates (see MENTOR_DATES and lib/hackathon/mentor-slots.ts), so they
 * never repeat into later weeks.
 *
 * Pure functions, shared by the API routes, the page and the tests.
 *
 * Since 2026-12-01 problem owners no longer open hours: they pick one group
 * Q&A (owner-qa.ts). The dates and the hour window here are still the Q&A's.
 * The hour-cell code stays for the tests and for regular mentors' booking.
 */

import { qaTimeLabel, type QaMinutes } from "@/lib/elemental/core/qa";

/** The mentor days, Bangkok dates. */
export const MENTOR_DATES = ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"] as const;
export type MentorDate = (typeof MENTOR_DATES)[number];

/** One-hour cells from 09:00 to 21:00: the first starts at 09:00, the last at 20:00. */
export const MENTOR_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20] as const;

/** Student bookings are 30 minutes, so each free hour gives two bookable starts. */
export const BOOKING_MINUTES = [0, 30] as const;

/** A cell: "2026-12-06T09" is Sun 6 Dec, 09:00 to 10:00. */
export type MentorCell = `${MentorDate}T${string}`;

export const cellId = (date: MentorDate, hour: number): MentorCell => `${date}T${String(hour).padStart(2, "0")}`;

/** All cells in grid order (day by day, hour by hour). */
export const ALL_CELLS: MentorCell[] = MENTOR_DATES.flatMap((d) => MENTOR_HOURS.map((h) => cellId(d, h)));

const CELL_SET = new Set<string>(ALL_CELLS);

/** Day of week in mentor_availability's numbering: 0 = Monday ... 6 = Sunday. */
export function mondayFirstDay(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

export type MentorCellsCheck = { ok: true; cells: MentorCell[] } | { ok: false; error: string };

/**
 * Checks the cells the picker sent: only 6 to 9 Dec, 09:00 to 21:00, whole
 * hours. Duplicates are dropped and the result is in grid order. An empty
 * list is fine (the owner cleared their times).
 */
export function checkMentorCells(value: unknown): MentorCellsCheck {
  if (!Array.isArray(value) || value.length > ALL_CELLS.length * 2) return { ok: false, error: "ข้อมูลเวลาไม่ถูกต้อง" };
  const picked = new Set<string>();
  for (const v of value) {
    if (typeof v !== "string" || !CELL_SET.has(v)) return { ok: false, error: "เลือกได้เฉพาะ 6 ถึง 9 ธ.ค. เวลา 09:00 ถึง 21:00" };
    picked.add(v);
  }
  return { ok: true, cells: ALL_CELLS.filter((c) => picked.has(c)) };
}

export type AvailabilityRow = { day_of_week: number; hour: number; minute: number };

/** The weekly rows to store for these cells: two 30-minute starts per hour. */
export function cellsToAvailability(cells: readonly MentorCell[]): AvailabilityRow[] {
  return cells.flatMap((cell) => {
    const [date, hh] = cell.split("T");
    const day_of_week = mondayFirstDay(date);
    const hour = Number(hh);
    return BOOKING_MINUTES.map((minute) => ({ day_of_week, hour, minute }));
  });
}

/** The cells to show as picked for stored rows. An hour with either half stored counts. */
export function availabilityToCells(rows: readonly { day_of_week: number; hour: number }[]): MentorCell[] {
  const have = new Set(rows.map((r) => `${r.day_of_week}:${r.hour}`));
  return ALL_CELLS.filter((cell) => {
    const [date, hh] = cell.split("T");
    return have.has(`${mondayFirstDay(date)}:${Number(hh)}`);
  });
}

/** Day labels, fixed so the server and every phone render the same text. */
export const MENTOR_DAY_LABELS: Record<MentorDate, { day: string; date: string }> = {
  "2026-12-06": { day: "อา.", date: "6 ธ.ค." },
  "2026-12-07": { day: "จ.", date: "7 ธ.ค." },
  "2026-12-08": { day: "อ.", date: "8 ธ.ค." },
  "2026-12-09": { day: "พ.", date: "9 ธ.ค." },
};

/** "อ. 8 ธ.ค. 14:30" for a booking start, in Bangkok time. */
export function bookingTimeLabel(iso: string): string {
  const t = new Date(new Date(iso).getTime() + 7 * 60 * 60 * 1000);
  const date = t.toISOString().slice(0, 10);
  const hhmm = t.toISOString().slice(11, 16);
  const label = MENTOR_DAY_LABELS[date as MentorDate];
  return `${label ? `${label.day} ${label.date}` : date} ${hhmm}`;
}

/**
 * Owners now pick one group Q&A instead of hours (owner-qa.ts). The owner
 * page's checklist (OwnerHome, and the owner kit) still reads
 * OwnerMentorView.cells, so a picked session travels as one "cell":
 * "2026-12-06T14:30/60" (Bangkok date, start, minutes). It still fits
 * MentorCell's `${date}T...` shape, and mentorCellsSummary reads it back.
 */
const QA_CELL = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})\/(30|60)$/;

export function qaSessionCell(s: { startsAt: string; minutes: QaMinutes }): MentorCell {
  const t = new Date(Date.parse(s.startsAt) + 7 * 60 * 60 * 1000).toISOString();
  return `${t.slice(0, 10)}T${t.slice(11, 16)}/${s.minutes}` as MentorCell;
}

/** The session a qaSessionCell stands for, or null for an hour cell or anything else. */
export function parseQaSessionCell(cell: string): { startsAt: string; minutes: QaMinutes } | null {
  const m = QA_CELL.exec(cell);
  return m ? { startsAt: `${m[1]}T${m[2]}:00+07:00`, minutes: Number(m[3]) as QaMinutes } : null;
}

/** "4 ชั่วโมง ใน 2 วัน" for the checklist line, or "Q&A อา. 6 ธ.ค. 14:30 ถึง 15:30" for a picked session. */
export function mentorCellsSummary(cells: readonly string[]): string {
  if (cells.length === 0) return "ยังไม่ได้เลือกเวลา";
  const qa = parseQaSessionCell(cells[0]);
  if (qa) return `Q&A ${qaTimeLabel(qa)}`;
  const days = new Set(cells.map((c) => c.split("T")[0])).size;
  return `เลือกแล้ว ${cells.length} ชั่วโมง ใน ${days} วัน`;
}

/** The team's Discord ping when an owner saves their mentor times. */
/** How the team pings name an owner: bold org, then the element when there is one. */
function ownerLabel(org: string, element: string | null): string {
  return element ? `**${org}** (${element})` : `**${org}**`;
}

export function ownerMentorTimesMessage(input: {
  org: string;
  element: string | null;
  cells: readonly string[];
  approved: boolean;
  adminUrl: string;
}): string {
  const { org, element, cells, approved, adminUrl } = input;
  const who = ownerLabel(org, element);
  const perDay = MENTOR_DATES.map((d) => [d, cells.filter((c) => c.startsWith(d)).length] as const)
    .filter(([, n]) => n > 0)
    .map(([d, n]) => `${Number(d.slice(8))} Dec ${n}h`);
  const what = cells.length === 0 ? "cleared their mentor times" : `saved mentor times: ${perDay.join(", ")}`;
  return [`🗓️ ${who} ${what}`, cells.length === 0 ? null : approved ? "approved ✓ students can book" : `needs approval: ${adminUrl}`]
    .filter(Boolean)
    .join(" · ");
}

/**
 * The team ping when an owner's mentor email already belongs to another
 * mentor profile (MentorEmailInUseError). Nothing was linked; someone checks
 * it's the same person before linking by hand. No email in the message.
 */
export function ownerMentorEmailInUseMessage(input: { org: string; element: string | null; adminUrl: string }): string {
  return `⚠️ ${ownerLabel(input.org, input.element)} tried to save mentor times with an email that already has a mentor profile. Not linked: check it's the same person, then link by hand. ${input.adminUrl}`;
}
