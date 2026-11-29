import { adminOpensFrom, dailyFrom, dayGiftFrom, openSource, turnoutFrom } from "@/lib/shift-island/daily";

const TURNOUT = { count: 12, students: 5, target: 32, from: "2026-11-30", to: "2026-12-06" };

describe("openSource (?src=)", () => {
  it("keeps the three known sources and drops anything else", () => {
    expect(openSource("home")).toBe("home");
    expect(openSource("reminder")).toBe("reminder");
    expect(openSource("link")).toBe("link");
    expect(openSource("HOME")).toBeNull();
    expect(openSource(["home", "link"])).toBeNull();
    expect(openSource(undefined)).toBeNull();
  });
});

describe("dailyFrom (shift_quest_island_daily)", () => {
  it("reads the line state and the turnout", () => {
    expect(dailyFrom({ line_today: true, line_days: 3, turnout: TURNOUT })).toEqual({
      lineToday: true,
      lineDays: 3,
      turnout: TURNOUT,
    });
  });
  it("keeps the line state when there is no season (turnout null) or the turnout is off", () => {
    expect(dailyFrom({ line_today: false, line_days: 0, turnout: null })).toEqual({ lineToday: false, lineDays: 0, turnout: null });
    expect(dailyFrom({ line_today: false, line_days: 1, turnout: { ...TURNOUT, target: 0 } })?.turnout).toBeNull();
    expect(dailyFrom({ line_today: false, line_days: 1, turnout: { ...TURNOUT, from: "soon" } })?.turnout).toBeNull();
  });
  it("is null for anything that is not the function's shape", () => {
    expect(dailyFrom(null)).toBeNull();
    expect(dailyFrom([])).toBeNull();
    expect(dailyFrom({ line_today: "yes", line_days: 1 })).toBeNull();
    expect(dailyFrom({ line_today: true, line_days: "1" })).toBeNull();
  });
});

describe("turnoutFrom", () => {
  it("never lets students outnumber the student-days, and floors fractions", () => {
    expect(turnoutFrom({ ...TURNOUT, count: 2.7, students: 9 })).toEqual({ ...TURNOUT, count: 2, students: 2 });
  });
  it("clamps negatives to 0", () => {
    expect(turnoutFrom({ ...TURNOUT, count: -3, students: -1 })).toMatchObject({ count: 0, students: 0 });
  });
});

describe("adminOpensFrom (shift_quest_admin_island_opens)", () => {
  const RAW = {
    from: "2026-11-30",
    to: "2026-12-06",
    students: 16,
    opened_any: 9,
    opened_4plus: 6,
    wrote_4plus: 3,
    days: [{ day: "2026-11-30", opened: 7, wrote: 4 }],
  };
  it("reads counts only", () => {
    expect(adminOpensFrom(RAW)).toEqual({
      from: "2026-11-30",
      to: "2026-12-06",
      students: 16,
      openedAny: 9,
      opened4plus: 6,
      wrote4plus: 3,
      days: [{ day: "2026-11-30", opened: 7, wrote: 4 }],
    });
  });
  it("is null when any count or day is off", () => {
    expect(adminOpensFrom({ ...RAW, opened_4plus: null })).toBeNull();
    expect(adminOpensFrom({ ...RAW, days: [{ day: "2026-11-30", opened: "7", wrote: 4 }] })).toBeNull();
    expect(adminOpensFrom({ ...RAW, days: null })).toBeNull();
  });
});

describe("dayGiftFrom (shift_quest_day_gift)", () => {
  it("reads a gift with its options", () => {
    expect(dayGiftFrom({ gift: { id: "g", options: ["leaf:mint", 3, "bark:ash"] }, line: true })).toEqual({
      id: "g",
      options: ["leaf:mint", "bark:ash"],
    });
  });
  it("is null with no gift, no options or a malformed answer", () => {
    expect(dayGiftFrom({ gift: null, line: true })).toBeNull();
    expect(dayGiftFrom({ gift: { id: "g", options: [] } })).toBeNull();
    expect(dayGiftFrom("gift")).toBeNull();
  });
});
