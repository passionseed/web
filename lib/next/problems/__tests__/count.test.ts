import { beforeAfter, countedThisWeek, daysOfMonth, guessForMonth, guessPerWeek, markOn, nextMonth, thaiDays, thaiMinutes } from "../count";

const guess = { days: [1, 2, 3, 4, 5], timesPerDay: 2, minutesEach: 10, bahtEach: 20 };
const mark = (date: string, times: number) => ({ date, times });

describe("calendar counts", () => {
  it("knows the length of a month, leap years included", () => {
    expect(daysOfMonth("2027-02")).toHaveLength(28);
    expect(daysOfMonth("2028-02")).toHaveLength(29);
    expect(nextMonth("2026-12-31")).toBe("2027-01");
    expect(nextMonth("2027-01-31T09:00")).toBe("2027-02");
  });

  it("works out a month from the owner's guess", () => {
    const january = guessForMonth(guess, "2027-01");
    expect(january.days).toHaveLength(21);
    expect(january).toMatchObject({ times: 42, minutes: 420, baht: 840 });
    expect(guessPerWeek({ ...guess, days: [1, 1, 2] })).toBe(4);
  });

  it("counts the last 7 days only, and tells zero from not counted", () => {
    const marks = [mark("2027-01-10", 9), mark("2027-01-12", 0), mark("2027-01-18", 3)];
    expect(countedThisWeek({ marks }, "2027-01-18T12:00")).toEqual({ days: 2, times: 3 });
    expect(markOn({ marks }, "2027-01-12")).toBe(0);
    expect(markOn({ marks }, "2027-01-13")).toBeNull();
  });
});

describe("before and after", () => {
  const trial = { version: 1, task: "", startDate: "2027-01-20", days: 5 as const, line: "" };

  it("says nothing until both sides have been counted on 3 days", () => {
    const marks = [mark("2027-01-17", 4), mark("2027-01-18", 4), mark("2027-01-19", 4), mark("2027-01-20", 0)];
    expect(beforeAfter({ marks }, { trial, tryDays: [] })).toMatchObject({ ready: false, before: { days: 3 }, after: { days: 1 } });
  });

  it("compares counted days, never the days left empty", () => {
    const marks = [mark("2027-01-14", 4), mark("2027-01-18", 5), mark("2027-01-19", 3), mark("2027-01-20", 1), mark("2027-01-21", 2), mark("2027-01-24", 0)];
    expect(beforeAfter({ marks }, { trial, tryDays: [] })).toEqual({
      ready: true, change: "less",
      before: { days: 3, times: 12, perDay: 4 }, after: { days: 3, times: 3, perDay: 1 },
    });
  });

  it("keeps the first trial as the line after a fix and a second trial", () => {
    const again = { ...trial, version: 2, startDate: "2027-01-27" };
    const tryDays = [{ date: "2027-01-20", version: 1, result: "used" as const }];
    const marks = [mark("2027-01-17", 1), mark("2027-01-18", 1), mark("2027-01-19", 1), mark("2027-01-20", 1), mark("2027-01-21", 1), mark("2027-01-27", 1)];
    expect(beforeAfter({ marks }, { trial: again, tryDays })).toMatchObject({ ready: true, change: "same", before: { days: 3 }, after: { days: 3 } });
  });
});

describe("Thai words for days and time", () => {
  it("says days the way people say them", () => {
    expect(thaiDays([0, 1, 2, 3, 4, 5, 6])).toBe("ทุกวัน");
    expect(thaiDays([1, 2, 3, 4, 5])).toBe("จันทร์ถึงศุกร์");
    expect(thaiDays([0, 6])).toBe("เสาร์กับอาทิตย์");
    expect(thaiDays([5, 1, 3])).toBe("จันทร์ พุธ ศุกร์");
    expect(thaiDays([])).toBe("ไม่แน่นอน");
  });
  it("says minutes as hours when it helps", () => {
    expect(thaiMinutes(45)).toBe("45 นาที");
    expect(thaiMinutes(420)).toBe("7 ชั่วโมง");
    expect(thaiMinutes(200)).toBe("3 ชั่วโมง 20 นาที");
  });
});
