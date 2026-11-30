/** @jest-environment node */
import { QuestError } from "@/bot/src/quests/api";

const call = jest.fn();
const resolveIslandViewer = jest.fn();
const refresh = jest.fn();

jest.mock("next/cache", () => ({ refresh: () => refresh() }));
jest.mock("@/lib/supabase/shift-quests/db", () => ({ questApi: () => ({ call, rows: jest.fn() }) }));
jest.mock("@/lib/supabase/shift-quests/viewer", () => ({ resolveIslandViewer: () => resolveIslandViewer() }));

import { bookRound, cancelRound } from "../round-actions";

const ACTOR = "123456789012345678";
const ready = {
  state: "ready",
  me: { name: "Mint", avatarUrl: null, staff: false },
  actor: ACTOR,
  userId: "0b7f4a52-5c1e-4c9b-9f27-6f0f3c1d2e3a",
  session: { onboarded: true, roles: [], unread: 0 },
};
const STATE = {
  time: "19:10",
  today: "2026-12-01",
  can_book: true,
  tonight: { day: "2026-12-01", booked: true, attended: false, count: 4, round_at: 1764591000, end_at: 1764593100, phase: "open" },
  next: null,
};

beforeEach(() => {
  call.mockReset();
  refresh.mockReset();
  resolveIslandViewer.mockReset().mockResolvedValue(ready);
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe("bookRound and cancelRound", () => {
  it("book: one call with the session's actor (never the client's) and the night, answers the new state", async () => {
    call.mockResolvedValue(STATE);
    const result = await bookRound({ day: "2026-12-01" });
    expect(call.mock.calls).toEqual([["shift_quest_update_book", ACTOR, "2026-12-01"]]);
    expect(result).toEqual({ ok: true, data: { round: expect.objectContaining({ time: "19:10", tonight: expect.objectContaining({ booked: true, count: 4 }) }) } });
    expect(refresh).toHaveBeenCalled();
  });

  it("cancel: the same, through shift_quest_update_cancel", async () => {
    call.mockResolvedValue({ ...STATE, tonight: { ...STATE.tonight, booked: false, count: 3 } });
    const result = await cancelRound({ day: "2026-12-01" });
    expect(call.mock.calls).toEqual([["shift_quest_update_cancel", ACTOR, "2026-12-01"]]);
    expect(result.ok && result.data.round?.tonight?.booked).toBe(false);
  });

  it("refuses a malformed day before any call", async () => {
    expect(await bookRound({ day: "tonight" })).toMatchObject({ ok: false, code: "invalid_input" });
    expect(call).not.toHaveBeenCalled();
  });

  it("maps the database's refusal to Thai", async () => {
    call.mockRejectedValue(new QuestError("round_closed"));
    const result = await bookRound({ day: "2026-12-01" });
    expect(result).toMatchObject({ ok: false, code: "round_closed" });
    expect(!result.ok && result.error).toContain("ปิดจอง");
  });
});
