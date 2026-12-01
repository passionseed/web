import type { BoardMain, QuestBoard, QuestMine } from "@/lib/supabase/shift-quests/types";

import { IDS, MAIN_SLUGS, MAIN_TITLES, makeBoard } from "../__fixtures__/board";
import { QUEST_TODO, questTodo } from "../copy";
import { nextAction, nextLine, nextHeadline, nextMeta } from "../NextStepCard";
import { DAILY_STEP } from "../daily/copy";
import { nextStep } from "../nextStep";
import { ROUND_BOOKED, ROUND_LIVE_LISTEN, ROUND_OPEN } from "../__fixtures__/updateRound";

const OPEN_DAY = { tapsToday: 0, resting: false };
const DONE_DAY = { tapsToday: 1, resting: false };

function mine(instance: string, state: QuestMine["state"], extra: Partial<QuestMine> = {}): QuestMine {
  return { instance_id: instance, state, version: 1, updated_at: "2026-11-10T08:00:00Z", latest_submission: null, latest_review: null, ...extra };
}

/** Seven untouched main quests and nothing else: a team on its first day. */
function fresh(): QuestBoard {
  const board = makeBoard();
  return {
    ...board,
    project: board.project ? { ...board.project, stage: 0, milestones_done: [] } : null,
    main: board.main.map((m): BoardMain => ({ ...m, done: false, in_flight: null, mine: null })),
    side: board.side.map((s) => ({ ...s, mine: null })),
    proposed: [],
    help_open: [],
  };
}

function withMain(board: QuestBoard, milestone: number, patch: Partial<BoardMain>): QuestBoard {
  return { ...board, main: board.main.map((m) => (m.milestone === milestone ? { ...m, ...patch } : m)) };
}

function active(board: QuestBoard, milestone: number, instance: string, state: QuestMine["state"] = "active", extra: Partial<QuestMine> = {}) {
  return withMain(board, milestone, {
    in_flight: { instance_id: instance, state, version: 1, mine: true, owner: null },
    mine: mine(instance, state, extra),
  });
}

describe("nextStep", () => {
  it("starts a new team on the first main quest, checking in first while the day is open", () => {
    const step = nextStep(fresh(), OPEN_DAY);
    expect(step).toMatchObject({ kind: "start", ref: { kind: "main", milestone: 1 }, title: MAIN_TITLES[0], instanceId: null, checksIn: true });
    expect(nextHeadline(step!)).toBe(`เริ่มที่: ${MAIN_TITLES[0]}`);
    // What the quest asks in the real world, then which quest it is and what passing it does.
    expect(nextLine(step!)).toBe("คุยกับคนที่เจอปัญหานี้จริง 1 คน แค่ 10 นาที");
    expect(nextMeta(step!)).toBe("เควสต์หลัก 1/7 · พี่เลี้ยงให้ผ่าน ต้นไม้ทีมก็โต");
  });

  it("goes straight to the quest once the day's check-in is in", () => {
    expect(nextStep(fresh(), DONE_DAY)).toMatchObject({ kind: "start", checksIn: false });
  });

  it("continues the quest in progress, filed under the student's own instance", () => {
    const board = active(fresh(), 1, IDS.m2Instance);
    const step = nextStep(board, OPEN_DAY);
    expect(step).toMatchObject({ kind: "go", ref: { kind: "main", milestone: 1 }, instanceId: IDS.m2Instance, checksIn: true });
    expect(nextHeadline(step!)).toBe(`ทำต่อ: ${MAIN_TITLES[0]}`);
  });

  it("shows back what the student meant to do today, after the check-in only", () => {
    const board = active(fresh(), 1, IDS.m2Instance);
    expect(nextLine(nextStep(board, DONE_DAY)!, "คุยกับแม่ค้า")).toBe("เป้าวันนี้: คุยกับแม่ค้า");
    expect(nextMeta(nextStep(board, DONE_DAY)!, "คุยกับแม่ค้า")).toBe("เควสต์หลัก 1/7 · พี่เลี้ยงให้ผ่าน ต้นไม้ทีมก็โต");
    expect(nextLine(nextStep(board, OPEN_DAY)!, "คุยกับแม่ค้า")).toBe(QUEST_TODO[MAIN_SLUGS[0]]);
  });

  it("gives every main quest its own action line on the card", () => {
    for (const slug of MAIN_SLUGS) expect(QUEST_TODO[slug]).toBeTruthy();
    // No em dash in student copy.
    for (const line of Object.values(QUEST_TODO)) expect(line).not.toMatch(/\u2014/);
  });

  it("falls back to a short purpose for a quest with no action line, and to which quest it is with neither", () => {
    expect(questTodo("side", "side-unknown", "  ถามเพื่อน 5 คน  ")).toBe("ถามเพื่อน 5 คน");
    expect(questTodo("side", "side-unknown", "ก".repeat(61))).toBeNull();
    expect(questTodo("proposed", "meet-one-real-person", "ให้เพื่อนหาร้านได้")).toBe("ให้เพื่อนหาร้านได้");
    const step = nextStep(fresh(), OPEN_DAY)!;
    expect(nextLine({ ...step, todo: null })).toBe("เควสต์หลัก 1 จาก 7");
    expect(nextMeta({ ...step, todo: null })).toBeNull();
  });

  it("puts a mentor's question first, with their words", () => {
    let board = active(fresh(), 1, IDS.m2Instance);
    board = active(board, 2, IDS.m4Instance, "clarification", {
      latest_review: { outcome: "clarification", feedback: "  ขอรูปอีกนิด  ", created_at: "2026-11-11T08:00:00Z" },
    });
    const step = nextStep(board, DONE_DAY);
    expect(step).toMatchObject({ kind: "answer", ref: { kind: "main", milestone: 2 }, feedback: "ขอรูปอีกนิด" });
    expect(nextHeadline(step!)).toBe(`ตอบพี่เลี้ยง: ${MAIN_TITLES[1]}`);
    expect(nextLine(step!)).toBe("พี่เลี้ยงบอกว่า: ขอรูปอีกนิด");
    // The mentor's question is the whole card: no payoff line under it.
    expect(nextMeta(step!)).toBeNull();
  });

  it("while work waits on a mentor, points at a main quest to start meanwhile", () => {
    const board = active(fresh(), 1, IDS.m5Instance, "submitted");
    const step = nextStep(board, OPEN_DAY);
    expect(step).toMatchObject({ kind: "waiting", ref: { kind: "main", milestone: 2 }, waitingTitle: MAIN_TITLES[0], checksIn: true });
    expect(nextHeadline(step!)).toBe(`ระหว่างรอ เริ่มที่: ${MAIN_TITLES[1]}`);
    expect(nextLine(step!)).toBe(`ส่ง ${MAIN_TITLES[0]} แล้ว รอพี่บิ๊กหรือพี่เปาดู`);
  });

  it("with nothing to start meanwhile, shows the waiting work and offers today's line, never a dead end", () => {
    let board = fresh();
    for (const m of [2, 3, 4, 5, 6, 7]) board = withMain(board, m, { done: true });
    board = active(board, 1, IDS.m5Instance, "submitted");
    const step = nextStep(board, OPEN_DAY);
    expect(step).toMatchObject({
      kind: "waiting", ref: { kind: "main", milestone: 1 }, waitingTitle: null, checksIn: false, action: "line", lineToday: false,
    });
    expect(nextHeadline(step!)).toBe(`รอพี่บิ๊กหรือพี่เปาดู: ${MAIN_TITLES[0]}`);
    expect(nextLine(step!)).toBe(DAILY_STEP.waitingLine);
    expect(nextAction(step!)).toBe(DAILY_STEP.action);
  });

  it("once today's line is in, the waiting card still has a button: write more", () => {
    let board = fresh();
    for (const m of [2, 3, 4, 5, 6, 7]) board = withMain(board, m, { done: true });
    board = active(board, 1, IDS.m5Instance, "submitted");
    const step = nextStep(board, { ...OPEN_DAY, lineToday: true });
    expect(step).toMatchObject({ kind: "waiting", action: "line", lineToday: true });
    expect(nextLine(step!)).toBe("ส่งแล้ว รอดูผลตรงนี้ได้เลย");
    expect(nextAction(step!)).toBe(DAILY_STEP.actionMore);
  });

  it("waiting with a quest to start meanwhile still starts that quest, not the line", () => {
    let board = fresh();
    board = active(board, 1, IDS.m5Instance, "submitted");
    const step = nextStep(board, OPEN_DAY);
    expect(step).toMatchObject({ kind: "waiting", action: "start" });
  });

  it("offers a declined main quest again before a new one, as a new round", () => {
    const board = withMain(fresh(), 2, {
      mine: mine(IDS.m6Instance, "declined", {
        latest_review: { outcome: "declined", feedback: "ลองเล่าให้ชัดขึ้น", created_at: "2026-11-11T08:00:00Z" },
      }),
    });
    const step = nextStep(board, OPEN_DAY);
    expect(step).toMatchObject({ kind: "retry", ref: { kind: "main", milestone: 2 }, instanceId: null, feedback: "ลองเล่าให้ชัดขึ้น" });
    expect(nextHeadline(step!)).toBe(`ลองอีกครั้ง: ${MAIN_TITLES[1]}`);
  });

  it("never points at a main quest a teammate holds", () => {
    const board = withMain(fresh(), 1, { in_flight: { instance_id: IDS.m4Instance, state: "active", version: 1, mine: false, owner: "มิ้นต์" } });
    expect(nextStep(board, OPEN_DAY)).toMatchObject({ kind: "start", ref: { kind: "main", milestone: 2 } });
  });

  it("while resting, wakes first and never asks for a check-in", () => {
    const board = active(fresh(), 1, IDS.m2Instance, "paused");
    const step = nextStep(board, { tapsToday: 0, resting: true });
    expect(step).toMatchObject({ kind: "resting", checksIn: false, action: "wake" });
    expect(nextHeadline(step!)).toBe("กำลังพัก");
    expect(nextLine(step!)).toBe("ต้นไม้ไม่เหี่ยว ไม่มีอะไรหาย");
    expect(nextAction(step!)).toBe("กลับมาทำต่อ");
    expect(nextStep(fresh(), { tapsToday: 0, resting: true })).toMatchObject({ kind: "resting", ref: null, action: "wake" });
  });

  it("offers today's line once all seven are passed and nothing is open, then nothing once it is in", () => {
    let board = fresh();
    for (const m of [1, 2, 3, 4, 5, 6, 7]) board = withMain(board, m, { done: true });
    const step = nextStep(board, OPEN_DAY);
    expect(step).toMatchObject({ kind: "line", ref: null, action: "line", checksIn: false, lineToday: false });
    expect(nextHeadline(step!)).toBe(DAILY_STEP.headline);
    expect(nextLine(step!)).toBe(DAILY_STEP.line);
    expect(nextAction(step!)).toBe(DAILY_STEP.action);
    expect(nextMeta(step!)).toBeNull();
    expect(nextStep(board, { ...OPEN_DAY, lineToday: true })).toBeNull();
  });

  it("tonight's update round, open and not booked, leads the line step, even after today's line is in", () => {
    let board = fresh();
    for (const m of [1, 2, 3, 4, 5, 6, 7]) board = withMain(board, m, { done: true });
    const step = nextStep(board, { ...OPEN_DAY, lineToday: true, round: ROUND_OPEN });
    expect(step).toMatchObject({ kind: "line", action: "line", roundTime: "19:10" });
    expect(nextHeadline(step!)).toBe(DAILY_STEP.round.headline("19:10"));
    expect(nextLine(step!)).toBe(DAILY_STEP.round.line);
    expect(nextAction(step!)).toBe(DAILY_STEP.round.action);
    // Booked, the round is on, or staff (cannot book): the card is as before.
    expect(nextStep(board, { ...OPEN_DAY, lineToday: true, round: ROUND_BOOKED })).toBeNull();
    expect(nextStep(board, { ...OPEN_DAY, lineToday: true, round: ROUND_LIVE_LISTEN })).toBeNull();
    expect(nextStep(board, { ...OPEN_DAY, lineToday: true, round: { ...ROUND_OPEN, canBook: false } })).toBeNull();
  });

  it("waiting on a mentor with nothing to start: the line names the two mentors and tonight's round", () => {
    let board = fresh();
    for (const m of [2, 3, 4, 5, 6, 7]) board = withMain(board, m, { done: true });
    board = active(board, 1, IDS.m5Instance, "submitted");
    const step = nextStep(board, { ...OPEN_DAY, round: ROUND_OPEN });
    expect(nextLine(step!)).toBe(DAILY_STEP.round.waitingLine("19:10"));
    expect(nextAction(step!)).toBe(DAILY_STEP.round.action);
  });

  it("never puts today's line before work: a quest in progress stays the step", () => {
    const step = nextStep(active(fresh(), 1, IDS.m2Instance), { ...DONE_DAY, lineToday: false });
    expect(step).toMatchObject({ kind: "go", action: "open" });
  });

  it("names a side quest as one", () => {
    const board = makeBoard();
    // The fixture's keynote is the side quest a mentor asked more about.
    const step = nextStep(board, DONE_DAY);
    expect(step).toMatchObject({ kind: "answer", ref: { kind: "side", templateId: IDS.sideVoices }, milestone: null });
    expect(nextLine({ ...step!, feedback: null })).toBe("เควสต์เสริม");
  });

  describe("one button per state", () => {
    it("starts an untouched quest on the tap: เริ่มเลย", () => {
      const step = nextStep(fresh(), OPEN_DAY)!;
      expect(step.action).toBe("start");
      expect(nextAction(step)).toBe("เริ่มเลย");
    });

    it("opens a quest in progress: ทำต่อ", () => {
      const step = nextStep(active(fresh(), 1, IDS.m2Instance), DONE_DAY)!;
      expect(step).toMatchObject({ kind: "go", action: "open" });
      expect(nextAction(step)).toBe("ทำต่อ");
    });

    it("opens what a mentor said: ดูคอมเมนต์พี่เลี้ยง", () => {
      const board = active(fresh(), 2, IDS.m4Instance, "clarification");
      const step = nextStep(board, DONE_DAY)!;
      expect(step).toMatchObject({ kind: "answer", action: "open" });
      expect(nextAction(step)).toBe("ดูคอมเมนต์พี่เลี้ยง");
    });

    it("offers a declined main quest again: ลองอีกครั้ง", () => {
      const board = withMain(fresh(), 2, { mine: mine(IDS.m6Instance, "declined") });
      const step = nextStep(board, DONE_DAY)!;
      expect(step).toMatchObject({ kind: "retry", action: "open" });
      expect(nextAction(step)).toBe("ลองอีกครั้ง");
    });

    it("while waiting with a main quest free, starts that one: เริ่มเลย", () => {
      const step = nextStep(active(fresh(), 1, IDS.m5Instance, "submitted"), OPEN_DAY)!;
      expect(step).toMatchObject({ kind: "waiting", action: "start" });
      expect(nextAction(step)).toBe("เริ่มเลย");
    });
  });

  describe("a fresh approval", () => {
    it("shows the result first, after resting only, and never as a check-in", () => {
      const board = active(fresh(), 2, IDS.m4Instance);
      const step = nextStep(board, { ...OPEN_DAY, approved: { kind: "main", milestone: 1 } })!;
      expect(step).toMatchObject({ kind: "reviewed", ref: { kind: "main", milestone: 1 }, action: "open", checksIn: false });
      expect(nextHeadline(step)).toBe(`ผ่านแล้ว: ${MAIN_TITLES[0]}`);
      // Only a mentor's approval of a main quest grows the tree.
      expect(nextLine(step)).toBe("พี่เลี้ยงให้ผ่านแล้ว ต้นไม้ของทีมโตขึ้นอีก 1 ขั้น");
      expect(nextAction(step)).toBe("ดูผล");
      expect(nextStep(board, { tapsToday: 0, resting: true, approved: { kind: "main", milestone: 1 } })).toMatchObject({ kind: "resting" });
    });

    it("says a side quest passed without promising the tree grows", () => {
      const step = nextStep(fresh(), { ...OPEN_DAY, approved: { kind: "side", templateId: IDS.sideVoices } })!;
      expect(step).toMatchObject({ kind: "reviewed", milestone: null });
      expect(nextLine(step)).toBe("พี่เลี้ยงให้ผ่านแล้ว");
    });

    it("moves on once there is none", () => {
      expect(nextStep(fresh(), { ...OPEN_DAY, approved: null })).toMatchObject({ kind: "start" });
    });
  });
});
