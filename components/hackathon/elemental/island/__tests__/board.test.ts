import { SCHEDULE } from "@/lib/hackathon/elemental/guidebook";

import { bangkokDate, dayStates, scheduleDate } from "../board";

describe("event board days", () => {
  it("reads the guidebook's Thai day labels as December 2026 dates", () => {
    expect(scheduleDate("ศ. 4 ธ.ค.")).toBe("2026-12-04");
    expect(scheduleDate("พฤ. 10 ธ.ค.")).toBe("2026-12-10");
    expect(scheduleDate("ส. 12 ธ.ค.", 2027)).toBe("2027-12-12");
    expect(scheduleDate("ทุกคืน")).toBeNull();
    expect(SCHEDULE.every((d) => scheduleDate(d.day) !== null)).toBe(true);
  });

  it("takes the date in Bangkok, not UTC", () => {
    // 23:30 UTC on the 6th is 06:30 on the 7th in Bangkok.
    expect(bangkokDate(new Date("2026-12-06T23:30:00Z"))).toBe("2026-12-07");
    expect(bangkokDate(new Date("2026-12-07T16:59:00Z"))).toBe("2026-12-07");
    expect(bangkokDate(new Date("2026-12-07T17:00:00Z"))).toBe("2026-12-08");
  });

  it("marks today, dims past days, and leaves an unreadable day as later", () => {
    const days = [{ day: "ศ. 4 ธ.ค.", items: [] }, { day: "จ. 7 ธ.ค.", items: [] }, { day: "อ. 8 ธ.ค.", items: [] }, { day: "เร็ว ๆ นี้", items: [] }];
    expect(dayStates(days, new Date("2026-12-06T23:30:00Z"))).toEqual(["past", "today", "later", "later"]);
    // Before the event nothing is past; after it everything is.
    expect(dayStates(SCHEDULE, new Date("2026-12-01T00:00:00Z")).every((s) => s === "later")).toBe(true);
    expect(dayStates(SCHEDULE, new Date("2026-12-20T00:00:00Z")).every((s) => s === "past")).toBe(true);
  });
});
