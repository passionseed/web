/**
 * A SHIFT High student's home, from the 12 stations, the team's answers and a mentor's review note.
 * Pure: no database, no React.
 */

import { skillById, stationByN } from "@/lib/content/shift-high";
import type { Station } from "@/lib/content/shift-high/types";
import { teamNow } from "@/lib/shift-high/teamPage";
import { finished, LAST_STATION, latestAnswer, type Submission, type Team } from "@/lib/shift-high/teams";

import type { Help, HighHome, Lately, MeLink, Person, Week } from "./types";
import { ago } from "./when";

const TEAM_PAGE: MeLink = { href: "/shift-high/team", label: "หน้าทีม" };
const FINISHED_TASK = "เอาไปเล่าให้คนจริงฟังต่อได้เลย";
const LATELY_MAX = 4;
const LATELY_DAYS = 14;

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
            station: review.station,
            question: stationByN(review.station)?.question ?? "",
            text: review.note,
            when: ago(review.reviewedAt ?? review.submittedAt, now),
          }
        : null,
    talk: { session, discord: facts.discord },
    lately: latelyFromTeam(facts, now),
    help: station && !done ? stationHelp(station, team.project) : null,
  };
}

function weekFromTeam({ team, sentBackElement }: TeamFacts, state: ReturnType<typeof teamNow>, station: Station | undefined, done: boolean): Week {
  const board = team.whiteboardId ? `/whiteboard/${team.whiteboardId}` : null;
  const openBoard = board ? { href: board, label: "เปิดไวท์บอร์ดทีม" } : { href: TEAM_PAGE.href, label: "สร้างไวท์บอร์ดของทีม" };
  const week: Week = {
    status: team.dangerSince ? "ยานจอดอยู่ที่หลุมดำ รอพี่ๆ มาช่วย" : null,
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

/** The help for one station: its checks, the lessons of its skills and an AI prompt. */
export function stationHelp(station: Station, project: string | null): Help {
  const lessons = new Map(station.skills.flatMap((id) => skillById(id)?.learn ?? []).map((l) => [l.href, l]));
  return {
    where: `สถานี ${station.n}`,
    checks: station.cleared,
    lessons: [...lessons.values()].slice(0, 2),
    prompt: stationCoachPrompt(station, project),
  };
}

/** A question to paste into an AI. The AI teaches and asks; it never writes the answer. */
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
