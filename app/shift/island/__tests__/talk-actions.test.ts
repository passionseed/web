/** @jest-environment node */
import { QuestError } from "@/bot/src/quests/api";

const call = jest.fn();
const resolveIslandViewer = jest.fn();
const refresh = jest.fn();

jest.mock("next/cache", () => ({ refresh: () => refresh() }));
jest.mock("@/lib/supabase/shift-quests/db", () => ({ questApi: () => ({ call, rows: jest.fn() }) }));
jest.mock("@/lib/supabase/shift-quests/viewer", () => ({ resolveIslandViewer: () => resolveIslandViewer() }));

import { askToTalk, readTalk } from "../talk-actions";

const ACTOR = "123456789012345678";
const ID = "11111111-2222-4333-8444-555555555555";
const INSTANCE = "11111111-1111-4111-8111-000000000002";
const ready = {
  state: "ready",
  me: { name: "Mint", avatarUrl: null, staff: false },
  actor: ACTOR,
  userId: "0b7f4a52-5c1e-4c9b-9f27-6f0f3c1d2e3a",
  session: { onboarded: true, roles: [], unread: 0 },
};
const WAITING = {
  open: true,
  from: "19:00",
  to: "22:00",
  later_today: false,
  wait_minutes: 15,
  latest: { id: ID, kind: "stuck", status: "waiting", asked_at: 1_796_150_000, answered_at: null },
};

beforeEach(() => {
  call.mockReset();
  refresh.mockReset();
  resolveIslandViewer.mockReset().mockResolvedValue(ready);
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("askToTalk", () => {
  it("one call with the session's actor, the kind, the tagged summary and the quest; answers the new state", async () => {
    call.mockResolvedValue(WAITING);
    const result = await askToTalk({ kind: "stuck", line: "deploy ไม่ขึ้น", instanceId: INSTANCE });
    expect(call.mock.calls).toEqual([["shift_quest_talk_ask", ACTOR, "stuck", "คุยกับพี่ (ติด อยากคุย): deploy ไม่ขึ้น", INSTANCE]]);
    expect(result).toEqual({ ok: true, data: { talk: expect.objectContaining({ latest: expect.objectContaining({ status: "waiting", kind: "stuck" }) }) } });
    expect(refresh).toHaveBeenCalled();
  });

  it("sends the tag alone when there is no line (the database needs a summary)", async () => {
    call.mockResolvedValue(WAITING);
    await askToTalk({ kind: "progress", line: null, instanceId: null });
    expect(call).toHaveBeenCalledWith("shift_quest_talk_ask", ACTOR, "progress", "คุยกับพี่ (อัปเดตความคืบหน้า)", null);
  });

  it("refuses a bad kind or instance before any call", async () => {
    expect(await askToTalk({ kind: "chat" as never, instanceId: null })).toMatchObject({ ok: false, code: "invalid_input" });
    expect(await askToTalk({ kind: "stuck", instanceId: "quest-1" })).toMatchObject({ ok: false, code: "invalid_input" });
    expect(call).not.toHaveBeenCalled();
  });

  it.each([
    ["talk_closed", "นอกเวลา"],
    ["talk_off", "ยังไม่เปิด"],
  ])("maps %s to Thai and refreshes the page (its state is out of date)", async (code, words) => {
    call.mockRejectedValue(new QuestError(code));
    const result = await askToTalk({ kind: "stuck", instanceId: null });
    expect(result).toMatchObject({ ok: false, code });
    expect(!result.ok && result.error).toContain(words);
    expect(refresh).toHaveBeenCalled();
  });

  it("maps the help caps and consent to their words", async () => {
    call.mockRejectedValue(new QuestError("too_many_open"));
    expect(await askToTalk({ kind: "stuck", instanceId: null })).toMatchObject({ ok: false, code: "too_many_open" });
    call.mockRejectedValue(new QuestError("help_consent"));
    expect(await askToTalk({ kind: "stuck", instanceId: null })).toMatchObject({ ok: false, code: "help_consent" });
  });

  it("treats a malformed answer as a failure, logged by class name only", async () => {
    call.mockResolvedValue({ open: "yes" });
    expect(await askToTalk({ kind: "stuck", line: "secret line", instanceId: null })).toMatchObject({ ok: false, code: "unknown" });
    const logs = (console.error as jest.Mock).mock.calls.map((args) => args.join(" ")).join(" ");
    expect(logs).toContain("TalkShapeError");
    expect(logs).not.toContain("secret line");
    expect(logs).not.toContain(ACTOR);
  });
});

describe("readTalk", () => {
  it("reads the state and never refreshes the page", async () => {
    call.mockResolvedValue(WAITING);
    const result = await readTalk();
    expect(call.mock.calls).toEqual([["shift_quest_talk_state", ACTOR]]);
    expect(result.ok && result.data.talk?.latest?.status).toBe("waiting");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("answers null when switched off, and never refreshes on a refusal", async () => {
    call.mockResolvedValue(null);
    expect(await readTalk()).toEqual({ ok: true, data: { talk: null } });
    call.mockRejectedValue(new QuestError("not_started"));
    expect(await readTalk()).toMatchObject({ ok: false, code: "not_started" });
    expect(refresh).not.toHaveBeenCalled();
  });
});
