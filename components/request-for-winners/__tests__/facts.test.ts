import {
  RFW,
  acceptingApplications,
  maybeThaiDate,
  priceLine,
  startsLine,
  startsShort,
  thaiDateWithYear,
  weekLines,
} from "../facts";

describe("Request for Winners facts", () => {
  it("lives at /rfw", () => {
    expect(RFW.path).toBe("/rfw");
  });

  it("prints a date with weekday and Buddhist-era year", () => {
    expect(thaiDateWithYear("2026-12-12")).toMatch(/12 .+ 2569$/);
  });

  it("starts after Elemental's Demo Day until a start date is set, with no guessed date", () => {
    expect(RFW.startsOn).toBeNull();
    expect(startsLine()).toMatch(/^หลัง Demo Day ของ Elemental \(.*12 .+ 2569\)$/);
    expect(startsShort()).toMatch(/^หลัง 12 /);
    expect(startsLine("2026-12-19")).toMatch(/19 .+ 2569$/);
  });

  it("takes applications until the closing day ends in Bangkok", () => {
    const facts = { applicationsOpen: true, closesOn: "2026-12-20" };
    // 23:59 on the 20th in Bangkok is 16:59 UTC.
    expect(acceptingApplications(new Date("2026-12-20T16:59:00Z"), facts)).toBe(true);
    expect(acceptingApplications(new Date("2026-12-20T17:01:00Z"), facts)).toBe(false);
    expect(acceptingApplications(new Date("2027-06-01T00:00:00Z"), { applicationsOpen: true, closesOn: null })).toBe(true);
    expect(acceptingApplications(new Date("2026-12-06T00:00:00Z"), { applicationsOpen: false, closesOn: null })).toBe(false);
  });

  it("leaves unknown dates and prices empty instead of guessing", () => {
    expect(maybeThaiDate(null)).toBeNull();
    expect(priceLine(null)).toBeNull();
  });

  it("formats a known price", () => {
    expect(priceLine(0)).toBe("ฟรี");
    expect(priceLine(1500)).toBe("฿1,500");
  });

  it("gives one line per week, empty where a week isn't planned", () => {
    expect(weekLines(4, null)).toEqual([null, null, null, null]);
    expect(weekLines(3, ["a"])).toEqual(["a", null, null]);
  });
});
