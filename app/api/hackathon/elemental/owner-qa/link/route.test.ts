/** @jest-environment node */
import { NextRequest } from "next/server";

import { loadOwnerConfirm } from "@/lib/hackathon/elemental/owner-confirm-store";
import { loadJudge, loadJudgeSlots, saveJudge } from "@/lib/hackathon/elemental/owner-judge-store";
import { signOwnerLink } from "@/lib/hackathon/elemental/owner-link";
import { pingOwnerChannel } from "@/lib/hackathon/elemental/owner-ping";
import { signQaLink } from "@/lib/hackathon/elemental/owner-qa-link";
import { loadOwnerQa, loadQaStaff, loadTakenQaSessions, saveOwnerQa } from "@/lib/hackathon/elemental/owner-qa-store";

import { GET, POST } from "./route";

process.env.ELEMENTAL_OWNER_LINK_SECRET = "test-secret";

const rateLimit = jest.fn(async () => ({ allowed: true }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: () => rateLimit() }));
jest.mock("@/lib/hackathon/elemental/owner-admin-link", () => ({ ownerAdminUrl: () => "https://admin.test/owners" }));
jest.mock("@/lib/hackathon/elemental/registration-email", () => ({ linkBase: () => "https://www.passionseed.org" }));
jest.mock("@/lib/hackathon/elemental/owner-confirm-store", () => ({ loadOwnerConfirm: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-ping", () => ({ pingOwnerChannel: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-qa-store", () => ({
  loadTakenQaSessions: jest.fn(),
  loadOwnerQa: jest.fn(),
  loadQaStaff: jest.fn(),
  saveOwnerQa: jest.fn(),
}));
jest.mock("@/lib/hackathon/elemental/owner-judge-store", () => ({ loadJudge: jest.fn(), loadJudgeSlots: jest.fn(), saveJudge: jest.fn() }));
const uploadsAllowed = jest.fn(async () => true);
jest.mock("@/lib/hackathon/elemental/owner-register-store", () => ({ ownerUploadsAllowed: () => uploadsAllowed() }));

const sign = (org: string, el: "earth" | "water" | null, n: string | null, r: ("owner" | "qa" | "judge" | "demo")[]) => signQaLink(org, el, n, r, "test-secret");
const LINK = { o: "sponsor-co", el: "earth", n: "Sponsor Co", s: sign("sponsor-co", "earth", "Sponsor Co", ["qa"]) };
const JUDGE_LINK = { o: "river-judge", el: "water", r: "qj", s: sign("river-judge", "water", null, ["qa", "judge"]) };
const OTHER = { v: 1, org: "owner-aether", element: "aether", startsAt: "2026-12-08T19:00:00+07:00", minutes: 60, savedAt: "2026-12-01T00:00:00.000Z" };
const EARTH_JUDGE = { v: 1, org: "earth-co", element: "earth", startsAt: "2026-12-11T14:00:00+07:00", minutes: 60, savedAt: "x", via: "staff" };
const NOW = new Date("2026-12-04T12:00:00+07:00");
const MEET = "https://meet.google.com/aaa-bbbb-ccc";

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
  jest.useFakeTimers({ now: NOW, doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
  (loadOwnerConfirm as jest.Mock).mockResolvedValue(null);
  (loadOwnerQa as jest.Mock).mockResolvedValue(null);
  (loadTakenQaSessions as jest.Mock).mockResolvedValue([OTHER]);
  (loadQaStaff as jest.Mock).mockResolvedValue({ host: "", meetUrl: MEET, updatedAt: "x" });
  (loadJudge as jest.Mock).mockResolvedValue(null);
  (loadJudgeSlots as jest.Mock).mockResolvedValue([EARTH_JUDGE]);
});

afterEach(() => jest.useRealTimers());

describe("the Q&A from the org's link", () => {
  it("saves with no login and no confirmation, tells the team, and shows the Meet room", async () => {
    const res = await post({ ...LINK, kind: "qa", date: "2026-12-06", time: "13:00", minutes: 60 });
    expect(res.status).toBe(200);
    expect(saveOwnerQa).toHaveBeenCalledWith({
      v: 1,
      org: "sponsor-co",
      element: "earth",
      startsAt: "2026-12-06T13:00:00+07:00",
      minutes: 60,
      savedAt: NOW.toISOString(),
      via: "link",
      name: "Sponsor Co",
    });
    expect(pingOwnerChannel).toHaveBeenCalledTimes(1);
    const body = await res.json();
    expect(body.qa.session).toEqual({ startsAt: "2026-12-06T13:00:00+07:00", minutes: 60 });
    expect(body.qa.taken).toEqual([{ startsAt: OTHER.startsAt, minutes: 60 }]);
    expect(body.qa.calendarUrl).toContain("calendar.google.com");
    expect(body.meetUrl).toBe(MEET);
    expect(body.roles).toEqual(["qa"]);
    expect(body.judge).toBeNull();
  });

  it("doesn't need the mentor role: staff sent the link", async () => {
    (loadOwnerConfirm as jest.Mock).mockResolvedValue({ element: "water", credit: "Uni", roles: { clip: true, judge: false, demoDay: false, mentor: false } });
    const s = sign("uni-water", null, null, ["owner", "qa"]);
    const res = await post({ o: "uni-water", r: "oq", s, kind: "qa", date: "2026-12-09", time: "17:00", minutes: 60 });
    expect(res.status).toBe(200);
    expect(saveOwnerQa).toHaveBeenCalledWith(expect.objectContaining({ org: "uni-water", element: "water", via: "link", name: "Uni" }));
  });

  it("refuses a time less than a day away, and moving a time that is less than a day away", async () => {
    jest.setSystemTime(new Date("2026-12-05T14:00:00+07:00"));
    expect((await post({ ...LINK, kind: "qa", date: "2026-12-06", time: "13:00", minutes: 60 })).status).toBe(400);
    (loadOwnerQa as jest.Mock).mockResolvedValue({ v: 1, org: "sponsor-co", element: "earth", startsAt: "2026-12-06T10:00:00+07:00", minutes: 60, savedAt: "x", via: "link" });
    expect((await post({ ...LINK, kind: "qa", date: "2026-12-08", time: "13:00", minutes: 60 })).status).toBe(403);
    expect(saveOwnerQa).not.toHaveBeenCalled();
  });

  it("refuses a time that overlaps another owner's session", async () => {
    expect((await post({ ...LINK, kind: "qa", date: "2026-12-08", time: "19:30", minutes: 30 })).status).toBe(409);
    expect(saveOwnerQa).not.toHaveBeenCalled();
  });
});

describe("the judging slot from the org's link", () => {
  it("saves a judge's slot on Fri 11 Dec", async () => {
    const res = await post({ ...JUDGE_LINK, kind: "judge", time: "16:00" });
    expect(res.status).toBe(200);
    expect(saveJudge).toHaveBeenCalledWith({ v: 1, org: "river-judge", element: "water", startsAt: "2026-12-11T16:00:00+07:00", minutes: 60, savedAt: NOW.toISOString(), via: "link" });
    const body = await res.json();
    expect(body.judge.session).toEqual({ startsAt: "2026-12-11T16:00:00+07:00" });
    expect(body.judge.taken).toEqual([EARTH_JUDGE.startsAt]);
    expect(body.meetUrl).toBe(MEET);
  });

  it("refuses another element's hour, but lets judges of one element share it", async () => {
    expect((await post({ ...JUDGE_LINK, kind: "judge", time: "14:00" })).status).toBe(409);
    const earth = { o: "earth-two", el: "earth", r: "j", s: sign("earth-two", "earth", null, ["judge"]) };
    expect((await post({ ...earth, kind: "judge", time: "14:00" })).status).toBe(200);
  });

  it("needs the judge role", async () => {
    expect((await post({ ...LINK, kind: "judge", time: "16:00" })).status).toBe(403);
    expect(saveJudge).not.toHaveBeenCalled();
  });
});

describe("the link itself", () => {
  it("refuses a broken link, another org's link, changed roles or an owner-kit signature", async () => {
    const time = { kind: "qa", date: "2026-12-06", time: "13:00", minutes: 60 };
    expect((await post({ ...LINK, o: "other-org", ...time })).status).toBe(403);
    expect((await post({ ...LINK, r: "qj", ...time })).status).toBe(403);
    expect((await post({ ...LINK, s: signOwnerLink("sponsor-co", "earth", "test-secret"), n: undefined, ...time })).status).toBe(403);
    expect((await post({ ...time })).status).toBe(403);
    expect(saveOwnerQa).not.toHaveBeenCalled();
  });

  it("refuses a request from another site", async () => {
    expect((await post({ ...LINK, kind: "qa", date: "2026-12-06", time: "13:00", minutes: 60 }, { origin: "https://evil.test" })).status).toBe(403);
  });

  it("saves nothing and pings no one for the preview page", async () => {
    const preview = { o: "preview-demo", el: "water", n: "ตัวอย่าง", r: "qj", s: sign("preview-demo", "water", "ตัวอย่าง", ["qa", "judge"]) };
    const res = await post({ ...preview, kind: "judge", time: "19:00" });
    expect(res.status).toBe(200);
    expect((await res.json()).judge.session).toEqual({ startsAt: "2026-12-11T19:00:00+07:00" });
    expect(saveJudge).not.toHaveBeenCalled();
    expect(pingOwnerChannel).not.toHaveBeenCalled();
    expect(loadOwnerQa).not.toHaveBeenCalled();
  });

  it("never shows the real Meet room on the preview page", async () => {
    const preview = { o: "preview-demo", r: "j", s: sign("preview-demo", null, null, ["judge"]) };
    const body = await (await post({ ...preview, kind: "judge", time: "19:00" })).json();
    expect(body.meetUrl).toBe("https://meet.google.com/");
    expect(loadQaStaff).not.toHaveBeenCalled();
  });

  it("gives the shared room only to an approved org, as the owner page does", async () => {
    uploadsAllowed.mockResolvedValueOnce(false);
    await post({ ...LINK, kind: "qa", date: "2026-12-06", time: "13:00", minutes: 60 });
    expect(loadQaStaff).toHaveBeenCalledWith("sponsor-co", { fallback: false });
  });

  it("GET returns the page state on a good link and 403 on a bad one", async () => {
    const q = new URLSearchParams(JUDGE_LINK).toString();
    const res = await GET(new NextRequest(`https://www.passionseed.org/api/hackathon/elemental/owner-qa/link?${q}`));
    expect(res.status).toBe(200);
    expect((await res.json()).roles).toEqual(["qa", "judge"]);
    expect((await GET(new NextRequest("https://www.passionseed.org/api/hackathon/elemental/owner-qa/link?o=sponsor-co&s=nope"))).status).toBe(403);
  });
});
