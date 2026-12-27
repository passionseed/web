import { buildTeamFrame } from "@/lib/elemental/board/frame";
import type { ElementKey } from "@/lib/elemental/core/elements";

import { DEMO_NOW } from "./owner-feed-demo";
import { buildTeamEvidence, type TeamEvidence, type TesterRowInput } from "./team-evidence";

/**
 * Made-up teams for the team evidence view's demo (the org preview link,
 * screenshots, tests): no real team, student or note. Each board is the real
 * frame (lib/elemental/board/frame.ts) with notes dropped in its columns, so
 * the demo goes through the same reader and redaction as a real board, and
 * follows the board when its columns change. Notes are keyed by column; a
 * column the board no longer has is skipped.
 */

const OWNER = "00000000-0000-4000-a000-000000000000";
const H = 60 * 60 * 1000;

type DemoTeam = {
  id: string;
  slot: number;
  hackathonTeamId: string | null;
  boardName: string | null;
  notes: Partial<Record<string, string[]>>;
  testers: TesterRowInput[];
};

const DEMO_TEAMS: DemoTeam[] = [
  {
    id: "00000000-0000-4000-8000-000000000001",
    slot: 1,
    hackathonTeamId: "00000000-0000-4000-9000-000000000001",
    boardName: "Rainmakers",
    notes: {
      map: ["ปัญหา: แม่ค้าในตลาดนัดน้ำไม่พอล้างของ", "สาเหตุ: ประปาในตลาดไหลแค่ช่วงเช้า", "ผลที่ตามมา: ต้องซื้อน้ำแกลลอนทุกวัน"],
      target: ["แม่ค้าในตลาดนัดที่ต้องรองน้ำใช้เอง"],
      interview: ["คุยกับแม่ค้า 4 ร้าน: ทุกร้านซื้อน้ำแกลลอนเพิ่มตอนหน้าแล้ง", "ไลน์ไอดีของป้าร้านผัก: @demo_line"],
      problem: ["แม่ค้าต้องมีน้ำล้างของทั้งวัน แต่น้ำประปาในตลาดไม่พอ ตอนนี้ซื้อแกลลอนเพิ่ม ซึ่งเปลืองเงินทุกวัน"],
      idea: ["ถังเก็บน้ำฝนแบบพับได้", "ตะแกรงกันใบไม้"],
      test: [],
    },
    testers: [
      {
        at: "2026-12-07T13:10:00Z",
        tried: "ให้แม่ค้าในตลาดลองใช้ถังเก็บน้ำฝนแบบพับได้ 1 วัน",
        changed: "เพิ่มตะแกรงกันใบไม้ เพราะน้ำขุ่นตั้งแต่ชั่วโมงแรก",
      },
      { at: "2026-12-08T01:30:00Z", tried: "ถามคนขับวินว่าจะวางถังไว้ตรงไหนได้บ้าง", changed: null },
    ],
  },
  {
    id: "00000000-0000-4000-8000-000000000002",
    slot: 2,
    hackathonTeamId: "00000000-0000-4000-9000-000000000002",
    boardName: "น้ำใสไปต่อ",
    notes: {
      target: ["นักเรียนที่ไม่อยากซื้อน้ำขวด"],
      interview: ["เพื่อน 6 คนบอกว่าหาจุดเติมน้ำไม่เจอ"],
    },
    testers: [
      {
        at: "2026-12-06T12:00:00Z",
        tried: "ให้เพื่อนในห้องลองแผนที่จุดเติมน้ำฟรีรอบโรงเรียน",
        changed: "ย้ายปุ่มค้นหาขึ้นบนสุด คนส่วนใหญ่หาไม่เจอ",
      },
    ],
  },
  {
    id: "00000000-0000-4000-8000-000000000003",
    slot: 3,
    hackathonTeamId: null,
    boardName: null,
    notes: {},
    testers: [],
  },
];

function demoBoard(team: DemoTeam, element: ElementKey, nowMs: number): unknown[] {
  const label = `${element}-${String(team.slot).padStart(2, "0")}`;
  const frame = buildTeamFrame({ teamId: team.id, label, ownerId: OWNER, now: nowMs - 72 * H });
  const elements: unknown[] = [...frame];
  let n = 0;
  for (const el of frame) {
    const zone = (el.customData as { zone?: unknown } | undefined)?.zone;
    if (typeof zone !== "string" || el.type !== "rectangle") continue;
    const box = el as unknown as { x: number; y: number; width: number; height: number; frameId: string };
    (team.notes[zone] ?? []).forEach((text, i) => {
      n += 1;
      const id = `demo-${team.slot}-${n}`;
      const updated = nowMs - (n * 3 + i) * H;
      const x = box.x + box.width / 2 - 60;
      const y = box.y + box.height / 2 - 40 + i * 4;
      elements.push(
        { id, type: "rectangle", x, y, width: 120, height: 80, frameId: box.frameId, updated, customData: { updatedBy: OWNER } },
        { id: `${id}-t`, type: "text", x, y, width: 100, height: 60, frameId: box.frameId, containerId: id, text, originalText: text, updated },
      );
    });
  }
  return elements;
}

export function demoTeamEvidence(element: ElementKey = "water", now: Date = DEMO_NOW): TeamEvidence[] {
  const nowMs = now.getTime();
  return DEMO_TEAMS.map((team) =>
    buildTeamEvidence({
      team: { id: team.id, element, slot: team.slot, hackathonTeamId: team.hackathonTeamId },
      boardName: team.boardName,
      boardHidden: false,
      elements: demoBoard(team, element, nowMs),
      testers: team.testers,
      boardId: null,
      audience: "owner",
      nowMs,
    }),
  );
}
