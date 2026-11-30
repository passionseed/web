import { isOpenSlot, nextBangkokDates, openMentorSlots } from "../mentor-slots";

describe("nextBangkokDates", () => {
  it("starts from today in Bangkok, not UTC", () => {
    // 30 Nov 18:00 UTC is already 1 Dec in Bangkok.
    expect(nextBangkokDates(new Date("2026-11-30T18:00:00Z"), 3)).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]);
  });
});

describe("openMentorSlots", () => {
  const now = new Date("2026-12-01T00:00:00Z");

  it("offers :00 and :30 starts in Bangkok time", () => {
    // Mon (0) 09:00 and 09:30 Bangkok = 02:00 and 02:30 UTC.
    const slots = openMentorSlots({
      availability: [
        { day_of_week: 0, hour: 9, minute: 0 },
        { day_of_week: 0, hour: 9, minute: 30 },
      ],
      booked: [],
      now,
      dates: ["2026-12-07"],
    });
    expect(slots).toEqual(["2026-12-07T02:00:00.000Z", "2026-12-07T02:30:00.000Z"]);
  });

  it("treats a missing minute as :00 (rows from before the minute column)", () => {
    const slots = openMentorSlots({ availability: [{ day_of_week: 0, hour: 9 }], booked: [], now, dates: ["2026-12-07"] });
    expect(slots).toEqual(["2026-12-07T02:00:00.000Z"]);
  });

  it("drops booked starts and anything within 30 minutes from now", () => {
    const availability = [
      { day_of_week: 0, hour: 9, minute: 0 },
      { day_of_week: 0, hour: 9, minute: 30 },
      { day_of_week: 0, hour: 10, minute: 0 },
    ];
    const slots = openMentorSlots({
      availability,
      booked: ["2026-12-07T02:30:00+00:00"],
      now: new Date("2026-12-07T01:40:00Z"),
      dates: ["2026-12-07"],
    });
    // 02:00 is only 20 minutes away; 02:30 is booked.
    expect(slots).toEqual(["2026-12-07T03:00:00.000Z"]);
  });
});

describe("isOpenSlot", () => {
  const open = ["2026-12-07T02:00:00.000Z"];
  it("matches the same instant however it's written", () => {
    expect(isOpenSlot("2026-12-07T02:00:00.000Z", open)).toBe(true);
    expect(isOpenSlot("2026-12-07T09:00:00+07:00", open)).toBe(true);
  });
  it("refuses other times and junk", () => {
    expect(isOpenSlot("2026-12-14T02:00:00.000Z", open)).toBe(false);
    expect(isOpenSlot("not a date", open)).toBe(false);
    expect(isOpenSlot(undefined, open)).toBe(false);
  });
});
