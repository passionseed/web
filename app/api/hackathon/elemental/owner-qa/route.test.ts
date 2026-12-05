/** @jest-environment node */
import { NextRequest } from "next/server";

import { loadOwnerConfirm } from "@/lib/hackathon/elemental/owner-confirm-store";
import { pingOwnerChannel } from "@/lib/hackathon/elemental/owner-ping";
import { loadTakenQaSessions, loadOwnerQa, loadQaStaff, saveOwnerQa } from "@/lib/hackathon/elemental/owner-qa-store";
import { readOwnerToken } from "@/lib/hackathon/elemental/owner-session";

import { GET, POST } from "./route";

const rateLimit = jest.fn(async () => ({ allowed: true }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: () => rateLimit() }));
jest.mock("@/lib/hackathon/elemental/owner-session", () => ({ OWNER_SESSION_COOKIE: "elemental_owner", readOwnerToken: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-admin-link", () => ({ ownerAdminUrl: () => "https://admin.test/owners" }));
jest.mock("@/lib/hackathon/elemental/owner-confirm-store", () => ({ loadOwnerConfirm: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-ping", () => ({ pingOwnerChannel: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-qa-store", () => ({
  loadTakenQaSessions: jest.fn(),
  loadOwnerQa: jest.fn(),
  loadQaStaff: jest.fn(),
  saveOwnerQa: jest.fn(),
  ownerPageUrl: () => "https://www.passionseed.org/hackathon/elemental/owner",
}));

const ORG = "breathe-bkk";
const OTHER = { v: 1, org: "river-k3f9q", element: "water", startsAt: "2026-12-07T15:00:00+07:00", minutes: 60, savedAt: "2026-12-01T00:00:00.000Z" };
const BEFORE_DEADLINE = new Date("2026-12-03T12:00:00+07:00");

function post(body: unknown, headers: Record<string, string> = { origin: "https://www.passionseed.org" }) {
  return POST(
    new NextRequest("https://www.passionseed.org/api/hackathon/elemental/owner-qa", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: "elemental_owner=session", ...headers },
      body: JSON.stringify(body),
    })
  );
}

const get = () => GET(new NextRequest("https://www.passionseed.org/api/hackathon/elemental/owner-qa", { headers: { cookie: "elemental_owner=session" } }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: BEFORE_DEADLINE, doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
  (readOwnerToken as jest.Mock).mockReturnValue({ org: ORG, element: "air" });
  (loadOwnerConfirm as jest.Mock).mockResolvedValue({ element: "air", roles: { clip: true, judge: false, demoDay: false, mentor: true } });
  (loadOwnerQa as jest.Mock).mockResolvedValue(null);
  (loadTakenQaSessions as jest.Mock).mockResolvedValue([OTHER]);
  (loadQaStaff as jest.Mock).mockResolvedValue(null);
});

afterEach(() => jest.useRealTimers());

describe("POST /api/hackathon/elemental/owner-qa", () => {
  it("saves the owner's one session and tells the team", async () => {
    const res = await post({ date: "2026-12-07", time: "14:00", minutes: 60 });
    expect(res.status).toBe(200);
    expect(saveOwnerQa).toHaveBeenCalledWith({
      v: 1,
      org: ORG,
      element: "air",
      startsAt: "2026-12-07T14:00:00+07:00",
      minutes: 60,
      savedAt: BEFORE_DEADLINE.toISOString(),
    });
    expect(pingOwnerChannel).toHaveBeenCalledTimes(1);
    expect((pingOwnerChannel as jest.Mock).mock.calls[0][0]).toContain("https://admin.test/owners/qa");
    const data = await res.json();
    expect(data.session).toMatchObject({ date: "2026-12-07", time: "14:00", minutes: 60 });
    expect(data.taken).toEqual([{ startsAt: OTHER.startsAt, minutes: 60 }]);
    expect(data.open).toBe(true);
    expect(data.googleCalendarUrl).toContain("calendar.google.com");
  });

  it("refuses a time that overlaps another owner's session, with the taken times", async () => {
    const res = await post({ date: "2026-12-07", time: "15:30", minutes: 30 });
    expect(res.status).toBe(409);
    expect((await res.json()).taken).toEqual([{ startsAt: OTHER.startsAt, minutes: 60 }]);
    expect(saveOwnerQa).not.toHaveBeenCalled();
  });

  it("doesn't count the owner's own old session as a clash", async () => {
    (loadTakenQaSessions as jest.Mock).mockResolvedValue([{ ...OTHER, org: ORG }]);
    expect((await post({ date: "2026-12-07", time: "15:30", minutes: 30 })).status).toBe(200);
  });

  it("refuses after the deadline (Sat 5 Dec, Bangkok)", async () => {
    jest.setSystemTime(new Date("2026-12-05T00:00:00+07:00"));
    const res = await post({ date: "2026-12-07", time: "14:00", minutes: 60 });
    expect(res.status).toBe(403);
    expect(saveOwnerQa).not.toHaveBeenCalled();
  });

  it("checks the pick: dates, 30-minute steps, the window, 30 or 60 minutes", async () => {
    for (const body of [
      { date: "2026-12-10", time: "14:00", minutes: 60 },
      { date: "2026-12-07", time: "14:10", minutes: 30 },
      { date: "2026-12-07", time: "20:30", minutes: 60 },
      { date: "2026-12-07", time: "14:00", minutes: 90 },
      null,
    ]) {
      expect((await post(body)).status).toBe(400);
    }
    expect(saveOwnerQa).not.toHaveBeenCalled();
  });

  it("needs the mentor role", async () => {
    (loadOwnerConfirm as jest.Mock).mockResolvedValue({ element: "air", roles: { clip: true, judge: false, demoDay: false, mentor: false } });
    expect((await post({ date: "2026-12-07", time: "14:00", minutes: 60 })).status).toBe(400);
    expect(saveOwnerQa).not.toHaveBeenCalled();
  });

  it("is for a logged-in owner, from our own pages, at a sane rate", async () => {
    expect((await post({ date: "2026-12-07", time: "14:00", minutes: 60 }, { origin: "https://evil.example" })).status).toBe(403);
    (readOwnerToken as jest.Mock).mockReturnValue(null);
    expect((await post({ date: "2026-12-07", time: "14:00", minutes: 60 })).status).toBe(401);
    (readOwnerToken as jest.Mock).mockReturnValue({ org: ORG, element: "air" });
    rateLimit.mockResolvedValueOnce({ allowed: false });
    expect((await post({ date: "2026-12-07", time: "14:00", minutes: 60 })).status).toBe(429);
    expect(saveOwnerQa).not.toHaveBeenCalled();
  });

  it("doesn't ping again when nothing changed", async () => {
    (loadOwnerQa as jest.Mock).mockResolvedValue({ v: 1, org: ORG, element: "air", startsAt: "2026-12-07T14:00:00+07:00", minutes: 60, savedAt: "2026-12-02T00:00:00.000Z" });
    expect((await post({ date: "2026-12-07", time: "14:00", minutes: 60 })).status).toBe(200);
    expect(saveOwnerQa).not.toHaveBeenCalled();
    expect(pingOwnerChannel).not.toHaveBeenCalled();
  });
});

describe("GET /api/hackathon/elemental/owner-qa", () => {
  it("never gives the shared Meet room to a session students don't see (an unapproved self-registered org)", async () => {
    (loadOwnerQa as jest.Mock).mockResolvedValue({ v: 1, org: ORG, element: "air", startsAt: "2026-12-06T10:00:00+07:00", minutes: 30, savedAt: "2026-12-02T00:00:00.000Z" });
    (loadTakenQaSessions as jest.Mock).mockResolvedValue([OTHER]);
    expect((await get()).status).toBe(200);
    expect(loadQaStaff).toHaveBeenCalledWith(ORG, { fallback: false });
  });


  it("shows the owner's session, others' times without names, and the Meet link once staff add it", async () => {
    (loadOwnerQa as jest.Mock).mockResolvedValue({ v: 1, org: ORG, element: "air", startsAt: "2026-12-06T10:00:00+07:00", minutes: 30, savedAt: "2026-12-02T00:00:00.000Z" });
    (loadTakenQaSessions as jest.Mock).mockResolvedValue([OTHER, { ...OTHER, org: ORG, startsAt: "2026-12-06T10:00:00+07:00", minutes: 30 }]);
    (loadQaStaff as jest.Mock).mockResolvedValue({ host: "Pim", meetUrl: "https://meet.google.com/abc-defg-hij", updatedAt: "x" });
    const res = await get();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.session).toEqual({ date: "2026-12-06", time: "10:00", minutes: 30, startsAt: "2026-12-06T10:00:00+07:00" });
    expect(data.taken).toEqual([{ startsAt: OTHER.startsAt, minutes: 60 }]);
    expect(JSON.stringify(data.taken)).not.toContain("river");
    expect(data.meetUrl).toBe("https://meet.google.com/abc-defg-hij");
    expect(data.host).toBe("Pim");
    expect(loadQaStaff).toHaveBeenCalledWith(ORG, { fallback: true });
  });

  it("is read-only after the deadline and needs a login", async () => {
    jest.setSystemTime(new Date("2026-12-06T09:00:00+07:00"));
    expect((await (await get()).json()).open).toBe(false);
    (readOwnerToken as jest.Mock).mockReturnValue(null);
    expect((await get()).status).toBe(401);
  });
});
