import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";
import { addBangkokDays, bangkokDay, bangkokTime, piiKind } from "@/lib/elemental/core";

import type { OwnerElement } from "./owner-link";
import { bookingTimeLabel } from "./owner-mentor";

/**
 * "Your teams" for an Elemental problem owner (Squad 3, 2026-11-30): every
 * team on the island working on the owner's element, what each did in the
 * last two days, the mentor talks it booked with this owner, and whether it
 * has handed in. The owner page shows it live from the opening (Fri 4 Dec)
 * and the digest emails it on 6, 8, 10 and 12 Dec (owner-digest.ts).
 *
 * Owners are adults outside PassionSeed and the students are mostly minors,
 * so this file is the privacy rule, in code (the PR states it for Big):
 *
 * 1. A team shows under its board name only (the name a member typed for the
 *    public board, rude-word checked; hackathon_event_teams.board_name), and
 *    only when staff haven't hidden it from the board and it holds no contact.
 *    Otherwise it is "ทีมปริศนา XXXX", a code hashed from the team's id. Never
 *    the sign-up's team name, the island project name, a nickname or a school.
 * 2. Progress text is only what a team logged with /tester, which the bot
 *    already shows to staff and mentors (the element's mirror thread and the
 *    canvas board): the "tried" and "changed" fields (OWNER_FEED_TEXT_FIELDS).
 *    Never "who" (it describes a person) and never "quote" (another person's
 *    words), never an entry staff removed, never one older than two days.
 * 3. Each text is checked again with the island's PII filter (piiKind, the
 *    same rules the bot refuses with at entry). A text that trips it is
 *    dropped, not trimmed.
 * 4. Check-ins, hand-ins and bookings show as facts only (a day, a yes, a
 *    time). No names, contacts, photos, Discord ids or handles, schools or
 *    booking notes, and no member list or member count.
 * 5. Research consent (the research opt-in) never widens any of this: nothing
 *    here reads it.
 */

/** How far back progress text and check-ins reach: two days. */
export const OWNER_FEED_WINDOW_MS = 48 * 60 * 60 * 1000;

/** The /tester fields an owner may read. "who" and "quote" never leave the server. */
export const OWNER_FEED_TEXT_FIELDS = ["tried", "changed"] as const;

/** Notes shown per team, newest first. */
export const OWNER_FEED_NOTES_PER_TEAM = 3;

/** Longest progress text shown (the bot caps entries at 200 characters). */
const MAX_TEXT = 200;
/** Longest board name shown. */
const MAX_NAME = 40;

/** The hand-in deadline: Thu 10 Dec 18:00 Bangkok (facts.ts, kind "due"). */
export function handinDue(): { day: string; time: string } {
  // The last "due" slot: the first one is sign-up closing.
  const slot = ELEMENTAL.schedule.filter((s) => s.kind === "due" && s.en === "Hand-in").pop();
  return { day: slot?.date ?? "2026-12-10", time: slot?.time ?? "18:00" };
}

/** The opening: Fri 4 Dec 19:00 Bangkok (facts.ts, kind "open"). Before it, the section waits. */
export function feedOpensAt(): Date {
  const slot = ELEMENTAL.schedule.find((s) => s.kind === "open");
  return new Date(`${slot?.date ?? ELEMENTAL.startDate}T${slot?.time ?? "19:00"}:00+07:00`);
}

// ---------------------------------------------------------------------------
// Inputs (lib/supabase/elemental-owner-feed.ts reads them)
// ---------------------------------------------------------------------------

/** One /tester entry staff haven't removed. Only the shareable fields are ever read. */
export type FeedTesterInput = { at: string; tried: string | null; changed: string | null };

export type FeedBooking = { slot: string; status: "pending" | "confirmed" };

export type FeedTeamInput = {
  /** elemental_teams.id. Used as a React key and for the placeholder code, never shown. */
  id: string;
  /** hackathon_event_teams.id, when the team came from a web sign-up. */
  hackathonTeamId: string | null;
  boardName: string | null;
  boardHidden: boolean;
  /** Bangkok days with a /checkin or a member's edit on the team board. */
  checkinDays: string[];
  testers: FeedTesterInput[];
  /** This owner's mentor talks booked by the team. */
  bookings: FeedBooking[];
  handedIn: boolean;
};

export type FeedInput = {
  element: OwnerElement;
  teams: FeedTeamInput[];
  /** This owner's bookings that no team in the list could be matched to. */
  unmatchedBookings: number;
  now: Date;
};

// ---------------------------------------------------------------------------
// Output (the page and the digest render it)
// ---------------------------------------------------------------------------

export type FeedNote = { at: string; tried: string | null; changed: string | null };

export type FeedTeam = {
  id: string;
  label: string;
  /** False when the label is the "ทีมปริศนา" placeholder. */
  named: boolean;
  checkedInToday: boolean;
  checkedInYesterday: boolean;
  /** Tester entries in the window, counting ones whose text was held back. */
  testers: number;
  notes: FeedNote[];
  bookings: FeedBooking[];
  handedIn: boolean;
  activeToday: boolean;
  active: boolean;
};

export type OwnerFeed = {
  element: OwnerElement;
  today: string;
  teams: FeedTeam[];
  total: number;
  activeToday: number;
  /** Teams with a check-in, a tester entry or a hand-in in the last two days. */
  active: number;
  unmatchedBookings: number;
};

// ---------------------------------------------------------------------------
// Privacy helpers
// ---------------------------------------------------------------------------

/** Letters for the placeholder code: no 0/O or 1/I/L, so it reads aloud cleanly. */
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/**
 * "ทีมปริศนา 7KQ2": the neutral name of a team with no board name. The code is
 * hashed (FNV-1a) from the team's board key, so it holds nothing a student
 * typed and is the same everywhere. Same algorithm as the lobby's
 * placeholderName (PR #454), so a team reads the same on both.
 */
export function placeholderName(key: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += CODE_ALPHABET[h % CODE_ALPHABET.length];
    h = Math.floor(h / CODE_ALPHABET.length);
  }
  return `ทีมปริศนา ${code}`;
}

/** The team's board key, as lib/hackathon/elemental/team-style-board.ts boardKey makes it ("e" for an island-only team). */
export function feedTeamKey(team: Pick<FeedTeamInput, "id" | "hackathonTeamId">): string {
  const hex = (id: string) => id.replace(/-/g, "").slice(0, 10).toLowerCase();
  return team.hackathonTeamId ? `t${hex(team.hackathonTeamId)}` : `e${hex(team.id)}`;
}

/** Collapses whitespace and strips control characters. */
function tidy(text: string): string {
  return text.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
}

/** The text an owner may read, or null when it's empty, too long or holds a contact. */
export function safeProgressText(text: string | null | undefined): string | null {
  if (typeof text !== "string") return null;
  const clean = tidy(text);
  if (!clean || clean.length > MAX_TEXT || piiKind(clean)) return null;
  return clean;
}

/** The board name when it may show, else the placeholder. */
export function ownerTeamLabel(team: Pick<FeedTeamInput, "id" | "hackathonTeamId" | "boardName" | "boardHidden">): { label: string; named: boolean } {
  const name = team.boardName && !team.boardHidden ? tidy(team.boardName) : "";
  if (name && name.length <= MAX_NAME && !piiKind(name)) return { label: name, named: true };
  return { label: placeholderName(feedTeamKey(team)), named: false };
}

// ---------------------------------------------------------------------------
// The feed
// ---------------------------------------------------------------------------

export function buildOwnerFeed(input: FeedInput): OwnerFeed {
  const today = bangkokDay(input.now);
  const yesterday = addBangkokDays(today, -1);
  const since = input.now.getTime() - OWNER_FEED_WINDOW_MS;

  const teams = input.teams.map((t): FeedTeam => {
    const recent = t.testers
      .filter((e) => {
        const at = Date.parse(e.at);
        return Number.isFinite(at) && at >= since && at <= input.now.getTime();
      })
      .sort((a, b) => b.at.localeCompare(a.at));
    const notes = recent
      .map((e) => ({ at: e.at, tried: safeProgressText(e.tried), changed: safeProgressText(e.changed) }))
      .filter((n) => n.tried || n.changed)
      .slice(0, OWNER_FEED_NOTES_PER_TEAM);
    // Checked in as the nightly card counts it: a /checkin or board edit (checkinDays), or a /tester entry that day.
    const testedToday = recent.some((e) => bangkokDay(new Date(e.at)) === today);
    const testedYesterday = recent.some((e) => bangkokDay(new Date(e.at)) === yesterday);
    const checkedInToday = t.checkinDays.includes(today) || testedToday;
    const checkedInYesterday = t.checkinDays.includes(yesterday) || testedYesterday;
    const { label, named } = ownerTeamLabel(t);
    return {
      id: t.id,
      label,
      named,
      checkedInToday,
      checkedInYesterday,
      testers: recent.length,
      notes,
      bookings: [...t.bookings].sort((a, b) => a.slot.localeCompare(b.slot)),
      handedIn: t.handedIn,
      activeToday: checkedInToday || testedToday,
      active: checkedInToday || checkedInYesterday || recent.length > 0 || t.handedIn,
    };
  });

  // Active today first, then active in the window, then the rest; by name inside each group.
  const rank = (t: FeedTeam) => (t.activeToday ? 0 : t.active ? 1 : 2);
  teams.sort((a, b) => rank(a) - rank(b) || Number(b.named) - Number(a.named) || a.label.localeCompare(b.label, "th"));

  return {
    element: input.element,
    today,
    teams,
    total: teams.length,
    activeToday: teams.filter((t) => t.activeToday).length,
    active: teams.filter((t) => t.active).length,
    unmatchedBookings: input.unmatchedBookings,
  };
}

// ---------------------------------------------------------------------------
// Copy, shared by the page and the digest
// ---------------------------------------------------------------------------

export function elementTh(element: OwnerElement): string {
  return ELEMENTAL.elements.find((e) => e.key === element)?.th ?? element;
}

/** The owner's one line on the page: teams active today out of all. */
export function ownerFeedHeadline(feed: Pick<OwnerFeed, "total" | "activeToday">): string {
  if (feed.total === 0) return "ยังไม่มีทีมที่ทำโจทย์ธาตุนี้";
  return `วันนี้ ${feed.activeToday} จาก ${feed.total} ทีมมีความเคลื่อนไหว`;
}

/** The digest's line: teams that moved in the last two days, out of all. */
export function ownerDigestHeadline(feed: Pick<OwnerFeed, "total" | "active">): string {
  if (feed.total === 0) return "ยังไม่มีทีมที่ทำโจทย์ธาตุนี้";
  return `ใน 2 วันที่ผ่านมา ${feed.active} จาก ${feed.total} ทีมมีความคืบหน้า`;
}

/** "ส่งงานภายใน พฤ. 10 ธ.ค. 18:00". */
export function handinDueLabel(): string {
  const due = handinDue();
  return `ส่งงานภายใน ${formatThaiDate(due.day)} ${due.time}`;
}

function checkinText(team: FeedTeam): string {
  if (team.checkedInToday) return "เช็กอินวันนี้";
  if (team.checkedInYesterday) return "เช็กอินเมื่อวาน";
  return "ยังไม่เช็กอินใน 2 วันที่ผ่านมา";
}

/** One team's status line: check-in, tester count, hand-in. */
export function teamStatusLine(team: FeedTeam): string {
  return [
    checkinText(team),
    team.testers > 0 ? `ทดสอบกับคนจริง ${team.testers} ครั้ง` : null,
    team.handedIn ? "ส่งงานแล้ว" : "ยังไม่ส่งงาน",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "ส. 5 ธ.ค. 20:14", Bangkok time, the same on the server and in an email. */
export function feedTimeLabel(iso: string): string {
  const at = new Date(iso);
  return `${formatThaiDate(bangkokDay(at))} ${bangkokTime(at)}`;
}

export const NOTE_TRIED = "สิ่งที่ลอง";
export const NOTE_CHANGED = "สิ่งที่ปรับ";

/** "อ. 8 ธ.ค. 14:30 ยืนยันแล้ว". */
export function bookingLine(b: FeedBooking): string {
  return `${bookingTimeLabel(b.slot)} ${b.status === "confirmed" ? "ยืนยันแล้ว" : "รอคุณรับ"}`;
}

export function unmatchedBookingsLine(n: number): string | null {
  return n > 0 ? `อีก ${n} นัดเป็นของทีมนอกรายการนี้ ดูเวลาได้ที่หัวข้อเลือกเวลา Q&A` : null;
}

export const FEED_PRIVACY_LINE = "ความคืบหน้าแสดงเฉพาะ 2 วันล่าสุด ไม่แสดงชื่อ ช่องทางติดต่อ หรือโรงเรียนของนักเรียน";
