/**
 * @jest-environment node
 */
import { ELEMENTAL } from "../../../../components/hackathon/poster/elemental/facts";
import { DEMO_DAY_DATE, FIRSTS_SHOWN, HANDIN, JUDGING_DAY, NEWS, daysUntil, nextStepKind, type DigestStats } from "../copy/news";
import { newsDigestOn, parseNewsDigest } from "../env";

const REAL = "100000000000000001";
const DRY = "100000000000000002";
const IDS = `elemental-2026:${REAL},elemental-dryrun:${DRY}`;

const STATS: DigestStats = { day: "2026-12-07", teamsTotal: 134, withTester: 5, checkedIn: 59, fullBoards: 3, levels: { water: 12, earth: 4 } };

describe("news digest copy", () => {
  test("the hand-in, judging and Demo Day days are facts.ts's", () => {
    const due = ELEMENTAL.schedule.find((s) => s.kind === "due" && s.date === HANDIN.day);
    expect(due?.time).toBe(HANDIN.time);
    expect(ELEMENTAL.schedule.some((s) => s.kind === "judge" && s.date === JUDGING_DAY)).toBe(true);
    expect(ELEMENTAL.demoDay.date).toBe(DEMO_DAY_DATE);
  });

  test("the next step follows the numbers and the calendar", () => {
    expect(nextStepKind(STATS)).toBe("tester");
    expect(nextStepKind({ ...STATS, withTester: 100, fullBoards: 10 })).toBe("board");
    expect(nextStepKind({ ...STATS, withTester: 100, fullBoards: 100 })).toBe("tester");
    expect(nextStepKind({ ...STATS, day: "2026-12-09" })).toBe("handin_tomorrow");
    expect(nextStepKind({ ...STATS, day: "2026-12-10" })).toBe("after_handin");
    expect(nextStepKind({ ...STATS, teamsTotal: 0, withTester: 0 })).toBe("tester");
  });

  test("countdown days", () => {
    expect(daysUntil("2026-12-07", HANDIN.day)).toBe(3);
    expect(daysUntil(HANDIN.day, HANDIN.day)).toBe(0);
    expect(NEWS.countdown("2026-12-10")).toContain("วันนี้");
  });

  test("one step per digest, a link, no em dash, no mention token", () => {
    const text = NEWS.digest(STATS, [{ slot: 7, element: "fire", projectName: "<@123456789012345678> **x**" }]);
    const steps = Object.values(NEWS.step).filter((step) => text.includes(step));
    expect(steps).toHaveLength(1);
    expect(text).toContain("https://passionseed.org/hackathon/island");
    expect(text).not.toMatch(/[—–]/);
    expect(text).not.toMatch(/<@\d+>/);
    expect(text).toContain("• 07 · ");
  });

  test("the night before hand-in: the step carries the time, no second countdown line", () => {
    const text = NEWS.digest({ ...STATS, day: "2026-12-09" }, []);
    expect(text).toContain(NEWS.step.handin_tomorrow);
    expect(text).not.toContain(NEWS.countdown("2026-12-09"));
  });

  test("after hand-in: no countdown", () => {
    const text = NEWS.digest({ ...STATS, day: "2026-12-10" }, []);
    expect(text).toContain(NEWS.step.after_handin);
    expect(text).not.toContain("อีก ");
  });

  test("more than FIRSTS_SHOWN new teams are counted, not listed", () => {
    const firsts = Array.from({ length: FIRSTS_SHOWN + 4 }, (_, k) => ({ slot: k + 1, element: "water" as const, projectName: `P${k}` }));
    const text = NEWS.digest(STATS, firsts);
    expect((text.match(/^• /gm) ?? []).length).toBe(FIRSTS_SHOWN);
    expect(text).toContain(NEWS.firstsMore(4));
  });
});

describe("ELEMENTAL_NEWS_DIGEST", () => {
  let errorSpy: jest.SpyInstance;
  beforeEach(() => {
    errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => errorSpy.mockRestore());

  test("unset, empty or off: nowhere (today's posts)", () => {
    for (const raw of [undefined, "", "off", " OFF "]) expect(parseNewsDigest(raw, IDS)).toEqual({});
    expect(newsDigestOn({}, REAL)).toBe(false);
  });

  test("edition keys or on", () => {
    expect(parseNewsDigest("elemental-dryrun", IDS)).toEqual({ newsDigest: [DRY] });
    expect(parseNewsDigest("on", IDS).newsDigest?.sort()).toEqual([REAL, DRY].sort());
    expect(newsDigestOn(parseNewsDigest("elemental-dryrun", IDS), REAL)).toBe(false);
    expect(newsDigestOn(parseNewsDigest("elemental-dryrun", IDS), DRY)).toBe(true);
  });

  test("an unknown key is skipped with one log line that never echoes the value", () => {
    expect(parseNewsDigest("elemental-typo", IDS)).toEqual({});
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(String(errorSpy.mock.calls[0][0])).not.toContain("typo");
  });
});
