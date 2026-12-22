/**
 * Which program someone is in, and what /me shows for it (PS-343). Pure: no database, no React.
 * lib/me/load.ts reads the facts; components/me/MeView.tsx draws the result.
 *
 * All Thai here is DRAFT, for Big to edit in place.
 */

import { offerLines } from "@/components/home/offer";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { RFW } from "@/components/request-for-winners/facts";
import { buildCalendar } from "@/components/request-for-winners/journey";
import { getHomeLead, leadCta } from "@/lib/content/home-lead";
import { GALLERY_HREF } from "@/lib/content/site";
import { bangkokToday, cohortPath, cohortStatus, cohortToday, formatThaiDate, getShiftCohortByName, type ShiftCohort } from "@/lib/content/shift-cohort";
import { stationByN } from "@/lib/content/shift-high";
import { demoDayOver } from "@/lib/hackathon/elemental/home-phase";
import { isMentorRole } from "@/lib/shift-high/progress";
import { LAST_STATION } from "@/lib/shift-high/teams";
import { shiftJoinPath } from "@/lib/shift/joinLink";

// ── What the database said ───────────────────────────────────────────────────

export type HighTeam = {
  name: string;
  station: number;
  boardId: string | null;
  shipSeed: number;
  danger: boolean;
  /** The answer for the station the team is at now. */
  answer: "none" | "pending" | "returned";
  finished: boolean;
};

export type ShiftSeat = {
  /** "SHIFT[3]" */
  cohort: string;
  joinToken: string | null;
  /** The team has confirmed the seat: accepted, paid, or a confirmed alumnus. */
  confirmed: boolean;
  /** They told us they did this round; staff haven't checked yet. */
  claimed?: boolean;
};

export type MeFacts = {
  roles: string[];
  highTeam: HighTeam | null;
  /** Staff put them in SHIFT High. Paid or unpaid makes no difference here. */
  highEnrolled: boolean;
  /** They got the free place through Request for Winners. */
  contestWinner: boolean;
  shift: ShiftSeat[];
  elemental: boolean;
  /** Approved mentor of the hackathon, with a booking calendar. */
  hackathonMentor: boolean;
  /** For mentors: teams waiting for a review, and teams in the black hole. Null when unread. */
  review: { waiting: number; stuck: number } | null;
  /** At least one lookup failed, so "no program" can't be trusted. */
  incomplete: boolean;
};

export const NO_FACTS: MeFacts = {
  roles: [],
  highTeam: null,
  highEnrolled: false,
  contestWinner: false,
  shift: [],
  elemental: false,
  hackathonMentor: false,
  review: null,
  incomplete: false,
};

// ── What the page draws ──────────────────────────────────────────────────────

export type MeLink = { href: string; label: string };

export type MeCard = {
  key: string;
  title: string;
  /** Where they are in it, one line each, most important first. */
  lines: string[];
  action: MeLink;
  links: MeLink[];
  /** The team's ship on its way through the stations. */
  ship?: { seed: number; station: number; of: number };
};

export type MePast = { key: string; name: string; when: string; links: MeLink[] };

export type MeView = {
  main: MeCard;
  /** What the main card is: a program they're in, the next step, or "we couldn't look". */
  kind: "program" | "next" | "unknown";
  /** Other programs they're in now. */
  also: MeCard[];
  past: MePast[];
  incomplete: boolean;
};

const HIGH_TEAM: MeLink = { href: "/shift-high/team", label: "ไปหน้าทีม" };
const HIGH_MAP: MeLink = { href: "/shift-high/map", label: "แผนที่" };
const ELEMENTAL_HOME = "/hackathon/elemental/home";

/** "พ. 23 ธ.ค. 19:00 น.": SHIFT High's next session, or null when none is left or known. */
export function nextHighSession(now: Date): string | null {
  const days = buildCalendar()?.flatMap((week) => week.days) ?? [];
  if (!RFW.sessionTime) return null;
  // A session stays "next" until it has been running for an hour.
  const next = days.find((d) => d.kind === "session" && now.getTime() < Date.parse(`${d.iso}T${RFW.sessionTime}:00+07:00`) + 60 * 60_000);
  return next ? `${formatThaiDate(next.iso)} ${RFW.sessionTime} น.` : null;
}

function teamLines(team: HighTeam): string[] {
  if (team.finished) return [`ผ่านครบ ${LAST_STATION} สถานีแล้ว`];
  const at = `สถานี ${team.station} จาก ${LAST_STATION}`;
  if (team.danger) return [at, "ยานจอดอยู่ที่หลุมดำ พี่ๆ เห็นแล้ว"];
  if (team.answer === "pending") return [at, "ส่งคำตอบแล้ว รอพี่ตรวจ"];
  if (team.answer === "returned") return [at, "พี่ส่งคำตอบกลับมา แก้แล้วส่งใหม่ได้เลย"];
  const question = stationByN(team.station)?.question;
  return [question ? `${at}: ${question}` : at, "ตอบบนไวท์บอร์ดทีม แล้วกดส่งคำตอบ"];
}

function highTeamCard(team: HighTeam, now: Date): MeCard {
  const session = nextHighSession(now);
  return {
    key: "shift-high",
    title: "คุณอยู่ใน SHIFT High",
    lines: [`ทีม ${team.name}`, ...teamLines(team), ...(session ? [`เจอกันครั้งหน้า ${session}`] : [])],
    action: HIGH_TEAM,
    links: [...(team.boardId ? [{ href: `/whiteboard/${team.boardId}`, label: "ไวท์บอร์ดทีม" }] : []), HIGH_MAP],
    ship: { seed: team.shipSeed, station: team.finished ? LAST_STATION : team.station, of: LAST_STATION },
  };
}

function highNoTeamCard(contestWinner: boolean): MeCard {
  return {
    key: "shift-high",
    title: "คุณอยู่ใน SHIFT High",
    lines: [
      ...(contestWinner ? [`เข้าฟรีผ่าน ${RFW.name}`] : []),
      "ขั้นต่อไปคือมีทีม",
      "สร้างทีมใหม่ได้เลย ถ้าเพื่อนมีทีมแล้ว ให้เปิดลิงก์ชวนที่เพื่อนส่งมา",
    ],
    action: { href: HIGH_TEAM.href, label: "สร้างหรือเข้าทีม" },
    links: [HIGH_MAP],
  };
}

function mentorCard(facts: MeFacts): MeCard {
  const { review } = facts;
  const lines = [];
  if (review) {
    lines.push(review.waiting > 0 ? `มี ${review.waiting} ทีมรอให้ตรวจคำตอบ` : "ตอนนี้ไม่มีคำตอบรอตรวจ");
    if (review.stuck > 0) lines.push(`${review.stuck} ทีมอยู่ในหลุมดำ`);
  } else {
    lines.push("ดูคำตอบที่ทีมส่งมา แล้วให้ผ่านหรือส่งกลับพร้อมโน้ต");
  }
  return {
    key: "mentor",
    title: "คุณเป็น mentor ของ SHIFT High",
    lines,
    action: { href: "/shift-high/mentor/teams", label: "ตรวจคำตอบ" },
    links: [
      { href: "/shift-high/mentor", label: "ให้เลเวล" },
      HIGH_MAP,
      ...(facts.roles.includes("admin") ? [{ href: "/admin", label: "หน้าแอดมิน" }] : []),
    ],
  };
}

function shiftCard(cohort: ShiftCohort, seat: ShiftSeat, today: string): MeCard {
  const day = cohortToday(cohort, today);
  const page = { href: cohortPath(cohort), label: "ตารางทั้งรอบ" };
  return {
    key: cohort.name,
    title: seat.confirmed ? `คุณอยู่ใน ${cohort.name}` : `คุณสมัคร ${cohort.name} แล้ว`,
    lines: [
      day ? `วันที่ ${day.day} จาก ${cohort.schedule.length}: ${day.title}` : `เริ่ม ${formatThaiDate(cohort.startDate)}`,
      `เจอกันทุกวัน ${cohort.sessionTime} น. ทาง Discord`,
    ],
    action: seat.joinToken ? { href: shiftJoinPath(seat.joinToken), label: "เข้า Discord ของรุ่น" } : page,
    links: seat.joinToken ? [page] : [],
  };
}

const elementalCard = (): MeCard => ({
  key: "elemental",
  title: `คุณอยู่ใน ${ELEMENTAL.edition} Hackathon`,
  lines: ["ทีม กำหนดการ และสิ่งที่ต้องทำต่อ อยู่ที่หน้าหลักของแฮกกาธอน"],
  action: { href: ELEMENTAL_HOME, label: "ไปหน้าหลักแฮกกาธอน" },
  links: [],
});

const hackathonMentorCard = (): MeCard => ({
  key: "hackathon-mentor",
  title: "คุณเป็น mentor ของแฮกกาธอน",
  lines: ["นัดกับทีม และเวลาที่เปิดให้จอง อยู่ที่หน้า mentor"],
  action: { href: "/hackathon/mentor/dashboard", label: "ไปหน้า mentor" },
  links: [],
});

/** Nothing running: one next step, whatever the site is asking people to join now. */
function nextCard(hasPast: boolean, now: Date): MeCard {
  const lead = getHomeLead(now);
  const offer = offerLines(lead, now);
  const cta = leadCta(lead, "me", "main");
  return {
    key: "next",
    title: hasPast ? "ทำโปรเจกต์ของคุณต่อ" : "บัญชีนี้ยังไม่ได้อยู่ในโปรแกรมไหน",
    // "|" marks the home page's line break.
    lines: [`ตอนนี้เปิดอยู่: ${offer.name.replace("|", "")}`, offer.facts.join(" · ")].filter(Boolean),
    action: { href: cta.href, label: cta.label },
    links: lead.kind === "shift-high" && RFW.winnersPriceBaht === 0 ? [{ href: "/request-for-winners", label: "ชนะการแข่งขันมา เข้าฟรี" }] : [],
  };
}

const unknownCard = (): MeCard => ({
  key: "unknown",
  title: "ตอนนี้เปิดข้อมูลโปรแกรมของคุณไม่ได้",
  lines: ["ลองโหลดหน้านี้ใหม่ หรือเข้าโปรแกรมของคุณจากลิงก์ข้างล่าง"],
  action: { href: "/me", label: "ลองใหม่" },
  links: [
    { href: HIGH_TEAM.href, label: "ทีม SHIFT High" },
    { href: ELEMENTAL_HOME, label: `${ELEMENTAL.edition} Hackathon` },
  ],
});

/** The rounds someone sat in or signed up for, one entry each; a confirmed seat beats a claim. */
function shiftSeats(seats: ShiftSeat[]): { cohort: ShiftCohort; seat: ShiftSeat }[] {
  const byName = new Map<string, ShiftSeat>();
  for (const seat of seats) {
    const seen = byName.get(seat.cohort);
    if (!seen || (seat.confirmed && !seen.confirmed)) byName.set(seat.cohort, seat);
  }
  return [...byName.values()]
    .flatMap((seat) => {
      const cohort = getShiftCohortByName(seat.cohort);
      return cohort ? [{ cohort, seat }] : [];
    })
    .sort((a, b) => b.cohort.round - a.cohort.round);
}

/**
 * The page for these facts. Programs running now come first, in this order: their own SHIFT High
 * team, a SHIFT round, the hackathon, mentoring, SHIFT High without a team, hackathon mentoring.
 */
export function meView(facts: MeFacts, now: Date): MeView {
  const today = bangkokToday(now);
  const seats = shiftSeats(facts.shift);
  const live = seats.filter(({ cohort, seat }) => cohortStatus(cohort, today) !== "done" && !seat.claimed);
  const done = seats.filter(({ cohort, seat }) => cohortStatus(cohort, today) === "done" && (seat.confirmed || seat.claimed));
  const elementalOver = demoDayOver(now);

  const active: MeCard[] = [
    ...(facts.highTeam ? [highTeamCard(facts.highTeam, now)] : []),
    ...live.map(({ cohort, seat }) => shiftCard(cohort, seat, today)),
    ...(facts.elemental && !elementalOver ? [elementalCard()] : []),
    ...(facts.roles.some(isMentorRole) ? [mentorCard(facts)] : []),
    ...(facts.highEnrolled && !facts.highTeam ? [highNoTeamCard(facts.contestWinner)] : []),
    ...(facts.hackathonMentor ? [hackathonMentorCard()] : []),
  ];

  const past: MePast[] = [
    ...(facts.elemental && elementalOver
      ? [
          {
            key: "elemental",
            name: `${ELEMENTAL.edition} Hackathon`,
            when: `จบแล้ว ${formatThaiDate(ELEMENTAL.demoDay.date, false)}`,
            links: [
              { href: "/hackathon/elemental/certificate", label: "เกียรติบัตร" },
              { href: ELEMENTAL_HOME, label: "ทีมและไวท์บอร์ด" },
              { href: GALLERY_HREF, label: "ผลงานทุกทีม" },
            ],
          },
        ]
      : []),
    ...done.map(({ cohort, seat }) => ({
      key: cohort.name,
      name: cohort.name,
      when: seat.confirmed ? `จบแล้ว ${formatThaiDate(cohort.endDate, false)}` : "รอทีมงานยืนยันว่าเคยเรียนรุ่นนี้",
      links: [
        { href: "/whiteboard", label: "ไวท์บอร์ดของคุณ" },
        { href: cohortPath(cohort), label: "หน้ารุ่น" },
      ],
    })),
  ];

  const base = { past, incomplete: facts.incomplete };
  if (active.length > 0) return { ...base, kind: "program", main: active[0], also: active.slice(1) };
  if (facts.incomplete) return { ...base, kind: "unknown", main: unknownCard(), also: [] };
  return { ...base, kind: "next", main: nextCard(past.length > 0, now), also: [] };
}
