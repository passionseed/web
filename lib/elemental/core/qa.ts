import { ELEMENT_KEYS, isElementKey, type ElementKey } from "./elements";
import { mentorClockLabel, mentorDayLabel, mentorDayOf } from "./mentor";

/**
 * Problem owners' group Q&A sessions (Big, 2026-12-01). Each owner with the
 * mentor role picks ONE session on 6 to 9 Dec, 30 or 60 minutes. Many teams
 * join together on a Google Meet that a staff member hosts and admits people
 * to from the waiting room. Nobody books.
 *
 * Pure and shared by the web (owner page, admin, the student mentors page,
 * the bot feed route) and the bot (bot/src/elemental/features/ownerqa.ts), so
 * both read a session and its timing the same way. No '@/' imports: the bot
 * ships this folder as it is.
 */

export const QA_MINUTES = [30, 60] as const;
export type QaMinutes = (typeof QA_MINUTES)[number];

/** The Meet link shows (web) and goes out (Discord) this long before the start. */
export const QA_LINK_LEAD_MS = 10 * 60_000;

/**
 * With ELEMENTAL_QA_STUDENT_REMINDER on in a server, the bot sends the Meet
 * link this long before the start instead (bot features/ownerqa.ts), with the
 * speaker's poster. The web page still shows the link from QA_LINK_LEAD_MS.
 */
export const QA_REMINDER_LEAD_MS = 5 * 60_000;

/** The day's list goes to the element's team channels at this Bangkok time. */
export const QA_DAY_POST_AT = "09:00";

/** A session as students and the bot see it: who, which element, when. Never a contact or a person. */
export interface QaSession {
  org: string;
  /** The org's credit name, as the owner typed it on their confirmation. */
  name: string;
  element: ElementKey | null;
  /** ISO instant of the start. */
  startsAt: string;
  minutes: QaMinutes;
}

/** What the bot's feed adds: the staff's Meet link, once they've pasted it. */
export interface QaFeedSession extends QaSession {
  meetUrl: string | null;
  /**
   * The speaker's published poster sheet, a path on the web's own site
   * ("/hackathon/poster/elemental/qa/sheets/qa-<org>.webp"). The bot resolves
   * it against the feed's origin, so it never fetches another host. Absent
   * when the org has no poster.
   */
  posterPath?: string;
}

export function isQaMinutes(value: unknown): value is QaMinutes {
  return value === 30 || value === 60;
}

export function qaStartMs(s: Pick<QaSession, "startsAt">): number {
  return Date.parse(s.startsAt);
}

export function qaEndMs(s: Pick<QaSession, "startsAt" | "minutes">): number {
  return Date.parse(s.startsAt) + s.minutes * 60_000;
}

/** Whether the Meet link may show now: from 10 minutes before the start until the end. */
export function qaLinkOpen(s: Pick<QaSession, "startsAt" | "minutes">, now: number): boolean {
  return now >= qaStartMs(s) - QA_LINK_LEAD_MS && now < qaEndMs(s);
}

/** The session's Bangkok day, "YYYY-MM-DD". */
export function qaDay(s: Pick<QaSession, "startsAt">): string {
  return mentorDayOf(s.startsAt);
}

/** "14:30 ถึง 15:30", Bangkok time. */
export function qaClockLabel(s: Pick<QaSession, "startsAt" | "minutes">): string {
  const end = new Date(qaEndMs(s)).toISOString();
  return `${mentorClockLabel(s.startsAt)} ถึง ${mentorClockLabel(end)}`;
}

/** "อา. 6 ธ.ค. 14:30 ถึง 15:30", the same on every server and phone. */
export function qaTimeLabel(s: Pick<QaSession, "startsAt" | "minutes">): string {
  return `${mentorDayLabel(qaDay(s))} ${qaClockLabel(s)}`;
}

/** "30 นาที" or "1 ชั่วโมง". */
export function qaLengthLabel(minutes: QaMinutes): string {
  return minutes === 60 ? "1 ชั่วโมง" : "30 นาที";
}

/** The element's sessions first (in time order), then everyone else's in time order. */
export function sortQaForElement<T extends Pick<QaSession, "startsAt" | "element">>(sessions: readonly T[], element: ElementKey | null): T[] {
  const mine = (s: T) => (element && s.element === element ? 0 : 1);
  return [...sessions].sort((a, b) => mine(a) - mine(b) || a.startsAt.localeCompare(b.startsAt));
}

const MEET_PATH = /^\/[A-Za-z0-9][A-Za-z0-9_-]{2,99}$/;

/**
 * A Google Meet link staff paste, cleaned to https://meet.google.com/<code>
 * (any ?authuser= or #fragment dropped), or null when it isn't one.
 */
export function normalizeMeetUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw || raw.length > 300) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.hostname !== "meet.google.com" || url.username || url.password || url.port) return null;
  if (!MEET_PATH.test(url.pathname)) return null;
  return `https://meet.google.com${url.pathname}`;
}

const POSTER_PATH = /^\/hackathon\/poster\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/[a-z0-9-]+\.(?:webp|png|jpg)$/;

/** A poster path from the feed, or null when it isn't a plain path under /hackathon/poster/. */
export function normalizeQaPosterPath(value: unknown): string | null {
  return typeof value === "string" && value.length <= 200 && POSTER_PATH.test(value) ? value : null;
}

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

const ORG = /^[a-z0-9][a-z0-9-]{1,47}$/;

/** One session from the web's feed, or null when any part is off. */
export function parseQaFeedSession(raw: unknown): QaFeedSession | null {
  const r = obj(raw);
  if (typeof r.org !== "string" || !ORG.test(r.org)) return null;
  if (typeof r.startsAt !== "string" || Number.isNaN(Date.parse(r.startsAt)) || !isQaMinutes(r.minutes)) return null;
  const name = typeof r.name === "string" && r.name.trim() ? r.name.trim().slice(0, 120) : r.org;
  const posterPath = normalizeQaPosterPath(r.posterPath);
  return {
    org: r.org,
    name,
    element: isElementKey(r.element) ? r.element : null,
    startsAt: new Date(Date.parse(r.startsAt)).toISOString(),
    minutes: r.minutes,
    meetUrl: normalizeMeetUrl(r.meetUrl),
    ...(posterPath ? { posterPath } : {}),
  };
}

/** The feed's sessions ({ sessions: [...] }), bad entries dropped, in time order. */
export function parseQaFeed(raw: unknown): QaFeedSession[] {
  const list = obj(raw).sessions;
  if (!Array.isArray(list)) return [];
  return list
    .map(parseQaFeedSession)
    .filter((s): s is QaFeedSession => s !== null)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/** Sessions grouped by element, in ELEMENT_KEYS order; sessions with no element are left out. */
export function qaByElement<T extends Pick<QaSession, "element">>(sessions: readonly T[]): Map<ElementKey, T[]> {
  const out = new Map<ElementKey, T[]>();
  for (const key of ELEMENT_KEYS) {
    const list = sessions.filter((s) => s.element === key);
    if (list.length) out.set(key, list);
  }
  return out;
}
