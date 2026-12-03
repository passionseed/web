/** @jest-environment node */
import { NextRequest } from "next/server";

import { loadOwnerConfirm } from "@/lib/hackathon/elemental/owner-confirm-store";
import { signOwnerLink } from "@/lib/hackathon/elemental/owner-link";
import { pingOwnerChannel } from "@/lib/hackathon/elemental/owner-ping";
import { signQaLink } from "@/lib/hackathon/elemental/owner-qa-link";
import { loadOwnerQa, loadQaStaff, loadTakenQaSessions, saveOwnerQa } from "@/lib/hackathon/elemental/owner-qa-store";

import { GET, POST } from "./route";

process.env.ELEMENTAL_OWNER_LINK_SECRET = "test-secret";

const rateLimit = jest.fn(async () => ({ allowed: true }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: () => rateLimit() }));
jest.mock("@/lib/hackathon/elemental/owner-admin-link", () => ({ ownerAdminUrl: () => "https://admin.test/owners" }));
jest.mock("@/lib/hackathon/elemental/owner-confirm-store", () => ({ loadOwnerConfirm: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-ping", () => ({ pingOwnerChannel: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-qa-store", () => ({
  loadTakenQaSessions: jest.fn(),
  loadOwnerQa: jest.fn(),
  loadQaStaff: jest.fn(),
  saveOwnerQa: jest.fn(),
}));

const LINK = { o: "sponsor-co", el: "earth", n: "Sponsor Co", s: signQaLink("sponsor-co", "earth", "Sponsor Co", "test-secret") };
const OTHER = { v: 1, org: "owner-aether", element: "aether", startsAt: "2026-12-08T19:00:00+07:00", minutes: 60, savedAt: "2026-12-01T00:00:00.000Z" };
const BEFORE_DEADLINE = new Date("2026-12-04T12:00:00+07:00");

function post(body: unknown, headers: Record<string, string> = { origin: "https://www.passionseed.org" }) {
  return POST(
    new NextRequest("https://www.passionseed.org/api/hackathon/elemental/owner-qa/link", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
    })
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers({ now: BEFORE_DEADLINE, doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
  (loadOwnerConfirm as jest.Mock).mockResolvedValue(null);
  (loadOwnerQa as jest.Mock).mockResolvedValue(null);
  (loadTakenQaSessions as jest.Mock).mockResolvedValue([OTHER]);
  (loadQaStaff as jest.Mock).mockResolvedValue(null);
});

afterEach(() => jest.useRealTimers());

describe("POST /api/hackathon/elemental/owner-qa/link", () => {
  it("saves the org's session from its link, with no login and no confirmation, and tells the team", async () => {
    const res = await post({ ...LINK, date: "2026-12-06", time: "13:00", minutes: 60 });
    expect(res.status).toBe(200);
    expect(saveOwnerQa).toHaveBeenCalledWith({
      v: 1,
      org: "sponsor-co",
      element: "earth",
      startsAt: "2026-12-06T13:00:00+07:00",
      minutes: 60,
      savedAt: BEFORE_DEADLINE.toISOString(),
      via: "link",
      name: "Sponsor Co",
    });
    expect(pingOwnerChannel).toHaveBeenCalledTimes(1);
    const body = await res.json();
    expect(body.session).toMatchObject({ date: "2026-12-06", time: "13:00", minutes: 60 });
    expect(body.taken).toEqual([{ startsAt: OTHER.startsAt, minutes: 60 }]);
    expect(body.googleCalendarUrl).toContain("calendar.google.com");
  });

  it("doesn't need the mentor role: staff sent the link", async () => {
    (loadOwnerConfirm as jest.Mock).mockResolvedValue({ element: "air", credit: "CMU", roles: { clip: true, judge: false, demoDay: false, mentor: false } });
    const s = signQaLink("uni-air", null, null, "test-secret");
    const res = await post({ o: "uni-air", s, date: "2026-12-09", time: "17:00", minutes: 60 });
    expect(res.status).toBe(200);
    expect(saveOwnerQa).toHaveBeenCalledWith(expect.objectContaining({ org: "uni-air", element: "air", via: "link" }));
  });

  it("refuses a broken link, another org's link or an owner-kit signature", async () => {
    const time = { date: "2026-12-06", time: "13:00", minutes: 60 };
    expect((await post({ ...LINK, o: "other-org", ...time })).status).toBe(403);
    expect((await post({ ...LINK, s: signOwnerLink("sponsor-co", "earth", "test-secret"), n: undefined, ...time })).status).toBe(403);
    expect((await post({ ...time })).status).toBe(403);
    expect(saveOwnerQa).not.toHaveBeenCalled();
  });

  it("refuses a request from another site", async () => {
    expect((await post({ ...LINK, date: "2026-12-06", time: "13:00", minutes: 60 }, { origin: "https://evil.test" })).status).toBe(403);
  });

  it("refuses a time that overlaps another owner's session", async () => {
    const res = await post({ ...LINK, date: "2026-12-08", time: "19:30", minutes: 30 });
    expect(res.status).toBe(409);
    expect(saveOwnerQa).not.toHaveBeenCalled();
  });

  it("is read-only after the owners' deadline", async () => {
    jest.setSystemTime(new Date("2026-12-05T00:00:00+07:00"));
    expect((await post({ ...LINK, date: "2026-12-06", time: "13:00", minutes: 60 })).status).toBe(403);
  });

  it("doesn't ping the team again when nothing moved", async () => {
    (loadOwnerQa as jest.Mock).mockResolvedValue({ v: 1, org: "sponsor-co", element: "earth", startsAt: "2026-12-06T13:00:00+07:00", minutes: 60, savedAt: "x", via: "link", name: "Sponsor Co" });
    expect((await post({ ...LINK, date: "2026-12-06", time: "13:00", minutes: 60 })).status).toBe(200);
    expect(saveOwnerQa).not.toHaveBeenCalled();
    expect(pingOwnerChannel).not.toHaveBeenCalled();
  });
});

describe("GET /api/hackathon/elemental/owner-qa/link", () => {
  it("returns the org's state on a good link and 403 on a bad one", async () => {
    const q = new URLSearchParams(LINK).toString();
    expect((await GET(new NextRequest(`https://www.passionseed.org/api/hackathon/elemental/owner-qa/link?${q}`))).status).toBe(200);
    expect((await GET(new NextRequest(`https://www.passionseed.org/api/hackathon/elemental/owner-qa/link?o=sponsor-co&s=nope`))).status).toBe(403);
  });
});
