import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { isElementKey } from "@/lib/elemental/core/elements";
import { isQaMinutes, normalizeMeetUrl, type QaMinutes } from "@/lib/elemental/core/qa";
import { addBangkokDays, atBangkok } from "@/lib/elemental/core/time";

import type { OwnerElement } from "./owner-link";
import { MENTOR_DATES, MENTOR_HOURS, type MentorDate } from "./owner-mentor";

/**
 * The problem owner's group Q&A (Big, 2026-12-01; replaces the bookable
 * mentor hours for owners). One session per owner with the mentor role:
 * a day in MENTOR_DATES, a start in 30-minute steps inside the MENTOR_HOURS
 * window (09:00 to 21:00 Bangkok), 30 or 60 minutes. A staff member hosts
 * every session, so no two may overlap.
 *
 * Pure: shared by the routes, the owner picker, the admin page and the tests.
 * Storage is in owner-qa-store.ts; the shared timing and labels in
 * lib/elemental/core/qa.ts (the bot reads those too). No runtime import of
 * owner-link.ts (node:crypto): the picker and the admin table load this file.
 */

/** owner-link.ts isValidOrg, repeated so this file stays browser-safe. */
const ORG_PATTERN = /^[a-z0-9][a-z0-9-]{1,47}$/;

export { QA_MINUTES, qaLengthLabel, qaTimeLabel, normalizeMeetUrl, type QaMinutes } from "@/lib/elemental/core/qa";

/** The role's name, the part of the approved text before the colon: the confirm tick and the kit's role list. */
export const OWNER_QA_ROLE_LABEL = "เปิด Q&A ให้น้อง ๆ";
/** The approved description after the colon, shown under the role's name. */
export const OWNER_QA_ROLE_DETAIL =
  "เลือก 1 ช่วง 30 นาทีถึง 1 ชั่วโมง ระหว่าง 6 ถึง 9 ธ.ค. น้อง ๆ หลายทีมเข้ามาฟังและถามพร้อมกันออนไลน์ มีทีมงานอยู่ด้วยทุกครั้ง";
/** The approved description of the role, word for word (Big, 2026-12-01): the picker. */
export const OWNER_QA_ROLE_TEXT = `${OWNER_QA_ROLE_LABEL}: ${OWNER_QA_ROLE_DETAIL}`;
/** The owner's to-do line for the Q&A time, on the kit's status block and the owner page. */
export const OWNER_QA_PICK_TITLE = "เลือกเวลา Q&A";

export const QA_DATES = MENTOR_DATES;

/** The window's first start and its end, in minutes after midnight (09:00 and 21:00). */
export const QA_WINDOW_START = MENTOR_HOURS[0] * 60;
export const QA_WINDOW_END = (MENTOR_HOURS[MENTOR_HOURS.length - 1] + 1) * 60;
export const QA_STEP_MINUTES = 30;

/**
 * Owners pick before Sat 5 Dec: the end of ELEMENTAL.registrationClosesOn
 * (Fri 4 Dec, the last sign-up day, inclusive), Bangkok time. There is no
 * separate owner-registration deadline in the code; this is the same day.
 * After it the picker is read-only and only staff move a session (admin).
 */
export const QA_PICK_CLOSES_AT = atBangkok(addBangkokDays(ELEMENTAL.registrationClosesOn, 1), "00:00");

export function qaPickOpen(now: Date | number = Date.now()): boolean {
  return (typeof now === "number" ? now : now.getTime()) < QA_PICK_CLOSES_AT.getTime();
}

const hhmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** Every start "HH:MM" a session of this length may have: 09:00, 09:30, ... so it ends by 21:00. */
export function qaStartTimes(minutes: QaMinutes): string[] {
  const out: string[] = [];
  for (let m = QA_WINDOW_START; m + minutes <= QA_WINDOW_END; m += QA_STEP_MINUTES) out.push(hhmm(m));
  return out;
}

/** "2026-12-06T14:30:00+07:00", the ISO start the record keeps. */
export function qaStartsAt(date: MentorDate, time: string): string {
  return `${date}T${time}:00+07:00`;
}

/** The Bangkok date and "HH:MM" of a stored start, for the picker. */
export function qaPartsOf(startsAt: string): { date: string; time: string } {
  const t = new Date(Date.parse(startsAt) + 7 * 60 * 60_000).toISOString();
  return { date: t.slice(0, 10), time: t.slice(11, 16) };
}

export type QaPick = { date: MentorDate; time: string; minutes: QaMinutes; startsAt: string };
export type QaPickCheck = { ok: true; value: QaPick } | { ok: false; error: string };

/** Checks { date, time, minutes } from the picker or the admin form. Errors are Thai, shown as is. */
export function checkQaPick(value: unknown): QaPickCheck {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  if (!isQaMinutes(v.minutes)) return { ok: false, error: "เลือกความยาว 30 นาที หรือ 1 ชั่วโมง" };
  if (typeof v.date !== "string" || !(QA_DATES as readonly string[]).includes(v.date)) return { ok: false, error: "เลือกวันที่ 6 ถึง 9 ธ.ค." };
  if (typeof v.time !== "string" || !qaStartTimes(v.minutes).includes(v.time)) {
    return { ok: false, error: "เลือกเวลาเริ่มทุก 30 นาที ให้จบภายใน 21:00" };
  }
  const date = v.date as MentorDate;
  return { ok: true, value: { date, time: v.time, minutes: v.minutes, startsAt: qaStartsAt(date, v.time) } };
}

type Slot = { startsAt: string; minutes: number };

/** Two sessions overlap when one starts before the other ends. Back to back is fine. */
export function qaOverlaps(a: Slot, b: Slot): boolean {
  const as = Date.parse(a.startsAt);
  const bs = Date.parse(b.startsAt);
  return as < bs + b.minutes * 60_000 && bs < as + a.minutes * 60_000;
}

/** The first other session this one would overlap, or null. */
export function findQaClash<T extends Slot>(candidate: Slot, others: readonly T[]): T | null {
  return others.find((o) => qaOverlaps(candidate, o)) ?? null;
}

/** Every overlapping pair, for the admin warning (a rare race between two saves can still make one). */
export function qaOverlapPairs<T extends Slot & { org: string }>(sessions: readonly T[]): [T, T][] {
  const sorted = [...sessions].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const pairs: [T, T][] = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      if (qaOverlaps(sorted[i], sorted[j])) pairs.push([sorted[i], sorted[j]]);
    }
  }
  return pairs;
}

/** Whether a start "HH:MM" on this date is taken for a session of this length (the picker's grey). */
export function qaStartTaken(date: MentorDate, time: string, minutes: QaMinutes, taken: readonly Slot[]): boolean {
  return findQaClash({ startsAt: qaStartsAt(date, time), minutes }, taken) !== null;
}

/** What the owner's Q&A picker shows (GET and POST /api/hackathon/elemental/owner-qa). */
export type OwnerQaState = {
  /** Picking is open (before Sat 5 Dec, Bangkok). After it the picker is read-only. */
  open: boolean;
  closesAt: string;
  session: { date: string; time: string; minutes: QaMinutes; startsAt: string } | null;
  /** Every other owner's session, times only, greyed in the picker. No names. */
  taken: { startsAt: string; minutes: number }[];
  /** Staff's Meet link once they've added it. */
  meetUrl: string | null;
  /** The staff member who hosts, once set. */
  host: string | null;
  /** Google Calendar link; the .ics is GET /api/hackathon/elemental/owner-qa/ics. */
  googleCalendarUrl: string | null;
};

/**
 * How a session was saved, when it wasn't by the owner on the owner page:
 * "link" from the org's signed Q&A link (owner-qa-link.ts), "staff" from the
 * admin page. Either one is staff's say-so, so the session shows to students
 * even when the owner's confirmation has the mentor role off (some owners
 * agreed to a Q&A by email, and some orgs never filled the confirmation).
 */
export type QaVia = "link" | "staff";

/** elemental-owners/<org>/_qa.json: public by URL, so nothing private (no Meet link, no host). */
export type OwnerQaRecord = {
  v: 1;
  org: string;
  element: OwnerElement | null;
  startsAt: string;
  minutes: QaMinutes;
  savedAt: string;
  via?: QaVia;
  /** The name students see, from the signed Q&A link, for an org with no confirmation to take it from. */
  name?: string;
};

/** The longest name a Q&A link may carry. */
export const QA_NAME_MAX = 60;

/** A name for students to see: trimmed, single spaces, 1 to 60 characters, no < > or control characters. Else null. */
export function cleanQaName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\s+/g, " ").trim();
  if (!name || name.length > QA_NAME_MAX || /[\u0000-\u001f<>]/.test(name)) return null;
  return name;
}

export function parseOwnerQaRecord(raw: unknown): OwnerQaRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || typeof r.org !== "string" || !ORG_PATTERN.test(r.org) || typeof r.startsAt !== "string" || Number.isNaN(Date.parse(r.startsAt))) return null;
  if (!isQaMinutes(r.minutes) || typeof r.savedAt !== "string") return null;
  const via = r.via === "link" || r.via === "staff" ? r.via : null;
  const name = cleanQaName(r.name);
  return {
    v: 1,
    org: r.org,
    element: isElementKey(r.element) ? r.element : null,
    startsAt: r.startsAt,
    minutes: r.minutes,
    savedAt: r.savedAt,
    ...(via ? { via } : {}),
    ...(name ? { name } : {}),
  };
}

/** "17:00 ถึง 18:00": a start "HH:MM" and its end, for the Q&A link's time buttons. */
export function qaRangeLabel(time: string, minutes: QaMinutes): string {
  const [h, m] = time.split(":").map(Number);
  return `${time} ถึง ${hhmm(h * 60 + m + minutes)}`;
}

/** The staff side of a session, kept at an HMAC-named key (owner-qa-key.ts) and read only by the server. */
export type QaStaffRecord = { host: string; meetUrl: string | null; updatedAt: string };

export function parseQaStaffRecord(raw: unknown): QaStaffRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const host = typeof r.host === "string" ? r.host : "";
  if (typeof r.updatedAt !== "string") return null;
  return { host, meetUrl: normalizeMeetUrl(r.meetUrl), updatedAt: r.updatedAt };
}

export type QaStaffCheck = { ok: true; value: { host: string; meetUrl: string | null } } | { ok: false; error: string };

/** Staff's host name (up to 80 characters, may be empty) and Meet link (https://meet.google.com/..., or empty to clear). */
export function checkQaStaff(value: unknown): QaStaffCheck {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const host = typeof v.host === "string" ? v.host.replace(/\s+/g, " ").trim() : "";
  if (host.length > 80 || /[\u0000-\u001f<>]/.test(host)) return { ok: false, error: "Host name: up to 80 characters, no < or >" };
  const rawUrl = typeof v.meetUrl === "string" ? v.meetUrl.trim() : "";
  if (!rawUrl) return { ok: true, value: { host, meetUrl: null } };
  const meetUrl = normalizeMeetUrl(rawUrl);
  if (!meetUrl) return { ok: false, error: "The Meet link must look like https://meet.google.com/abc-defg-hij" };
  return { ok: true, value: { host, meetUrl } };
}

/** The team ping when an owner picks or moves their session. No email, no names of people. */
export function ownerQaSavedMessage(input: { org: string; element: string | null; startsAt: string; minutes: QaMinutes; moved: boolean; adminUrl: string }): string {
  const who = input.element ? `**${input.org}** (${input.element})` : `**${input.org}**`;
  const what = input.moved ? "moved their Q&A to" : "picked a Q&A:";
  const when = new Date(Date.parse(input.startsAt)).toLocaleString("en-GB", {
    timeZone: "Asia/Bangkok",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
  return `🎙️ ${who} ${what} ${when}, ${input.minutes} min · add a host and Meet link: ${input.adminUrl}`;
}
