/**
 * A SHIFT High student's home, from what we have. Pure: no database, no React.
 *
 * `highFromTeam` runs on today's tables (12 stations, answers, a mentor's review note).
 * `highFromLoop` runs on the loop model (7 stops, four-line notes, talks, building blocks), which has
 * no tables yet, so only /me/demo uses it. Once docs/features/shift-high-loop.md is built, the real
 * page switches to it and `highFromTeam` goes.
 *
 * All Thai here is DRAFT, for Big to edit in place.
 */

import { blockById } from "@/lib/content/shift-high/blocks";
import { skillById, stationByN } from "@/lib/content/shift-high";
import { STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { STOPS } from "@/lib/content/shift-high/stops";
import type { Station } from "@/lib/content/shift-high/types";
import { focusOf, lastNote, lastSend, LAST_STOP, type LoopTeam, nextStep, openSlots, poorReaction, type Slot, slotLabel } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { stopCoachPrompt } from "@/lib/shift-high/stopCoach";
import { teamNow } from "@/lib/shift-high/teamPage";
import { finished, LAST_STATION, latestAnswer, type Submission, type Team } from "@/lib/shift-high/teams";

import type { Help, HighHome, Lately, MeLink, Person, Talk, Week } from "./types";
import { ago } from "./when";

const TEAM_PAGE: MeLink = { href: "/shift-high/team", label: "หน้าทีม" };
const FINISHED_TASK = "เอาไปเล่าให้คนจริงฟังต่อได้เลย";
const LATELY_MAX = 4;
const LATELY_DAYS = 14;

// ── Today's tables ───────────────────────────────────────────────────────────

export type TeamFacts = {
  team: Team;
  shipSeed: number;
  viewerId: string;
  people: (Person & { joinedAt: string })[];
  /** Newest first. */
  answers: Submission[];
  /** Where on the board the answer that was sent back sits. */
  sentBackElement: string | null;
  /** When each person last changed the team's board. */
  boardEdits: { userId: string; at: string }[];
  discord: string | null;
};

export function highFromTeam(facts: TeamFacts, session: string | null, now: Date): HighHome {
  const { team, people, answers } = facts;
  const state = teamNow(team, people.length, answers);
  const station = stationByN(state.target);
  const done = finished(team, latestAnswer(answers));
  const review = answers.find((a) => a.note && a.status !== "withdrawn");
  return {
    team: team.name,
    goal: team.project,
    people: people.map(({ id, name, avatarUrl }) => ({ id, name, avatarUrl })),
    ship: { seed: facts.shipSeed, stop: team.station, of: LAST_STATION, finished: done, danger: Boolean(team.dangerSince) },
    question: stationByN(team.station)?.question ?? "",
    week: weekFromTeam(facts, state, station, done),
    // The note on work that was sent back is already the week's thing to fix.
    note:
      review?.note && review.id !== state.sentBack?.id
        ? {
            kind: "review",
            station: review.station,
            question: stationByN(review.station)?.question ?? "",
            text: review.note,
            when: ago(review.reviewedAt ?? review.submittedAt, now),
          }
        : null,
    talk: { booked: null, times: [], session, discord: facts.discord },
    better: [],
    loop: null,
    lately: latelyFromTeam(facts, now),
    help: station && !done ? stationHelp(station, team.project) : null,
  };
}

function weekFromTeam({ team, sentBackElement }: TeamFacts, state: ReturnType<typeof teamNow>, station: Station | undefined, done: boolean): Week {
  const board = team.whiteboardId ? `/whiteboard/${team.whiteboardId}` : null;
  const openBoard = board ? { href: board, label: "เปิดไวท์บอร์ดทีม" } : { href: TEAM_PAGE.href, label: "สร้างไวท์บอร์ดของทีม" };
  const week: Week = {
    status: team.dangerSince ? "ยานจอดอยู่ที่หลุมดำ พี่ๆ เห็นแล้ว" : null,
    task: station?.seed.now ?? "",
    why: station?.soWhat ?? null,
    sentBack: null,
    action: openBoard,
    links: [TEAM_PAGE],
    invite: null,
  };
  if (done) return { ...week, status: `ผ่านครบ ${LAST_STATION} สถานีแล้ว`, task: FINISHED_TASK, why: null };
  switch (state.state) {
    case "alone":
      return {
        ...week,
        task: "ชวนเพื่อนเข้าทีมก่อน",
        why: "งานนี้ต้องออกไปคุยกับคนจริงหลายคน มีเพื่อนช่วยกันจะไปได้เร็วกว่า",
        action: null,
        links: [openBoard, TEAM_PAGE],
        invite: `/shift-high/team/join/${team.inviteToken}`,
      };
    case "returned": {
      const at = board && sentBackElement ? `${board}?focus=${encodeURIComponent(sentBackElement)}` : board;
      return {
        ...week,
        task: `แก้คำตอบสถานี ${team.station} แล้วส่งใหม่`,
        why: null,
        sentBack: state.sentBack?.note ?? null,
        action: at ? { href: at, label: "เปิดคำตอบบนบอร์ด" } : openBoard,
      };
    }
    case "waiting":
      return { ...week, status: week.status ?? `ส่งคำตอบสถานี ${team.station} แล้ว รอพี่ตรวจ ระหว่างนี้ทำสถานี ${state.target} ต่อได้เลย` };
    default:
      return week;
  }
}

/** What teammates and mentors did in the last two weeks, newest first. The viewer's own work is left out. */
function latelyFromTeam({ team, viewerId, people, answers, boardEdits }: TeamFacts, now: Date): Lately[] {
  const names = new Map(people.map((p) => [p.id, p.name]));
  const events: { at: string; who: string | null; text: string }[] = [];
  for (const a of answers) {
    if (a.submittedBy && a.submittedBy !== viewerId && a.status !== "withdrawn") {
      events.push({ at: a.submittedAt, who: names.get(a.submittedBy) ?? null, text: `ส่งคำตอบสถานี ${a.station}` });
    }
    if (a.status === "approved" && a.reviewedAt) events.push({ at: a.reviewedAt, who: "พี่", text: `ให้ผ่านสถานี ${a.station}` });
  }
  for (const edit of boardEdits) {
    const who = names.get(edit.userId);
    if (who && edit.userId !== viewerId) events.push({ at: edit.at, who, text: "เขียนบนบอร์ดทีม" });
  }
  for (const p of people) {
    // The first member joined by making the team.
    if (p.id !== viewerId && Date.parse(p.joinedAt) - Date.parse(team.createdAt) > 60_000) events.push({ at: p.joinedAt, who: p.name, text: "เข้าทีม" });
  }
  const since = now.getTime() - LATELY_DAYS * 86_400_000;
  return events
    .filter((e) => Date.parse(e.at) >= since)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, LATELY_MAX)
    .map((e) => ({ key: `${e.at}-${e.who}-${e.text}`, who: e.who, text: e.text, when: ago(e.at, now) }));
}

/** The help for one of today's 12 stations: its checks, the lessons of its skills and an AI prompt. */
export function stationHelp(station: Station, project: string | null): Help {
  const lessons = new Map(station.skills.flatMap((id) => skillById(id)?.learn ?? []).map((l) => [l.href, l]));
  return {
    where: `สถานี ${station.n}`,
    checks: station.cleared,
    lessons: [...lessons.values()].slice(0, 2),
    activity: null,
    prompt: stationCoachPrompt(station, project),
  };
}

/** stopCoachPrompt (lib/shift-high/stopCoach.ts) for the 12 stations. The AI teaches and asks; it never writes the answer. */
export function stationCoachPrompt(station: Station, project: string | null): string {
  return [
    "ฉันเป็นนักเรียนมัธยมในโครงการ SHIFT High กำลังทำโปรเจกต์แก้ปัญหาให้คนจริงกับทีม",
    project && `โปรเจกต์ของทีม: ${project}`,
    `ตอนนี้ทีมทำสถานี ${station.n}: "${station.question}"`,
    `สถานีนี้ผ่านเมื่อ:\n${station.cleared.map((check) => `- ${check}`).join("\n")}`,
    "ช่วยสอนเรื่องนี้ให้ฉันเข้าใจใน 5 นาที แล้วถามฉันทีละข้อเรื่องโปรเจกต์ของทีมเอง ให้ฉันตอบเองทุกข้อ คุณแค่ชี้ว่ายังขาดหลักฐานอะไร",
    "ตอบเป็นภาษาไทย สั้นๆ ทีละขั้น และรอฉันตอบก่อนไปต่อ ห้ามเขียนคำตอบหรือทำงานแทนฉัน ถ้าฉันขอให้ทำให้ ให้ถามกลับจนฉันคิดเองได้",
  ]
    .filter(Boolean)
    .join("\n\n");
}

// ── The loop model ───────────────────────────────────────────────────────────

export type LoopExtras = {
  shipSeed: number;
  people: Person[];
  /** Talks other teams have booked, so their times aren't offered. */
  taken: readonly Slot[];
  board: string;
  discord: string | null;
  /** The loop has no record of who did what yet, so it is passed in. */
  lately: Lately[];
};

export function highFromLoop(team: LoopTeam, extras: LoopExtras, now: Date): HighHome {
  const note = lastNote(team);
  return {
    team: team.name,
    goal: team.goal,
    people: extras.people,
    ship: { seed: extras.shipSeed, stop: team.stop, of: LAST_STOP, finished: team.finished, danger: team.stuck },
    question: STOPS[team.stop - 1].question,
    week: weekFromLoop(team, extras.board),
    note: note ? { kind: "talk", note } : null,
    talk: talkFromLoop(team, extras, now),
    better: team.notes
      .slice(-3)
      .reverse()
      .map((n) => ({ key: n.at, where: `สถานี ${n.stop}`, text: n.better })),
    loop: team,
    lately: extras.lately,
    help: team.finished ? null : stopHelp(team),
  };
}

function weekFromLoop(team: LoopTeam, board: string): Week {
  const how: MeLink = { href: LOOP_ROUTES.stop(team.stop), label: "ดูวิธีทำ" };
  const openBoard: MeLink = { href: board, label: "เปิดบอร์ดทีม" };
  const week: Week = {
    status: team.stuck ? "ยานจอดอยู่ที่หลุมดำ พี่ๆ เห็นแล้ว" : null,
    task: focusOf(team),
    why: whyFocus(team),
    sentBack: null,
    action: { href: LOOP_ROUTES.send, label: "ทำแล้ว ส่งให้พี่ดู" },
    links: [openBoard, how],
    invite: null,
  };
  switch (nextStep(team)) {
    case "finished":
      return { ...week, status: `ผ่านครบ ${LAST_STOP} สถานีแล้ว`, task: FINISHED_TASK, why: null, action: openBoard, links: [] };
    case "book":
      return {
        ...week,
        status: "ส่งงานแล้ว",
        task: "จองเวลาคุยกับพี่",
        why: "คุยแล้วจะรู้ว่าควรทำอะไรก่อน ระหว่างรอทำต่อได้เลย",
        action: { href: LOOP_ROUTES.book, label: "เลือกเวลาคุย" },
      };
    case "talk":
      return { ...week, action: openBoard, links: [how] };
    default:
      return week;
  }
}

/** Why the one thing matters: what the mentor doubts about its block, or what the block looks like when weak. */
function whyFocus(team: LoopTeam): string | null {
  const id = team.focus?.block;
  if (!id) return null;
  const { why } = team.foundation[id].verdict ?? {};
  const reason = why ?? blockById(id).weak;
  return poorReaction(lastSend(team)?.reaction) ? `คนลองแล้วยังเฉยๆ ลองกลับไปดูว่า${blockById(id).name} ${reason}` : reason;
}

function talkFromLoop(team: LoopTeam, extras: LoopExtras, now: Date): Talk {
  const slots = openSlots(now.toISOString(), extras.taken, team.people.length);
  const evenings = slots.filter((slot) => slot.kind === "evening").slice(0, 2);
  const session = slots.find((slot) => slot.kind === "session");
  return {
    booked: team.talk && slotLabel(team.talk),
    times: team.talk || team.finished ? [] : evenings.map((slot) => ({ href: LOOP_ROUTES.book, label: slotLabel(slot) })),
    session: session ? `${slotLabel(session).replace(" ในคาบ", "")} 19:00` : null,
    discord: extras.discord,
  };
}

function stopHelp(team: LoopTeam): Help {
  const { lesson, activity } = STOP_GUIDES[team.stop];
  return {
    where: `สถานี ${team.stop}`,
    checks: STOPS[team.stop - 1].checks,
    lessons: lesson ? [{ href: `/hackathon/island/learn/${lesson.id}`, label: lesson.label }] : [],
    activity,
    prompt: stopCoachPrompt(team.stop, team.goal),
  };
}
