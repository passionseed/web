import {
  RFW,
  maybeThaiDate,
  opensLine,
  priceLine,
  thaiDateWithYear,
  weekLines,
} from "../facts";

describe("Request for Winners facts", () => {
  it("prints a date with weekday and Buddhist-era year", () => {
    expect(thaiDateWithYear("2026-12-12")).toMatch(/12 .+ 2569$/);
  });

  it("opens on Elemental's Demo Day and sends students to a live form", () => {
    expect(RFW.opensOn).toBe("2026-12-12");
    expect(opensLine()).toMatch(/12 .+ 2569$/);
    expect(RFW.applyUrl).toBe("/shift/high");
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

  it("prints the schedule Big set on 2026-12-14", () => {
    expect(RFW.startsOn).toBe("2026-12-21");
    expect(RFW.demoDayOn).toBe("2027-01-23");
    expect(priceLine(RFW.priceBaht)).toBe("฿499");
    expect(RFW.scheduleTh).not.toMatch(/[—–]/);
  });
});
