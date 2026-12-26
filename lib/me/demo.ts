import type { MyPathSummary } from "@/components/my-path/MyPathSummaryCard";
import { buildMissionPlan } from "@/lib/my-path/mission-plan";
import type { FeaturedRadar } from "@/lib/radar/featured";
import type { LoopTeam } from "@/lib/shift-high/loop";
import { MY_TEAM, SAMPLE_NOW, SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";
import type { Submission, Team } from "@/lib/shift-high/teams";

import { highFromLoop, type TeamFacts } from "./high";
import { type MentorFacts, mentorFromLoop } from "./mentor";
import { type MeFacts, mentorLinks, meView, type MeView, NO_FACTS } from "./programs";
import type { Board, MeLink, Person, Things } from "./types";
import { nextHighSession } from "./when";

/** Made-up people for /me/demo, one per case. No real team, name, account or board. */

/** Where a link goes that would open something real (a board, Discord): the note on the demo page that says so. */
export const DEMO_STOP = "#demo-note";

const TODAY = "2026-12-22T12:00:00+07:00";
/** A week into the round, so today's tables have something to say. */
const IN_ROUND = "2027-01-12T17:00:00+07:00";

const PEOPLE: Person[] = ["เอ", "บี", "ซี"].map((name) => ({ id: name, name, avatarUrl: null }));

const TEAM: Team = {
  id: "demo",
  name: "ทีมสมมติ ก",
  project: "ช่วยนักเรียนที่อ่านหนังสือสอบไม่ทัน ให้รู้ว่าวันนี้ควรอ่านอะไรก่อน",
  whiteboardId: "demo",
  station: 3,
  dangerSince: null,
  dangerNote: null,
  inviteToken: "0".repeat(32),
  createdAt: "2027-01-04T20:00:00+07:00",
};

function answer(station: number, status: Submission["status"], by: string, day: number, note: string | null = null): Submission {
  return {
    id: `${station}-${status}`,
    teamId: "demo",
    station,
    whiteboardId: "demo",
    submittedBy: by,
    submittedAt: `2027-01-0${day}T20:00:00+07:00`,
    status,
    reviewedBy: null,
    reviewedAt: status === "pending" ? null : `2027-01-${String(day + 1).padStart(2, "0")}T19:30:00+07:00`,
    note,
  };
}

const APPROVED = [
  answer(2, "approved", "บี", 8, "เลือกกลุ่มเดียวได้แล้ว รอบหน้าเล่าให้ฟังหน่อยว่าคนที่ไม่ได้เลือก เขาต่างกันตรงไหน"),
  answer(1, "approved", "เอ", 6),
];

const HIGH: TeamFacts = {
  team: TEAM,
  shipSeed: 20261222,
  viewerId: "เอ",
  people: PEOPLE.map((p) => ({ ...p, joinedAt: "2027-01-04T20:30:00+07:00" })),
  answers: APPROVED,
  sentBackElement: null,
  boardEdits: [
    { userId: "ซี", at: "2027-01-12T15:00:00+07:00" },
    { userId: "บี", at: "2027-01-11T21:00:00+07:00" },
  ],
  discord: DEMO_STOP,
};

const MENTOR: MentorFacts = {
  teams: [
    { id: "a", name: "ทีมสมมติ ก", station: 3, dangerSince: null, dangerNote: null },
    { id: "b", name: "ทีมสมมติ ข", station: 1, dangerSince: null, dangerNote: null },
    { id: "c", name: "ทีมสมมติ ค", station: 1, dangerSince: "2027-01-10T20:00:00+07:00", dangerNote: "ยังหาคนมาคุยด้วยไม่ได้เลย" },
  ],
  pending: [
    { teamId: "b", station: 1, submittedAt: "2027-01-09T20:00:00+07:00" },
    { teamId: "a", station: 3, submittedAt: "2027-01-11T20:00:00+07:00" },
  ],
  discord: DEMO_STOP,
};

/** Stands in for the small picture each real board saves of itself. */
const thumbnail = (notes: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 92 60"><rect width="92" height="60" fill="#f5f5f3"/>${notes}</svg>`)}`;
const THUMBNAILS = [
  thumbnail('<rect x="8" y="8" width="20" height="18" fill="#fff3b8"/><rect x="34" y="8" width="20" height="18" fill="#fff3b8"/><rect x="60" y="8" width="24" height="42" fill="none" stroke="#8d8c86"/><rect x="8" y="34" width="46" height="16" fill="#cfe0ff"/>'),
  thumbnail('<circle cx="46" cy="30" r="10" fill="#ffd9c2"/><path d="M36 30H16M56 30h20M46 20V8M46 40v12" stroke="#8d8c86" fill="none"/><rect x="6" y="24" width="12" height="12" fill="#fff3b8"/><rect x="74" y="24" width="12" height="12" fill="#cfe0ff"/>'),
];

const board = (title: string, when: string, picture: string): Board => ({ href: DEMO_STOP, title, when: `แก้ล่าสุด ${when}`, thumbnail: picture });

const KEPT: Things = {
  boards: [board("บอร์ดทีมแฮกกาธอน", "12 ธ.ค.", THUMBNAILS[0]), board("จดไอเดีย", "28 พ.ย.", THUMBNAILS[1])],
  projects: [
    {
      key: "demo",
      name: "เตือนไฟลาม",
      about: "ชาวไร่ไม่รู้ตัวทันเมื่อไฟจากแปลงข้างๆ ลามเข้ามาใกล้",
      cover: null,
      gallery: "/hackathon/elemental/gallery/demo/demo-1",
      prototype: "https://example.com",
    },
  ],
  certificates: [
    {
      name: "เกียรติบัตร Elemental Hackathon",
      todo: null,
      href: "/hackathon/elemental/certificate/demo?state=done&element=fire",
      image: "/hackathon/elemental/certificate/demo/image/print?element=fire",
    },
  ],
};

const RADARS: FeaturedRadar[] = [
  { slug: "cybersecurity", nameTh: "ความปลอดภัยไซเบอร์", taglineTh: "จับแฮกเกอร์ก่อนเขาเข้ามา", emoji: "🛡️", playable: true, href: "/radar/cybersecurity" },
  { slug: "game-design", nameTh: "ออกแบบเกม", taglineTh: "ทำให้คนอยากเล่นต่ออีกตา", emoji: "🎮", playable: false, href: "/radar" },
  { slug: "data", nameTh: "วิเคราะห์ข้อมูล", taglineTh: "หาคำตอบจากตัวเลขที่คนมองข้าม", emoji: "📊", playable: false, href: "/radar" },
];

/** `loop`: drawn from the loop model, which has no tables yet. Everything else runs on today's data. */
type DemoCase = { label: string; facts?: Partial<MeFacts>; now?: string; plan?: boolean; loop?: (view: MeView, now: Date) => MeView };

const loopTeam = (change: Partial<LoopTeam> = {}) => (view: MeView, now: Date): MeView => {
  const team = { ...SAMPLE_TEAMS.find((t) => t.id === MY_TEAM)!, ...change };
  const high = highFromLoop(
    team,
    {
      shipSeed: 20261222,
      people: PEOPLE,
      taken: SAMPLE_TEAMS.flatMap((t) => (t.id !== MY_TEAM && t.talk ? [t.talk] : [])),
      board: DEMO_STOP,
      discord: DEMO_STOP,
      lately: [
        { key: "1", who: "บี", text: "เขียนบนบอร์ดทีม", when: "วันนี้" },
        { key: "2", who: "ซี", text: "ส่งงานสถานี 5", when: "2 วันก่อน" },
      ],
    },
    now,
  );
  return { ...view, lead: "high", high };
};

const SENT_AGAIN = { ...SAMPLE_TEAMS[0].sends[4], at: "2027-01-21T15:00:00+07:00" };

export const ME_DEMO_CASES = {
  student: { label: "นักเรียน", facts: { things: KEPT, elemental: true }, now: SAMPLE_NOW, loop: loopTeam() },
  "student-book": { label: "นักเรียน ส่งงานแล้ว", now: SAMPLE_NOW, loop: loopTeam({ sends: [...SAMPLE_TEAMS[0].sends, SENT_AGAIN], focus: null }) },
  "student-talk": { label: "นักเรียน จองคุยแล้ว", now: SAMPLE_NOW, loop: loopTeam({ talk: { at: "2027-01-22T19:00:00+07:00", kind: "evening", mentorId: "big" } }) },
  mentor: {
    label: "mentor",
    now: SAMPLE_NOW,
    loop: (view, now) => ({ ...view, lead: "mentor", mentor: mentorFromLoop(SAMPLE_TEAMS, DEMO_STOP, nextHighSession(now), mentorLinks(["admin"]), now) }),
  },
  finished: { label: "จบโปรแกรมแล้ว", facts: { elemental: true, things: KEPT } },
  nobody: { label: "ยังไม่มีโปรแกรม" },
  "today-student": { label: "นักเรียน", facts: { high: HIGH, things: { ...KEPT, projects: [], certificates: [] } }, now: IN_ROUND },
  "today-returned": {
    label: "พี่ส่งกลับ",
    facts: { high: { ...HIGH, answers: [answer(3, "returned", "ซี", 9, "เล่ามาว่ามีแอปอะไรบ้าง แต่คนที่คุยด้วยทั้ง 5 คน ตอนนี้เขาทำยังไงกันอยู่"), ...APPROVED] } },
    now: IN_ROUND,
  },
  "today-waiting": { label: "รอพี่ตรวจ", facts: { high: { ...HIGH, answers: [answer(3, "pending", "ซี", 9), ...APPROVED] } }, now: IN_ROUND },
  "today-danger": { label: "หลุมดำ", facts: { high: { ...HIGH, team: { ...TEAM, dangerSince: IN_ROUND } } }, now: IN_ROUND },
  "today-alone": {
    label: "ทีมใหม่",
    facts: { high: { ...HIGH, team: { ...TEAM, station: 1 }, people: HIGH.people.slice(0, 1), answers: [], boardEdits: [] } },
  },
  "no-team": { label: "ยังไม่มีทีม", facts: { highEnrolled: true, contestWinner: true, discord: DEMO_STOP } },
  "today-mentor": { label: "mentor", facts: { roles: ["admin"], mentor: MENTOR }, now: IN_ROUND },
  "today-mentor-quiet": { label: "mentor ไม่มีงานค้าง", facts: { roles: ["instructor"], mentor: { ...MENTOR, pending: [], teams: MENTOR.teams.slice(0, 2) } } },
  "finished-todo": {
    label: "ยังไม่ได้รับเกียรติบัตร",
    facts: {
      elemental: true,
      things: { ...KEPT, boards: [], certificates: [{ ...KEPT.certificates[0], todo: "ตอบแบบสอบถามสั้นๆ แล้วรับได้เลย", image: null }] },
    },
  },
  "finished-shift": {
    label: "จบ SHIFT",
    facts: { shift: [{ cohort: "SHIFT[3]", joinToken: null, confirmed: true }], things: { ...KEPT, projects: [], certificates: [] } },
  },
  plan: { label: "มีแผน", facts: { things: { ...KEPT, projects: [], certificates: [] } }, plan: true },
  several: { label: "หลายโปรแกรม", facts: { high: HIGH, roles: ["admin"], mentor: MENTOR, elemental: true, things: KEPT }, now: IN_ROUND, plan: true },
  shift: { label: "SHIFT กำลังเรียน", facts: { shift: [{ cohort: "SHIFT[3]", joinToken: "demo", confirmed: true }] }, now: "2026-11-11T12:00:00+07:00" },
  elemental: { label: "ระหว่างแฮกกาธอน", facts: { elemental: true }, now: "2026-12-08T12:00:00+07:00" },
  "hackathon-mentor": { label: "mentor แฮกกาธอน", facts: { hackathonMentor: true } },
  error: { label: "เปิดข้อมูลไม่ได้", facts: { incomplete: true } },
} satisfies Record<string, DemoCase>;

export type MeDemoKey = keyof typeof ME_DEMO_CASES;

export type MeDemo = { view: MeView; plan: MyPathSummary | null; radars: FeaturedRadar[]; loop: boolean };

export function meDemo(key: string | undefined): MeDemo {
  const found: DemoCase = Object.hasOwn(ME_DEMO_CASES, key ?? "") ? ME_DEMO_CASES[key as MeDemoKey] : ME_DEMO_CASES.student;
  const now = new Date(found.now ?? TODAY);
  const view = meView({ ...NO_FACTS, ...found.facts }, now);
  return { view: found.loop ? found.loop(view, now) : withoutBoard(view), plan: found.plan ? demoPlan() : null, radars: RADARS, loop: Boolean(found.loop) };
}

/** The made-up team has no board, so its buttons lead to the note that says so. */
function withoutBoard(view: MeView): MeView {
  if (!view.high) return view;
  const { week } = view.high;
  const stop = <T extends MeLink>(link: T): T => (link.href.startsWith("/whiteboard/") ? { ...link, href: DEMO_STOP } : link);
  return { ...view, high: { ...view.high, week: { ...week, action: week.action && stop(week.action), links: week.links.map(stop) } } };
}

function demoPlan(): MyPathSummary {
  const careerTitles = ["นักออกแบบเกม"];
  return {
    plan: buildMissionPlan({ goal: "university", timelineMonths: 4, pathlabTitles: [], careerTitles }),
    careerTitles,
    goalLabel: "เข้ามหาวิทยาลัย",
    updatedAt: "2026-12-01T12:00:00+07:00",
  };
}
