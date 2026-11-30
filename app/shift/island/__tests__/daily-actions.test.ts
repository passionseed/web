/** @jest-environment node */
import { QuestDbError } from "@/bot/src/quests/api";

const call = jest.fn();
const resolveIslandViewer = jest.fn();
const refresh = jest.fn();

jest.mock("next/cache", () => ({ refresh: () => refresh() }));
jest.mock("@/lib/supabase/shift-quests/db", () => ({
  questApi: () => ({ call, rows: jest.fn() }),
}));
jest.mock("@/lib/supabase/shift-quests/viewer", () => ({
  resolveIslandViewer: () => resolveIslandViewer(),
}));

import { REFLECT } from "@/components/shift/island/copy";

import { writeDailyLine } from "../daily-actions";

const ACTOR = "123456789012345678";
const USER = "0b7f4a52-5c1e-4c9b-9f27-6f0f3c1d2e3a";
const INSTANCE = "11111111-1111-4111-8111-111111111111";
const me = { name: "Mint", avatarUrl: null, staff: false };
const ready = { state: "ready", me, actor: ACTOR, userId: USER, session: { onboarded: true, roles: [], unread: 0 } };
const LINE = "วันนี้ทำไปแล้ว: คุยกับลูกค้า 2 คน";
const GIFT = { id: "7c1d2e3f-4a5b-4c6d-8e7f-000000000001", options: ["leaf:mint", "leaf:gold", "leaf:dusk"] };
const TREE_ROW = {
  seed: "oak",
  stage: 2,
  roots: { count: 3, recent: 1 },
  gifts: [GIFT],
  owned: ["shape:round", "leaf:forest", "bark:oak", "bloom:cream"],
  equipped: { shape: "shape:round", leaf: "leaf:forest", bark: "bark:oak", bloom: "bloom:cream" },
};

function db(answers: Record<string, unknown>) {
  call.mockImplementation(async (fn: string) => {
    if (!(fn in answers)) throw new Error(`unexpected call ${fn}`);
    const answer = answers[fn];
    if (answer instanceof Error) throw answer;
    return answer;
  });
}

const fns = () => call.mock.calls.map(([fn]) => fn);
const logged = () => (console.error as jest.Mock).mock.calls.flat().map(String).join("\n");

beforeEach(() => {
  call.mockReset();
  refresh.mockReset();
  resolveIslandViewer.mockReset().mockResolvedValue(ready);
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

describe("writeDailyLine", () => {
  it("saves the line privately under the quest first, then asks for the day's gift and reads the tree", async () => {
    db({
      shift_quest_progress_add: "note-1",
      shift_quest_day_gift: { gift: GIFT, line: true },
      shift_quest_schema_version: 24,
      shift_quest_tree_get: TREE_ROW,
    });
    const result = await writeDailyLine({ learned: LINE, instanceId: INSTANCE });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.gift).toEqual(GIFT);
    expect(result.data.tree?.owned).toEqual(TREE_ROW.owned);
    expect(call.mock.calls[0]).toEqual(["shift_quest_progress_add", ACTOR, REFLECT.changed, LINE, null, null, null, "private", INSTANCE]);
    expect(fns()).toEqual(["shift_quest_progress_add", "shift_quest_day_gift", "shift_quest_schema_version", "shift_quest_tree_get"]);
    expect(refresh).toHaveBeenCalled();
  });

  it("answers no gift when today's was already given", async () => {
    db({ shift_quest_progress_add: "note-1", shift_quest_day_gift: { gift: null, line: true } });
    await expect(writeDailyLine({ learned: LINE })).resolves.toEqual({ ok: true, data: { gift: null, tree: null } });
  });

  it("keeps the line when the gift fails (before the migration): no gift, a code in the log, never the line", async () => {
    db({ shift_quest_progress_add: "note-1", shift_quest_day_gift: new QuestDbError("shift_quest_day_gift", "42883") });
    await expect(writeDailyLine({ learned: LINE })).resolves.toEqual({ ok: true, data: { gift: null, tree: null } });
    expect(logged()).toContain("SQLSTATE 42883");
    expect(logged()).not.toContain(LINE);
  });

  it("refuses a line under 10 characters before asking the database", async () => {
    const result = await writeDailyLine({ learned: "สั้น" });
    expect(result).toMatchObject({ ok: false, code: "invalid_input" });
    expect(call).not.toHaveBeenCalled();
  });
});
