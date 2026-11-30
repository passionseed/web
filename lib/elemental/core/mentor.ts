import { isElementKey, type ElementKey } from "./elements";

/**
 * The mentor door (HAC-104): teams book a problem owner's or an approved
 * mentor's open time on Sun 6 to Wed 9 Dec 2026, from /mentor in their team
 * channel or from /hackathon/elemental/mentors. The booking is the team's and
 * the talk happens with the whole team in a group room on Discord.
 *
 * Pure and shared by the bot (bot/src/elemental/features/mentor.ts) and the
 * web page, so both read the database's answer the same way. The rules live
 * in SQL (supabase/migrations/20261201101000_elemental_mentor_door.sql).
 */

/** The mentor days, Bangkok dates. = elemental__mentor_days() and owner-mentor.ts MENTOR_DATES. */
export const MENTOR_DAYS = ["2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"] as const;

/** Accepted talks per team the event aims for. */
export const TALK_GOAL = 2;

/** The 18:00 Bangkok nudge to teams under TALK_GOAL, on these days. */
export const NUDGE_DAYS = ["2026-12-07", "2026-12-08"] as const;
export const NUDGE_FROM = "18:00";
/** After this the day's nudge is skipped (a bot that was down all evening doesn't post at night). */
export const NUDGE_UNTIL = "21:00";

/** The web page with the same slots. */
export const MENTOR_DOOR_PATH = "/hackathon/elemental/mentors";

export type MentorBookingStatus = "pending" | "confirmed";

export interface MentorDoorBooking {
  bookingId: string;
  mentorId: string;
  mentorName: string;
  /** ISO instant. */
  slot: string;
  status: MentorBookingStatus;
  /** The Discord voice room number given when the mentor accepted, or null. */
  room: number | null;
}

export interface MentorDoorMentor {
  mentorId: string;
  name: string;
  title: string;
  org: string;
  element: ElementKey | null;
  /** Owns the problem of this team's element. */
  owner: boolean;
}

export interface MentorDoorSlot {
  mentorId: string;
  /** ISO instant. */
  slot: string;
  owner: boolean;
}

export interface MentorDoor {
  team: { teamId: string; slot: number | null; element: ElementKey | null; projectName: string };
  /** Accepted talks, past and coming: what the goal counts. */
  confirmed: number;
  pending: number;
  openLimit: number;
  canBook: boolean;
  bookings: MentorDoorBooking[];
  mentors: MentorDoorMentor[];
  slots: MentorDoorSlot[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}
function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}
function text(v: unknown): string {
  return typeof v === "string" ? v : "";
}
function count(v: unknown): number {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}
function instant(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}
function uuid(v: unknown): string | null {
  return typeof v === "string" && UUID.test(v) ? v : null;
}

/**
 * The door as elemental__mentor_door returns it, checked and in camelCase.
 * Rows that don't parse are dropped; null when there's no team.
 */
export function parseMentorDoor(raw: unknown): MentorDoor | null {
  const r = obj(raw);
  const team = obj(r.team);
  const teamId = uuid(team.team_id);
  if (!teamId) return null;
  const slotNo = typeof team.slot === "number" && Number.isInteger(team.slot) ? team.slot : null;

  const bookings: MentorDoorBooking[] = [];
  for (const b of arr(r.bookings).map(obj)) {
    const bookingId = uuid(b.booking_id);
    const mentorId = uuid(b.mentor_id);
    const slot = instant(b.slot);
    if (!bookingId || !mentorId || !slot || (b.status !== "pending" && b.status !== "confirmed")) continue;
    const room = typeof b.room === "number" && Number.isInteger(b.room) && b.room > 0 ? b.room : null;
    bookings.push({ bookingId, mentorId, mentorName: text(b.mentor_name), slot, status: b.status, room });
  }

  const mentors: MentorDoorMentor[] = [];
  for (const m of arr(r.mentors).map(obj)) {
    const mentorId = uuid(m.mentor_id);
    if (!mentorId) continue;
    mentors.push({
      mentorId,
      name: text(m.name),
      title: text(m.title),
      org: text(m.org),
      element: isElementKey(m.element) ? m.element : null,
      owner: m.owner === true,
    });
  }
  const known = new Set(mentors.map((m) => m.mentorId));

  const slots: MentorDoorSlot[] = [];
  for (const s of arr(r.slots).map(obj)) {
    const mentorId = uuid(s.mentor_id);
    const slot = instant(s.slot);
    if (!mentorId || !slot || !known.has(mentorId)) continue;
    slots.push({ mentorId, slot, owner: s.owner === true });
  }

  return {
    team: { teamId, slot: slotNo, element: isElementKey(team.element) ? team.element : null, projectName: text(team.project_name) },
    confirmed: count(r.confirmed),
    pending: count(r.pending),
    openLimit: count(r.open_limit) || TALK_GOAL,
    canBook: r.can_book === true,
    bookings,
    mentors,
    slots,
  };
}

const BANGKOK_MS = 7 * 60 * 60 * 1000;
const TH_DAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."] as const;
const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."] as const;

/** "14:30" for an instant, Bangkok time. */
export function mentorClockLabel(iso: string): string {
  const t = new Date(Date.parse(iso) + BANGKOK_MS);
  return Number.isNaN(t.getTime()) ? "" : t.toISOString().slice(11, 16);
}

/** "จ. 7 ธ.ค. 14:30" for an instant, Bangkok time, the same on every server and phone. */
export function mentorTimeLabel(iso: string): string {
  const t = new Date(Date.parse(iso) + BANGKOK_MS);
  if (Number.isNaN(t.getTime())) return "";
  return `${TH_DAYS[t.getUTCDay()]} ${t.getUTCDate()} ${TH_MONTHS[t.getUTCMonth()]} ${mentorClockLabel(iso)}`;
}

/** "จ. 7 ธ.ค." for a Bangkok day key "YYYY-MM-DD". */
export function mentorDayLabel(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(t.getTime())) return day;
  return `${TH_DAYS[t.getUTCDay()]} ${d} ${TH_MONTHS[m - 1]}`;
}

/** The Bangkok day key of an instant. */
export function mentorDayOf(iso: string): string {
  return new Date(Date.parse(iso) + BANGKOK_MS).toISOString().slice(0, 10);
}

/** Whether the nudge may go out at this moment, and for which Bangkok day. */
export function nudgeDay(now: Date | number): string | null {
  const t = new Date((typeof now === "number" ? now : now.getTime()) + BANGKOK_MS).toISOString();
  const day = t.slice(0, 10);
  const hhmm = t.slice(11, 16);
  return (NUDGE_DAYS as readonly string[]).includes(day) && hhmm >= NUDGE_FROM && hhmm < NUDGE_UNTIL ? day : null;
}

/** A slot the person picked: "<mentor uuid>|<ISO instant>", as the bot's menu and the web form send it. */
export function slotKey(mentorId: string, slot: string): string {
  return `${mentorId}|${slot}`;
}

export function parseSlotKey(value: unknown): { mentorId: string; slot: string } | null {
  if (typeof value !== "string" || value.length > 100) return null;
  const [mentorId, slot, ...rest] = value.split("|");
  const at = instant(slot);
  if (rest.length || !uuid(mentorId) || !at) return null;
  return { mentorId, slot: at };
}

/**
 * The SQL codes a booking can fail with, for both the bot and the web.
 * Anything else is a plain failure.
 */
export const MENTOR_BOOK_ERRORS = [
  "slot_taken",
  "mentor_limit",
  "team_limit",
  "team_busy",
  "bad_slot",
  "no_team",
  "not_team_channel",
  "not_team_member",
] as const;
export type MentorBookError = (typeof MENTOR_BOOK_ERRORS)[number];

export function isMentorBookError(code: unknown): code is MentorBookError {
  return typeof code === "string" && (MENTOR_BOOK_ERRORS as readonly string[]).includes(code);
}

/** Staff numbers from elemental_bot_mentor_totals. */
export interface MentorTotals {
  teams: number;
  confirmed: number;
  pending: number;
  cancelled: number;
  zero: number;
  one: number;
  twoPlus: number;
  mentors: number;
  openSlots: number;
}

export function parseMentorTotals(raw: unknown): MentorTotals | null {
  const r = obj(raw);
  if (!("teams" in r)) return null;
  return {
    teams: count(r.teams),
    confirmed: count(r.confirmed),
    pending: count(r.pending),
    cancelled: count(r.cancelled),
    zero: count(r.zero),
    one: count(r.one),
    twoPlus: count(r.two_plus),
    mentors: count(r.mentors),
    openSlots: count(r.open_slots),
  };
}

/** Accepted talks per team (one decimal), the share of teams at the goal (whole %), and the cancel rate. */
export function mentorRates(t: MentorTotals): { perTeam: string; sharePct: number; cancelPct: number } {
  const perTeam = t.teams > 0 ? (t.confirmed / t.teams).toFixed(1) : "0.0";
  const sharePct = t.teams > 0 ? Math.round((t.twoPlus / t.teams) * 100) : 0;
  const all = t.confirmed + t.pending + t.cancelled;
  const cancelPct = all > 0 ? Math.round((t.cancelled / all) * 100) : 0;
  return { perTeam, sharePct, cancelPct };
}
