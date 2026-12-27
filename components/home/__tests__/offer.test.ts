import { RFW } from "@/components/request-for-winners/facts";
import { SHIFT_COHORT_3 } from "@/lib/content/shift-cohort";
import { costLine, offerFacts } from "../offer";

const noon = (day: string) => new Date(`${day}T12:00:00+07:00`);

describe("offerFacts", () => {
  it("says when SHIFT High starts until the day it does, then stops", () => {
    const start = RFW.startsOn as string;
    expect(offerFacts({ kind: "shift-high" }, noon(start)).some((f) => f.startsWith("เริ่ม "))).toBe(true);
    expect(offerFacts({ kind: "shift-high" }, noon("2027-01-20")).some((f) => f.startsWith("เริ่ม "))).toBe(false);
  });

  it("uses an open round's own dates and price", () => {
    expect(offerFacts({ kind: "shift", cohort: SHIFT_COHORT_3 }, noon("2026-11-05"))).toContain(`฿${SHIFT_COHORT_3.priceBaht}`);
  });

  it("names no price while there is none to pay", () => {
    expect(offerFacts({ kind: "shift-next" }, noon("2026-12-01")).join()).not.toContain("฿");
  });
});

describe("costLine", () => {
  it("is left out while the price is unknown", () => {
    expect(costLine({ ...RFW, priceBaht: null })).toBeNull();
  });
});
