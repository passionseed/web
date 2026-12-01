/** @jest-environment node */
import { QuestDbError, QuestError, type QuestApi } from "@/bot/src/quests/api";
import { TALK } from "@/components/shift/island/copy";
import { TALK_LINE_MAX, type TalkKind } from "@/lib/shift-island/talk";

import { askToTalkSchema, resetTalkLogs, talkJoinUrl, talkOf, talkSummary } from "../talk";

const ACTOR = "123456789012345678";
const GUILD = "300000000000000100";
const ROOM = "300000000000000201";
const ID = "11111111-2222-4333-8444-555555555555";
const savedGuild = process.env.DISCORD_SHIFT_GUILD_ID;

function api(answer: unknown): { api: QuestApi; call: jest.Mock } {
  const call = jest.fn(async () => {
    if (answer instanceof Error) throw answer;
    return answer;
  });
  return { api: { call, rows: jest.fn() } as unknown as QuestApi, call };
}

const STATE = {
  open: true,
  from: "19:00",
  to: "22:00",
  later_today: false,
  wait_minutes: 15,
  latest: { id: ID, kind: "progress", status: "answered", asked_at: 1_796_150_000, answered_at: 1_796_150_300, room_channel_id: ROOM },
};

beforeEach(() => {
  resetTalkLogs();
  process.env.DISCORD_SHIFT_GUILD_ID = GUILD;
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
  if (savedGuild === undefined) delete process.env.DISCORD_SHIFT_GUILD_ID;
  else process.env.DISCORD_SHIFT_GUILD_ID = savedGuild;
});

describe("talkOf", () => {
  it("reads the caller's state with the room's Discord link", async () => {
    const { api: a, call } = api(STATE);
    const talk = await talkOf(a, ACTOR);
    expect(call).toHaveBeenCalledWith("shift_quest_talk_state", ACTOR);
    expect(talk?.latest?.joinUrl).toBe(`https://discord.com/channels/${GUILD}/${ROOM}`);
    expect(talk).toMatchObject({ open: true, from: "19:00", to: "22:00", waitMinutes: 15 });
  });

  it("is null when the database says null (off, or staff)", async () => {
    expect(await talkOf(api(null).api, ACTOR)).toBeNull();
    expect(console.error).not.toHaveBeenCalled();
  });

  it("fails soft, logging a code once and never a message or the actor", async () => {
    const errors = [new QuestDbError("shift_quest_talk_state", "42883"), new QuestError("not_started"), new Error(ACTOR)];
    for (const error of errors) {
      resetTalkLogs();
      expect(await talkOf(api(error).api, ACTOR)).toBeNull();
    }
    resetTalkLogs();
    expect(await talkOf(api({ open: "maybe" }).api, ACTOR)).toBeNull();
    // Once per process: a second failure of any kind logs nothing more.
    expect(await talkOf(api(new QuestError("busy")).api, ACTOR)).toBeNull();
    const lines = (console.error as jest.Mock).mock.calls.map((args) => args.join(" "));
    expect(lines).toEqual([
      "[shift-island] talk read failed: SQLSTATE 42883",
      "[shift-island] talk read failed: sq:not_started",
      "[shift-island] talk read failed: Error",
      "[shift-island] talk read failed: TalkShapeError",
    ]);
    expect(lines.join(" ")).not.toContain(ACTOR);
  });

  it("builds no link without a guild or from a bad id", () => {
    delete process.env.DISCORD_SHIFT_GUILD_ID;
    expect(talkJoinUrl(ROOM)).toBeNull();
    process.env.DISCORD_SHIFT_GUILD_ID = GUILD;
    expect(talkJoinUrl("room")).toBeNull();
  });
});

describe("the summary and the input", () => {
  const tag = (kind: TalkKind) => TALK.tag(TALK.kinds[kind]);

  it("is the web's tag alone without a line, never empty", () => {
    expect(talkSummary(tag, "progress", null)).toBe("คุยกับพี่ (อัปเดตความคืบหน้า)");
    expect(talkSummary(tag, "stuck", "   ")).toBe("คุยกับพี่ (ติด อยากคุย)");
  });

  it("adds the student's line on one line, capped", () => {
    expect(talkSummary(tag, "stuck", " deploy\n ไม่ขึ้น ")).toBe("คุยกับพี่ (ติด อยากคุย): deploy ไม่ขึ้น");
    const long = talkSummary(tag, "progress", "ก".repeat(TALK_LINE_MAX + 50));
    expect(long.length).toBe(tag("progress").length + 2 + TALK_LINE_MAX);
  });

  it("takes only the two kinds and a quest instance id", () => {
    expect(askToTalkSchema.safeParse({ kind: "stuck", line: null, instanceId: null }).success).toBe(true);
    expect(askToTalkSchema.safeParse({ kind: "progress", instanceId: ID }).success).toBe(true);
    expect(askToTalkSchema.safeParse({ kind: "chat", instanceId: null }).success).toBe(false);
    expect(askToTalkSchema.safeParse({ kind: "stuck", instanceId: "quest-1" }).success).toBe(false);
    expect(askToTalkSchema.safeParse({ kind: "stuck", line: "x".repeat(TALK_LINE_MAX * 2 + 1), instanceId: null }).success).toBe(false);
  });
});
