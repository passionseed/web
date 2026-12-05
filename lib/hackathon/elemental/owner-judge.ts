import { isElementKey } from "@/lib/elemental/core/elements";

import type { OwnerElement } from "./owner-link";
import type { QaVia } from "./owner-qa";

/**
 * A judge's online judging slot on Fri 11 Dec (Big, 2026-12-03): one hour,
 * starting on the hour from 09:00 to 20:00 Bangkok, in the same Google Meet
 * room as the owner Q&As. Judges of the same element share a slot (two Earth
 * judges at 14:00 is fine); different elements can't overlap, because there
 * is one room and one staff host.
 *
 * Pure: shared by the route, the page and the tests. Storage is in
 * owner-judge-store.ts.
 */

export const JUDGE_DATE = "2026-12-11";
export const JUDGE_MINUTES = 60;
export const JUDGE_STARTS: readonly string[] = Array.from({ length: 12 }, (_, i) => `${String(9 + i).padStart(2, "0")}:00`);

/** elemental-owners/<org>/_judge.json: public by URL, so only the time (no Meet link, no names). */
export type JudgeRecord = { v: 1; org: string; element: OwnerElement | null; startsAt: string; minutes: typeof JUDGE_MINUTES; savedAt: string; via: QaVia };

const ORG_PATTERN = /^[a-z0-9][a-z0-9-]{1,47}$/;

export function parseJudgeRecord(raw: unknown): JudgeRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || typeof r.org !== "string" || !ORG_PATTERN.test(r.org)) return null;
  if (typeof r.startsAt !== "string" || Number.isNaN(Date.parse(r.startsAt)) || r.minutes !== JUDGE_MINUTES || typeof r.savedAt !== "string") return null;
  const via: QaVia = r.via === "staff" ? "staff" : "link";
  return { v: 1, org: r.org, element: isElementKey(r.element) ? r.element : null, startsAt: r.startsAt, minutes: JUDGE_MINUTES, savedAt: r.savedAt, via };
}

export function judgeStartsAt(time: string): string {
  return `${JUDGE_DATE}T${time}:00+07:00`;
}

export type JudgePickCheck = { ok: true; value: { time: string; startsAt: string } } | { ok: false; error: string };

/** Checks { time } from the page or the staff script. Errors are Thai, shown as is. */
export function checkJudgePick(value: unknown): JudgePickCheck {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  if (typeof v.time !== "string" || !JUDGE_STARTS.includes(v.time)) return { ok: false, error: "เลือกเวลาเริ่มทุกต้นชั่วโมง 09:00 ถึง 20:00" };
  return { ok: true, value: { time: v.time, startsAt: judgeStartsAt(v.time) } };
}

type Slot = { startsAt: string; element: string | null };

function overlaps(a: string, b: string): boolean {
  const as = Date.parse(a);
  const bs = Date.parse(b);
  return as < bs + JUDGE_MINUTES * 60_000 && bs < as + JUDGE_MINUTES * 60_000;
}

/** The first other element's slot this one would overlap, or null. A slot with no element clashes with everything. */
export function findJudgeClash<T extends Slot>(candidate: Slot, others: readonly T[]): T | null {
  return others.find((o) => (candidate.element === null || o.element !== candidate.element) && overlaps(candidate.startsAt, o.startsAt)) ?? null;
}

/** The team ping when a judge picks or moves their slot. No names of people. */
export function judgeSavedMessage(input: { org: string; element: string | null; startsAt: string; moved: boolean }): string {
  const who = input.element ? `**${input.org}** (${input.element})` : `**${input.org}**`;
  const when = new Date(Date.parse(input.startsAt)).toLocaleString("en-GB", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return `⚖️ ${who} ${input.moved ? "moved their judging slot to" : "picked a judging slot:"} ${when}, ${JUDGE_MINUTES} min`;
}
