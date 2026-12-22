import type { MyPathSummary } from "@/components/my-path/MyPathSummaryCard";
import { buildMissionPlan } from "@/lib/my-path/mission-plan";

import { NO_FACTS, type HighTeam, type MeFacts } from "./programs";

/** Made-up people for /me/demo, one per case. No real team, name or account. */

const TEAM: HighTeam = {
  name: "ตัวอย่าง",
  station: 3,
  // Not a real board: the demo reads nothing.
  boardId: "00000000-0000-4000-8000-000000000000",
  shipSeed: 20261222,
  danger: false,
  answer: "none",
  finished: false,
};

/** Dates decide what is running, so every case has its own "now". */
const NOW = "2026-12-22T12:00:00+07:00";

type DemoCase = { label: string; facts: Partial<MeFacts>; now?: string; plan?: boolean };

export const ME_DEMO_CASES = {
  team: { label: "SHIFT High มีทีม", facts: { highTeam: TEAM } },
  pending: { label: "ส่งคำตอบแล้ว", facts: { highTeam: { ...TEAM, station: 5, answer: "pending" } } },
  returned: { label: "พี่ส่งกลับ", facts: { highTeam: { ...TEAM, answer: "returned" } } },
  danger: { label: "หลุมดำ", facts: { highTeam: { ...TEAM, station: 8, danger: true } } },
  finished: { label: "ครบทุกสถานี", facts: { highTeam: { ...TEAM, station: 12, finished: true } } },
  "no-team": { label: "SHIFT High ยังไม่มีทีม", facts: { highEnrolled: true } },
  winner: { label: "Request for Winners", facts: { highEnrolled: true, contestWinner: true, elemental: true } },
  shift: {
    label: "SHIFT กำลังเรียน",
    facts: { shift: [{ cohort: "SHIFT[3]", joinToken: "demo", confirmed: true }] },
    now: "2026-11-11T12:00:00+07:00",
  },
  "shift-soon": {
    label: "SHIFT สมัครแล้ว",
    facts: { shift: [{ cohort: "SHIFT[3]", joinToken: "demo", confirmed: false }] },
    now: "2026-11-07T12:00:00+07:00",
  },
  "shift-done": { label: "SHIFT จบแล้ว", facts: { shift: [{ cohort: "SHIFT[3]", joinToken: "demo", confirmed: true }] } },
  "shift-claimed": {
    label: "SHIFT รอยืนยัน",
    facts: { shift: [{ cohort: "SHIFT[1]", joinToken: null, confirmed: false, claimed: true }] },
  },
  elemental: { label: "Elemental ระหว่างแข่ง", facts: { elemental: true }, now: "2026-12-08T12:00:00+07:00" },
  "elemental-done": { label: "Elemental จบแล้ว", facts: { elemental: true } },
  mentor: { label: "mentor", facts: { roles: ["instructor"], review: { waiting: 2, stuck: 1 } } },
  staff: { label: "แอดมิน", facts: { roles: ["admin"], review: { waiting: 0, stuck: 0 } } },
  "hackathon-mentor": { label: "mentor แฮกกาธอน", facts: { hackathonMentor: true } },
  several: {
    label: "หลายโปรแกรม",
    facts: {
      highTeam: TEAM,
      roles: ["passion-seed-team"],
      review: { waiting: 2, stuck: 0 },
      elemental: true,
      shift: [{ cohort: "SHIFT[2]", joinToken: null, confirmed: true }],
    },
    plan: true,
  },
  nobody: { label: "ยังไม่มีโปรแกรม", facts: {} },
  plan: { label: "มีแค่แผน", facts: {}, plan: true },
  error: { label: "เปิดข้อมูลไม่ได้", facts: { incomplete: true } },
} satisfies Record<string, DemoCase>;

export type MeDemoKey = keyof typeof ME_DEMO_CASES;

export function meDemo(key: string | undefined): { facts: MeFacts; now: Date; plan: MyPathSummary | null } {
  const found: DemoCase = Object.hasOwn(ME_DEMO_CASES, key ?? "") ? ME_DEMO_CASES[key as MeDemoKey] : ME_DEMO_CASES.team;
  return {
    facts: { ...NO_FACTS, ...found.facts },
    now: new Date(found.now ?? NOW),
    plan: found.plan ? demoPlan() : null,
  };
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
