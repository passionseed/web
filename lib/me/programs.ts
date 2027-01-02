/**
 * What /me leads with, for whoever signed in (PS-343). Pure: no database, no React.
 * lib/me/load.ts reads the facts; components/me/MeView.tsx draws the result.
 *
 * All Thai here is DRAFT, for Big to edit in place.
 */

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { RFW } from "@/components/request-for-winners/facts";
import { GALLERY_HREF } from "@/lib/content/site";
import { bangkokToday, cohortPath, cohortStatus, cohortToday, formatThaiDate, getShiftCohortByName, type ShiftCohort } from "@/lib/content/shift-cohort";
import { stationByN } from "@/lib/content/shift-high";
import { demoDayOver } from "@/lib/hackathon/elemental/home-phase";
import { isMentorRole } from "@/lib/shift-high/progress";
import { shiftJoinPath } from "@/lib/shift/joinLink";
import type { TcasYear } from "@/lib/tcas/year";

import { highFromTeam, stationHelp, type TeamFacts } from "./high";
import { type MentorFacts, mentorFromTeams } from "./mentor";
import { type ShiftOffer, shiftOffer } from "./offer";
import { type TimeLeft, timeLeft } from "./time";
import { type Help, type HighHome, type MeLink, type MentorHome, NO_THINGS, type Things } from "./types";
import { nextHighSession } from "./when";

// ── What the database said ───────────────────────────────────────────────────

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
  high: TeamFacts | null;
  /** Staff put them in SHIFT High. Paid or unpaid makes no difference here. */
  highEnrolled: boolean;
  /** They got the free place through Request for Winners. */
  contestWinner: boolean;
  /** The round's Discord invite: only for people in the round and its mentors. */
  discord: string | null;
  shift: ShiftSeat[];
  elemental: boolean;
  /** Approved mentor of the hackathon, with a booking calendar. */
  hackathonMentor: boolean;
  /** Teams and answers, for mentors only. Null when unread. */
  mentor: MentorFacts | null;
  things: Things;
  /** From their own answer or a SHIFT application. Null when neither says. */
  tcasYear: TcasYear | null;
  /** At least one lookup failed, so "no program" can't be trusted. */
  incomplete: boolean;
};

export const NO_FACTS: MeFacts = {
  roles: [],
  high: null,
  highEnrolled: false,
  contestWinner: false,
  discord: null,
  shift: [],
  elemental: false,
  hackathonMentor: false,
  mentor: null,
  things: NO_THINGS,
  tcasYear: null,
  incomplete: false,
};

// ── What the page draws ──────────────────────────────────────────────────────

/** A program that runs on a page of its own: what is on today and the way in. */
export type MeCard = { key: string; title: string; lines: string[]; action: MeLink; links: MeLink[] };

export type MePast = { key: string; name: string; when: string; links: MeLink[] };

/** In SHIFT High without a team: they make one right here, and can read the first station meanwhile. */
export type NoTeam = { winner: boolean; session: string | null; discord: string | null; help: Help | null };

export type MeView = {
  /** Whose page this is, by what they most need now. */
  lead: "high" | "mentor" | "no-team" | "card" | "finished" | "explore" | "unknown";
  high: HighHome | null;
  mentor: MentorHome | null;
  noTeam: NoTeam | null;
  /** Other programs running now, most pressing first. With lead "card" the first one leads. */
  cards: MeCard[];
  things: Things;
  past: MePast[];
  incomplete: boolean;
  /** Time before TCAS, or the question that tells us. Null for mentors and staff. */
  time: TimeLeft | null;
  /** The SHIFT round to sign up for. Null when none is open, or when their own program leads. */
  offer: ShiftOffer | null;
};

const ELEMENTAL_HOME = "/hackathon/elemental/home";
const CERTIFICATE_HREF = "/hackathon/elemental/certificate";

function shiftCard(cohort: ShiftCohort, seat: ShiftSeat, today: string): MeCard {
  const day = cohortToday(cohort, today);
  const page = { href: cohortPath(cohort), label: "ตารางทั้งรอบ" };
  return {
    key: cohort.name,
    title: seat.confirmed ? `คุณอยู่ใน ${cohort.name}` : `คุณสมัคร ${cohort.name} แล้ว`,
    lines: [
      day ? `วันที่ ${day.day} จาก ${cohort.schedule.length}: ${day.title}` : `เริ่ม ${formatThaiDate(cohort.startDate)}`,
      ...(day ? [day.detail] : []),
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

/** Mentors' other pages. Shared with the demo. */
export function mentorLinks(roles: readonly string[]): MeLink[] {
  return [{ href: "/shift-high/mentor", label: "ให้เลเวล" }, ...(roles.includes("admin") ? [{ href: "/admin", label: "หน้าแอดมิน" }] : [])];
}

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

function pastPrograms(facts: MeFacts, seats: ReturnType<typeof shiftSeats>, now: Date): MePast[] {
  const today = bangkokToday(now);
  const past: MePast[] = [];
  if (facts.elemental && demoDayOver(now)) {
    past.push({
      key: "elemental",
      name: `${ELEMENTAL.edition} Hackathon`,
      when: `จบแล้ว ${formatThaiDate(ELEMENTAL.demoDay.date, false)}`,
      links: [
        // Its own block above, unless it couldn't be read.
        ...(facts.things.certificates.length === 0 ? [{ href: CERTIFICATE_HREF, label: "เกียรติบัตร" }] : []),
        { href: ELEMENTAL_HOME, label: "ทีมและบอร์ด" },
        { href: GALLERY_HREF, label: "ผลงานทุกทีม" },
      ],
    });
  }
  for (const { cohort, seat } of seats) {
    if (cohortStatus(cohort, today) !== "done" || !(seat.confirmed || seat.claimed)) continue;
    past.push({
      key: cohort.name,
      name: cohort.name,
      when: seat.confirmed ? `จบแล้ว ${formatThaiDate(cohort.endDate, false)}` : "รอทีมงานยืนยันว่าเคยเรียนรุ่นนี้",
      links: [{ href: cohortPath(cohort), label: "หน้ารุ่น" }],
    });
  }
  return past;
}

function liveCards(facts: MeFacts, seats: ReturnType<typeof shiftSeats>, now: Date): MeCard[] {
  const today = bangkokToday(now);
  return [
    ...seats.filter(({ cohort, seat }) => cohortStatus(cohort, today) !== "done" && !seat.claimed).map(({ cohort, seat }) => shiftCard(cohort, seat, today)),
    ...(facts.elemental && !demoDayOver(now) ? [elementalCard()] : []),
  ];
}

function mentorHome(facts: MeFacts, session: string | null, now: Date): MentorHome {
  const links = mentorLinks(facts.roles);
  if (facts.mentor) return mentorFromTeams(facts.mentor, session, links, now);
  return { ...mentorFromTeams({ teams: [], pending: [], discord: facts.discord }, session, links, now), known: false };
}

/** Their own team first, then a round running now, then mentoring, then making a team, then what they keep. */
function leadOf(view: Omit<MeView, "lead" | "offer">, live: number): MeView["lead"] {
  if (view.high) return "high";
  if (live > 0) return "card";
  if (view.mentor) return "mentor";
  if (view.noTeam) return "no-team";
  if (view.cards.length > 0) return "card";
  if (view.past.length > 0) return "finished";
  return view.incomplete ? "unknown" : "explore";
}

export function meView(facts: MeFacts, now: Date): MeView {
  const seats = shiftSeats(facts.shift);
  const session = nextHighSession(now);
  const live = liveCards(facts, seats, now);
  const isMentor = facts.roles.some(isMentorRole);
  const first = stationByN(1);
  const view: Omit<MeView, "lead" | "offer"> = {
    high: facts.high && highFromTeam(facts.high, session, now),
    mentor: isMentor ? mentorHome(facts, session, now) : null,
    noTeam:
      facts.highEnrolled && !facts.high
        ? { winner: facts.contestWinner, session, discord: facts.discord, help: first ? stationHelp(first, null) : null }
        : null,
    cards: [...live, ...(facts.hackathonMentor ? [hackathonMentorCard()] : [])],
    things: facts.things,
    past: pastPrograms(facts, seats, now),
    incomplete: facts.incomplete,
    time: isMentor || facts.hackathonMentor ? null : timeLeft(facts.tcasYear, now),
  };
  const lead = leadOf(view, live.length);
  // Someone who already did a SHIFT round isn't sold another one.
  const invites = lead === "explore" || lead === "unknown" || (lead === "finished" && !view.past.some((p) => getShiftCohortByName(p.key)));
  return { ...view, lead, offer: invites ? shiftOffer(facts.tcasYear, now) : null };
}

/** How SHIFT High is named to someone who came through a contest. */
export const WINNER_LINE = `เข้าฟรีผ่าน ${RFW.name}`;
