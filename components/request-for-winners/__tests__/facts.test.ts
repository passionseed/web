import {
  RFW,
  maybeThaiDate,
  opensLine,
  priceLine,
  startsLineTh,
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

  it("starts on 21 December, can also be joined on 4 January, with one Demo Day after TGAT/TPAT", () => {
    expect(RFW.startsOn).toBe("2026-12-21");
    expect(RFW.secondStartsOn).toBe("2027-01-04");
    expect(RFW.secondEndsOn).toBeNull();
    expect(RFW.demoDayOn).toBe("2027-02-06");
    expect(startsLineTh()).toBe("21 ธ.ค. หรือ 4 ม.ค.");
    expect(startsLineTh(true)).toMatch(/21 ธ\.ค\. 2569 หรือ .+4 ม\.ค\. 2570$/);
    expect(priceLine(RFW.priceBaht)).toBe("฿499");
    expect(RFW.scheduleTh).not.toMatch(/[—–]/);
  });

  it("leaves the New Year week open until someone decides it", () => {
    expect([RFW.unsetFrom, RFW.unsetTo]).toEqual(["2026-12-28", "2027-01-03"]);
    expect(RFW.scheduleTh).toContain("ปีใหม่");
  });
});

describe("journey copy", () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { rfwNextSteps } = require("../RfwNextSteps");
  const { parentShareText, parentShareUrl } = require("../RfwParentShare");
  const { parentPriceLine } = require("../RfwParentPage");
  const { firstSessionLine } = require("../RfwWelcomePage");
  /* eslint-enable @typescript-eslint/no-require-imports */

  it("tells people what happens next from the facts, without em dashes", () => {
    const steps: string[] = rfwNextSteps();
    expect(steps).toHaveLength(3);
    expect(steps[1]).toContain("฿499");
    expect(steps[2]).toContain("19:00");
    expect(firstSessionLine()).toMatch(/21 ธ\.ค\. 2569 หรือ .+4 ม\.ค\. 2570 เวลา 19:00 น\.$/);
    for (const line of [...steps, parentShareText(), parentPriceLine(), firstSessionLine()]) {
      expect(line).not.toMatch(/[—–]/);
    }
  });

  it("tags the parent link so a parent's visit counts in the funnel", () => {
    const url = new URL(parentShareUrl("https://www.passionseed.org", "ig"));
    expect(url.pathname).toBe("/request-for-winners/parent");
    expect(url.searchParams.get("utm_source")).toBe("ig");
    expect(url.searchParams.get("utm_medium")).toBe("parent_share");
    expect(new URL(parentShareUrl("https://x.org", undefined)).searchParams.get("utm_source")).toBe("parent_share");
  });
});
