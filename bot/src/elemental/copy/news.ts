import { escapeMarkdown } from "discord.js";

import { ELEMENT_LABELS, addBangkokDays, type BangkokDay, type ElementKey } from "../../../../lib/elemental/core/index";
import { mentorDayLabel } from "../../../../lib/elemental/core/mentor";
import { oneLine, slotLabel } from "../legend";
import { DEMO_DAY, ISLAND_WEB_URL } from "./schedule";

/**
 * The news digest (HAC-120, ELEMENTAL_NEWS_DIGEST): ONE post a night in news
 * instead of the nightly caption plus one bell per team. It says where teams
 * stand, folds in the teams whose first real tester was logged since the
 * last post, and ends with one next step: what to do, where, by when.
 *
 * DRAFT for Big: every Thai line waits for a native review ([TH-REVIEW]).
 * No em dashes, no hype, no names of people. Project names appear exactly as
 * the bell and the campfire legend already show them.
 */

/** Copied from facts.ts ELEMENTAL.schedule (the bot cannot import facts.ts); news.test.ts holds them equal. */
export const HANDIN = { day: "2026-12-10", time: "18:30" } as const;
export const JUDGING_DAY = "2026-12-11";
export const DEMO_DAY_DATE = "2026-12-12";

/** At most this many new teams are named in one digest; the rest are counted. */
export const FIRSTS_SHOWN = 10;
/** A project name in the digest is cut to this many characters. */
export const FIRST_NAME_MAX = 40;

/** One team whose first real tester was logged since the last post. */
export interface FirstFacts {
  slot: number;
  element: ElementKey;
  projectName: string;
}

/** The numbers the digest shows (elemental_bot_totals plus the island's plots). */
export interface DigestStats {
  /** Bangkok day of the digest, "YYYY-MM-DD". */
  day: string;
  teamsTotal: number;
  /** Live teams with their first real tester logged (the lit lanterns). */
  withTester: number;
  checkedIn: number;
  /** Teams with all 7 board columns written. */
  fullBoards: number;
  levels: Partial<Record<ElementKey, number>>;
}

export type NextStepKind = "tester" | "board" | "handin_tomorrow" | "after_handin";

/** Days from `day` to `to` (both Bangkok "YYYY-MM-DD"); 0 on the same day. */
export function daysUntil(day: string, to: string): number {
  let n = 0;
  let d = day;
  while (d < to && n < 60) {
    d = addBangkokDays(d as BangkokDay, 1);
    n += 1;
  }
  return n;
}

/**
 * The one step most teams need next, from the numbers (Big's brief: one clear
 * next step per post). Most teams have no real tester yet: that comes first.
 * Then a full board. The night before the hand-in, the hand-in; after it, what
 * comes next.
 */
export function nextStepKind(s: Pick<DigestStats, "day" | "teamsTotal" | "withTester" | "fullBoards">): NextStepKind {
  if (s.day >= HANDIN.day) return "after_handin";
  if (addBangkokDays(s.day as BangkokDay, 1) === HANDIN.day) return "handin_tomorrow";
  if (s.teamsTotal > 0 && s.withTester * 2 < s.teamsTotal) return "tester";
  if (s.teamsTotal > 0 && s.fullBoards * 2 < s.teamsTotal) return "board";
  return "tester";
}

function label(element: ElementKey): string {
  return ELEMENT_LABELS[element].th;
}

function firstLine(f: FirstFacts): string {
  const name = escapeMarkdown([...oneLine(f.projectName)].slice(0, FIRST_NAME_MAX).join("")) || "-";
  return `${slotLabel(f.slot)} · ${label(f.element)} · ${name}`;
}

export const NEWS = {
  // [TH-REVIEW] header: "Tonight's summary, Mon 7 Dec".
  head: (day: string) => `**สรุปคืนนี้ ${mentorDayLabel(day)}**`,
  // [TH-REVIEW] "Teams with a real person who tried their work: {n} of {total}".
  withTester: (n: number, total: number) => `ทีมที่มีคนจริงมาลองใช้แล้ว ${n} จาก ${total} ทีม`,
  // [TH-REVIEW] "New tonight:" then one line per team, "07 · ไฟ · project" as the bell wrote it.
  firstsHead: "ทีมที่เพิ่งได้คนจริงมาลองใช้คนแรก:",
  // [TH-REVIEW] "and {n} more teams".
  firstsMore: (n: number) => `และอีก ${n} ทีม`,
  // [TH-REVIEW] "Teams that checked in today: {n} of {total}".
  checkedIn: (n: number, total: number) => `ทีมที่เช็กอินวันนี้ ${n} จาก ${total} ทีม`,
  // [TH-REVIEW] "Teams with all 7 board columns written: {n} of {total}".
  fullBoards: (n: number, total: number) => `ทีมที่เขียนบอร์ดครบ 7 ช่องแล้ว ${n} จาก ${total} ทีม`,
  // [TH-REVIEW] "Board columns written so far: Water 12 · ...".
  levels: (levels: Partial<Record<ElementKey, number>>) =>
    `ช่องบนบอร์ดที่เขียนแล้ว: ${(Object.keys(ELEMENT_LABELS) as ElementKey[]).map((e) => `${label(e)} ${levels[e] ?? 0}`).join(" · ")}`,

  // The one next step. Each says what to do, where, and by when.
  step: {
    // [TH-REVIEW] "Next, tonight: get one real person (not a teammate) to try your work or hear your idea,
    // then log it with /tester in your team channel, before midnight."
    tester: "**ทำต่อคืนนี้:** หาคนจริง 1 คน (ไม่ใช่คนในทีม) มาลองใช้หรือฟังไอเดีย แล้วบันทึกด้วย /tester ในห้องทีม ก่อนเที่ยงคืน",
    // [TH-REVIEW] "Next, tonight: write the next empty column on your team board (open it from the pinned
    // **ไวท์บอร์ดของทีม** message in your team channel, as the team welcome says), before midnight."
    board: "**ทำต่อคืนนี้:** เขียนช่องถัดไปที่ยังว่างบนบอร์ดของทีม (เปิดจากข้อความ **ไวท์บอร์ดของทีม** ที่ปักหมุดไว้ในห้องทีม) ก่อนเที่ยงคืน",
    // [TH-REVIEW] "Next: hand-in closes tomorrow, Thu 10 Dec at 18:00. Tonight, check every column on your team board is written."
    handin_tomorrow: `**ทำต่อ:** ปิดส่งผลงานพรุ่งนี้ ${mentorDayLabel(HANDIN.day)} ${HANDIN.time} คืนนี้เช็กว่าบอร์ดของทีมเขียนครบทุกช่องหรือยัง`,
    // [TH-REVIEW] "Hand-in has closed. Judges review on Fri 11 Dec. Demo Day: Sat 12 Dec 13:00 at the CSII building, Chula (invited teams)."
    after_handin: `ปิดส่งผลงานแล้ว กรรมการตรวจผลงาน ${mentorDayLabel(JUDGING_DAY)}\nDemo Day ${mentorDayLabel(DEMO_DAY_DATE)} ${DEMO_DAY.from} ที่${DEMO_DAY.venueTh} (ทีมที่ได้รับเชิญ)`,
  } as Record<NextStepKind, string>,
  // [TH-REVIEW] "Hand-in: Thu 10 Dec 18:00 (3 days left)" / "(today)".
  countdown: (day: string) => {
    const n = daysUntil(day, HANDIN.day);
    return `ส่งผลงาน ${mentorDayLabel(HANDIN.day)} ${HANDIN.time} (${n === 0 ? "วันนี้" : `อีก ${n} วัน`})`;
  },
  // [TH-REVIEW] "See the whole island on the web".
  island: `ดูเกาะทั้งเกาะบนเว็บ: <${ISLAND_WEB_URL}>`,

  /** The whole digest. `firsts` are the teams this post announces (claimed as their bell). */
  digest(s: DigestStats, firsts: readonly FirstFacts[]): string {
    // The step comes right under the header, so it shows on a phone before the numbers (Neon review).
    const kind = nextStepKind(s);
    const lines = [NEWS.head(s.day), NEWS.step[kind]];
    // The countdown only where the step does not already carry the hand-in time.
    if (kind === "tester" || kind === "board") lines.push(NEWS.countdown(s.day));
    lines.push("", NEWS.withTester(s.withTester, s.teamsTotal));
    if (firsts.length) {
      lines.push(NEWS.firstsHead, ...firsts.slice(0, FIRSTS_SHOWN).map((f) => `• ${firstLine(f)}`));
      if (firsts.length > FIRSTS_SHOWN) lines.push(NEWS.firstsMore(firsts.length - FIRSTS_SHOWN));
    }
    lines.push(NEWS.checkedIn(s.checkedIn, s.teamsTotal), NEWS.fullBoards(s.fullBoards, s.teamsTotal), NEWS.levels(s.levels), NEWS.island);
    return lines.join("\n");
  },
} as const;
