/** @jest-environment node */
import { QuestDbError, QuestError } from "@/bot/src/quests/api";

const scheduled: Array<() => unknown> = [];
const mockAfter = { inRequest: true };
jest.mock("next/server", () => ({
  after: (fn: () => unknown) => {
    if (!mockAfter.inRequest) throw new Error("after() was called outside a request scope");
    scheduled.push(fn);
  },
}));

import { adminOpensOf, dailyOf, recordIslandOpen, resetDailyLogs } from "../daily";

const ACTOR = "123456789012345678";
const call = jest.fn();
const api = { call, rows: jest.fn() } as unknown as Parameters<typeof dailyOf>[0];
const logged = () => (console.error as jest.Mock).mock.calls.flat().map(String).join("\n");
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  call.mockReset();
  scheduled.length = 0;
  mockAfter.inRequest = true;
  resetDailyLogs();
  jest.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

describe("recordIslandOpen", () => {
  it("records the open after the response, never during the render", async () => {
    call.mockResolvedValue(true);
    recordIslandOpen(api, ACTOR, "home");
    expect(call).not.toHaveBeenCalled();
    expect(scheduled).toHaveLength(1);
    await scheduled[0]();
    expect(call).toHaveBeenCalledWith("shift_quest_island_open", ACTOR, "home");
  });

  it("runs at once outside a request (scripts, tests)", async () => {
    mockAfter.inRequest = false;
    call.mockResolvedValue(true);
    recordIslandOpen(api, ACTOR, null);
    await flush();
    expect(call).toHaveBeenCalledWith("shift_quest_island_open", ACTOR, null);
  });

  it("swallows a failure (a missing function before the migration) and logs its code once, never the actor", async () => {
    call.mockRejectedValue(new QuestDbError("shift_quest_island_open", "42883"));
    recordIslandOpen(api, ACTOR, null);
    recordIslandOpen(api, ACTOR, null);
    await Promise.all(scheduled.map((fn) => fn()));
    expect((console.error as jest.Mock).mock.calls).toHaveLength(1);
    expect(logged()).toContain("SQLSTATE 42883");
    expect(logged()).not.toContain(ACTOR);
  });
});

describe("dailyOf", () => {
  it("reads and checks the daily state", async () => {
    call.mockResolvedValue({ line_today: true, line_days: 2, turnout: null });
    await expect(dailyOf(api, ACTOR)).resolves.toEqual({ lineToday: true, lineDays: 2, turnout: null });
    expect(call).toHaveBeenCalledWith("shift_quest_island_daily", ACTOR);
  });

  it("is null on a refusal, an error or a malformed answer", async () => {
    call.mockRejectedValueOnce(new QuestError("not_started"));
    await expect(dailyOf(api, ACTOR)).resolves.toBeNull();
    call.mockResolvedValueOnce({ nope: true });
    await expect(dailyOf(api, ACTOR)).resolves.toBeNull();
    expect(logged()).toContain("sq:not_started");
  });
});

describe("adminOpensOf", () => {
  it("asks for the default range (the last 7 days)", async () => {
    call.mockResolvedValue({ from: "a", to: "b", students: 3, opened_any: 2, opened_4plus: 1, wrote_4plus: 0, days: [] });
    await expect(adminOpensOf(api, ACTOR)).resolves.toMatchObject({ students: 3, opened4plus: 1 });
    expect(call).toHaveBeenCalledWith("shift_quest_admin_island_opens", ACTOR, null, null);
  });

  it("is null when the database refuses (not an admin)", async () => {
    call.mockRejectedValue(new QuestError("not_authorized"));
    await expect(adminOpensOf(api, ACTOR)).resolves.toBeNull();
  });
});
