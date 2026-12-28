/**
 * The voyage's rules: a team flies loops, and planets are knowledge it uses on the way. Pure, no database,
 * no React. PREVIEW ONLY (/shift-high/voyage, made-up teams). What the real version needs:
 * docs/features/shift-high-voyage.md.
 *
 * Nothing here waits for a mentor. A loop closes on one thing only: what a real person did or said.
 */
import { type Circle, type FindOut, NO_DAY, PLANETS, PLANETS_A_LOOP, type Proof, SHARE_FROM } from "@/lib/content/shift-high/voyage";

import { type SkillId, type SkillLevel, skillsOf } from "@/lib/content/shift-high/voyage-skills";

import { BREAKS } from "./loop";
import { cleanLine } from "./teams";

export const QUESTION_MAX = 60;
export const LINE_MAX = 160;
export const ROLE_MAX = 40;
/** The most people one loop can count: a post in a large group. */
export const PEOPLE_MAX = 99;

/** What a team decides before it flies. */
export type Plan = {
  /** Who leads this loop: one student, or two in a bigger team. */
  captains: string[];
  /** What the team is still guessing. */
  question: string;
  /** Why a wrong guess here would sink the project. Empty in loop 1, which is picked for the team. */
  why: string;
  /** The cheapest way to find out: ask, watch or build. */
  way: FindOut;
  /** One to three of the 7. */
  planets: number[];
  guess: string;
  /** Who they test with: a role, never a name. */
  circle: Circle;
  role: string;
  /** The day, as a Bangkok date: 2027-01-06. Null: not agreed yet. */
  day: string | null;
};

/** What came of it: what they did or told, and what the team thinks now. */
export type Landing = { did: string; think: string; /** How many people it met or heard from. Never who. */ people: number; at: string };
/** Only a mentor gives one, to students it saw do it, and always writes what it saw. */
export type Level = { who: string[]; skill: SkillId; level: SkillLevel; saw: string };
/** A line to the team, a level, or both. */
export type Reply = { mentor: string; text: string; level?: Level; at: string };
export type Loop = Plan & {
  /** Null while the loop is being flown. */
  landing: Landing | null;
  replies: Reply[];
  /** The team has met this person, so its guess about them is fixed: the log compares it with what happened. */
  met: boolean;
  /** The mentor who said the team may go and meet someone new. Null: nobody yet. */
  okBy: string | null;
};
/** Someone the team met before it came to us, and what that showed. */
export type Before = Pick<Plan, "circle" | "role"> & Pick<Landing, "did" | "think">;

export type Voyage = {
  id: string;
  name: string;
  goal: string;
  /** First names only: students are minors. */
  people: string[];
  mentors: string[];
  /** Null: the team starts with us, on our loop 1. */
  before: Before | null;
  /** Oldest first. Only the last may be open. */
  loops: Loop[];
  /** Parked in the black hole, with the team's own line. Null: flying. */
  stuck: string | null;
  /** What time it is for this team. The made-up ones live in different weeks. */
  now: string;
};

const last = <T,>(list: readonly T[]): T | undefined => list[list.length - 1];

export const openLoop = (team: Voyage): Loop | undefined => team.loops.find((loop) => loop.landing === null);
/** The ship's progress, and the only one: loops finished. */
export const finished = (team: Voyage): Loop[] => team.loops.filter((loop) => loop.landing !== null);
/** The number of the loop being flown, or of the next one. */
export const loopNumber = (team: Voyage): number => finished(team).length + 1;

/** In which finished loops a planet was used. Reading about it counts for nothing. */
export const usedIn = (team: Voyage, planet: number): number[] => finished(team).flatMap((loop, i) => (loop.planets.includes(planet) ? [i + 1] : []));

/** Loop 1 is picked for the team, unless it met real people before it came to us. */
export const isGuided = (team: Voyage): boolean => loopNumber(team) === 1 && team.before === null;

/** Keeps what a team already knew. All four lines, or nothing. */
export function startAhead(team: Voyage, before: Before): Voyage {
  const [role, did, think] = [cleanLine(before.role, ROLE_MAX), cleanLine(before.did, LINE_MAX), cleanLine(before.think, LINE_MAX)];
  return before.circle && role && did && think ? { ...team, before: { circle: before.circle, role, did, think } } : team;
}

/** Someone new is met only after the team's mentor says yes to the day. A post is not a meeting. */
export const waitsForOk = (loop: Loop): boolean => loop.landing === null && loop.circle === "work" && loop.day !== null && loop.okBy === null;
export const giveOk = (team: Voyage, mentor: string): Voyage => ({ ...team, loops: team.loops.map((loop) => (waitsForOk(loop) ? { ...loop, okBy: mentor } : loop)) });

/** The people a team has already met, the latest first: the easiest ones to go back to. */
export function peopleMet(team: Voyage): Pick<Plan, "circle" | "role">[] {
  const met = [...(team.before ? [team.before] : []), ...finished(team)].map(({ circle, role }) => ({ circle, role })).reverse();
  return met.filter((one, i) => met.findIndex((other) => other.role === one.role && other.circle === one.circle) === i);
}

/** How many may lead one loop together. */
export const captainsMax = (team: Voyage): number => (team.people.length >= SHARE_FROM ? 2 : 1);

/** The loops a student has led, the one being flown too. */
export const ledBy = (team: Voyage, person: string): number[] => team.loops.flatMap((loop, i) => (loop.captains.includes(person) ? [i + 1] : []));

/** Who has not led a loop yet. */
export const stillToLead = (team: Voyage): string[] => team.people.filter((person) => ledBy(team, person).length === 0);

/** What is missing from a plan. Null: ready to fly. DRAFT */
export function planGap(team: Voyage, plan: Partial<Plan>, at: keyof Plan): string | null {
  switch (at) {
    case "captains": {
      const captains = plan.captains ?? [];
      const fits = captains.length >= 1 && captains.length <= captainsMax(team) && captains.every((person) => team.people.includes(person));
      return fits ? null : "เลือกกัปตันก่อน";
    }
    case "question":
      return cleanLine(plan.question, QUESTION_MAX) ? null : "เขียนคำถาม 1 ข้อก่อน";
    case "why":
      return isGuided(team) || cleanLine(plan.why, LINE_MAX) ? null : "บอกว่าเพราะอะไร";
    case "way":
      return plan.way ? null : "เลือก 1 วิธี";
    case "planets": {
      const count = new Set(plan.planets).size;
      const known = (plan.planets ?? []).every((n) => PLANETS.some((planet) => planet.n === n));
      return known && count >= PLANETS_A_LOOP.min && count <= PLANETS_A_LOOP.max ? null : `เลือกดาว ${PLANETS_A_LOOP.min} ถึง ${PLANETS_A_LOOP.max} ดวง`;
    }
    case "guess":
      return cleanLine(plan.guess, LINE_MAX) ? null : "เดามาก่อน ผิดก็ได้";
    case "circle":
      return plan.circle ? null : "เลือกว่าเขาเป็นคนจากไหน";
    case "role":
      return cleanLine(plan.role, ROLE_MAX) ? null : "บอกว่าเขาเป็นใคร ไม่ต้องใส่ชื่อ";
    case "day":
      return plan.day === null || /^\d{4}-\d{2}-\d{2}$/.test(plan.day ?? "") ? null : "เลือกวัน หรือบอกว่ายังไม่ได้นัด";
  }
}

const PLAN_KEYS: readonly (keyof Plan)[] = ["captains", "question", "why", "way", "planets", "guess", "circle", "role", "day"];

const tidy = (plan: Plan): Plan => ({
  captains: [...new Set(plan.captains)],
  question: cleanLine(plan.question, QUESTION_MAX)!,
  why: cleanLine(plan.why, LINE_MAX) ?? "",
  way: plan.way,
  planets: [...new Set(plan.planets)].sort((a, b) => a - b),
  guess: cleanLine(plan.guess, LINE_MAX)!,
  circle: plan.circle,
  role: cleanLine(plan.role, ROLE_MAX)!,
  day: plan.day,
});

/** Starts a loop, or changes the plan of the one being flown. A plan with a gap changes nothing. */
export function flyLoop(team: Voyage, plan: Plan): Voyage {
  if (PLAN_KEYS.some((key) => planGap(team, plan, key) !== null)) return team;
  const open = openLoop(team);
  const tidied = tidy(plan);
  // A yes was for this person on this day. Another one needs asking again.
  const samePerson = open !== undefined && open.circle === tidied.circle && open.role === tidied.role;
  const okBy = samePerson && open.day === tidied.day ? open.okBy : null;
  const met = samePerson && open.met;
  const next: Loop = { ...tidied, guess: met ? open.guess : tidied.guess, landing: null, replies: open?.replies ?? [], okBy, met };
  return { ...team, loops: [...finished(team), next] };
}

/** The team has been there. From now on its guess stays as it was written. */
export const haveMet = (team: Voyage): Voyage => ({ ...team, loops: team.loops.map((loop) => (loop.landing === null ? { ...loop, met: true } : loop)) });

export type LandingDraft = { proof: Proof | null; people: number; did: string; think: string };
export const isCount = (people: number): boolean => Number.isInteger(people) && people >= 1 && people <= PEOPLE_MAX;
/** A loop may close once the team has the result of what it chose to do, and has said what it thinks now. */
const landingReady = (draft: LandingDraft): boolean =>
  draft.proof === "result" && isCount(draft.people) && cleanLine(draft.did, LINE_MAX) !== null && cleanLine(draft.think, LINE_MAX) !== null;

/** Closes the loop being flown. Without the result of what the team chose to do, it stays open. */
export function closeLoop(team: Voyage, draft: LandingDraft): Voyage {
  const open = openLoop(team);
  if (!open || !landingReady(draft)) return team;
  // It is written after the test, so the team's clock is at least that evening.
  const evening = open.day && `${open.day}T20:00:00+07:00`;
  const now = evening && new Date(evening) > new Date(team.now) ? evening : team.now;
  const landing: Landing = { did: cleanLine(draft.did, LINE_MAX)!, think: cleanLine(draft.think, LINE_MAX)!, people: draft.people, at: now };
  return { ...team, now, stuck: null, loops: [...finished(team), { ...open, met: true, landing }] };
}

export const parkShip = (team: Voyage, line: string): Voyage => ({ ...team, stuck: cleanLine(line, LINE_MAX) ?? team.stuck });
export const leaveHole = (team: Voyage): Voyage => ({ ...team, stuck: null });

/** A finished loop nobody has written about since. The team flies on either way. */
export function waitsForReply(team: Voyage): boolean {
  const loop = last(finished(team));
  return loop !== undefined && !loop.replies.some((reply) => new Date(reply.at) >= new Date(loop.landing!.at));
}

/** The loop a mentor writes about: one that waits for a reply, or else the latest. -1: the team has not flown yet. */
export const loopToAnswer = (team: Voyage): number => (waitsForReply(team) ? finished(team).length : team.loops.length) - 1;

export type LevelDraft = Omit<Level, "skill" | "level"> & { skill: SkillId | null; level: SkillLevel | null };
/** What is missing from a level for something done in this loop. Null: it can be given. */
export function levelGap(team: Voyage, loop: Loop, { who, skill, level, saw }: LevelDraft): "who" | "skill" | "level" | "saw" | null {
  if (!loop.landing || who.length === 0 || !who.every((person) => team.people.includes(person))) return "who";
  if (!skillsOf(loop.planets).some(({ id }) => id === skill)) return "skill";
  if (level === null) return "level";
  return cleanLine(saw, LINE_MAX) ? null : "saw";
}

/** A line to the whole team, a level for something it did, or both. The team flies on either way. */
export function replyTo(team: Voyage, mentor: string, text: string, draft?: LevelDraft): Voyage {
  const line = cleanLine(text, LINE_MAX) ?? "";
  const at = loopToAnswer(team);
  if (at < 0 || (!line && !draft) || (draft && levelGap(team, team.loops[at], draft) !== null)) return team;
  const level = draft && ({ ...draft, who: [...new Set(draft.who)], saw: cleanLine(draft.saw, LINE_MAX)! } as Level);
  const reply: Reply = { mentor, text: line, ...(level && { level }), at: team.now };
  return { ...team, loops: team.loops.map((loop, i) => (i === at ? { ...loop, replies: [...loop.replies, reply] } : loop)) };
}

/** The highest level anyone in the team has in a skill, the latest first, with the mentor who saw it. */
export function levelIn(team: Voyage, skill: SkillId): (Level & { mentor: string }) | null {
  const given = team.loops.flatMap(({ replies }) => replies.flatMap(({ level, mentor }) => (level?.skill === skill ? [{ ...level, mentor }] : [])));
  return given.reduce<(Level & { mentor: string }) | null>((best, one) => (best && best.level > one.level ? best : one), null);
}

/** The last time a planet was used: who the team went to, and what came of it. */
export function lastTimeAt(team: Voyage, planet: number): { role: string; did: string } | null {
  const loop = last(finished(team).filter(({ planets }) => planets.includes(planet)));
  return loop ? { role: loop.role, did: loop.landing!.did } : null;
}

/** Real people met so far, going back to someone counted again. For the team only: teams are never compared. */
export const timesMet = (team: Voyage): number => finished(team).reduce((sum, loop) => sum + loop.landing!.people, team.before ? 1 : 0);

/** The day has passed and nothing came back. */
export const isQuiet = (team: Voyage): boolean => {
  const open = openLoop(team);
  return !!open?.day && team.now.slice(0, 10) > open.day;
};

/** Who a mentor opens first: stuck, then waiting for a yes to meet someone, then quiet, then a finished loop to read. Others are only flying. */
export function mentorList(teams: readonly Voyage[]): { waiting: Voyage[]; flying: Voyage[] } {
  const rank = (team: Voyage) => {
    if (team.stuck) return 0;
    if (team.loops.some(waitsForOk)) return 1;
    if (isQuiet(team)) return 2;
    return waitsForReply(team) ? 3 : 4;
  };
  const sorted = [...teams].sort((a, b) => rank(a) - rank(b));
  return { waiting: sorted.filter((team) => rank(team) < 4), flying: sorted.filter((team) => rank(team) === 4) };
}

/** Class is at 19:00 on Monday, Wednesday and Saturday, outside the breaks. */
const CLASS_DAYS: Readonly<Record<number, string>> = { 1: "จันทร์", 3: "พุธ", 6: "เสาร์" };
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
const dayAfter = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const isOff = (day: string) => BREAKS.some((rest) => day >= rest.from && day <= rest.to);
const hasClass = (day: string) => !isOff(day) && weekday(day) in CLASS_DAYS;

export type DayChoice = { day: string; today: boolean; class: boolean; /** A break: nothing happens that day. */ off: boolean };

/** The week a team picks from, starting today. `now` is a Bangkok clock, so its date is the Bangkok date. */
export function weekFrom(now: string): DayChoice[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = dayAfter(now.slice(0, 10), i);
    return { day, today: i === 0, class: hasClass(day), off: isOff(day) };
  });
}

/** Which class comes after a day, so the team knows by when it has something to show. DRAFT */
export function beforeClass(day: string, now: string): string {
  const started = day === now.slice(0, 10) && Number(now.slice(11, 13)) >= 19;
  if (hasClass(day) && !started) return "ก่อนคลาสคืนนั้น";
  let next = dayAfter(day, 1);
  while (!hasClass(next)) next = dayAfter(next, 1);
  return `ก่อนคลาส${CLASS_DAYS[weekday(next)]}`;
}

const WEEKDAYS = ["อา.", "จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส."];
const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
/** "พ. 6 ม.ค." Written by hand: the server and a phone shorten Thai weekdays differently. */
export function dayName(day: string | null): string {
  if (day === null) return NO_DAY;
  const date = new Date(`${day}T00:00:00Z`);
  return `${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]}`;
}
