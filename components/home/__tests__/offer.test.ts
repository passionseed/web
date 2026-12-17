import { RFW } from "@/components/request-for-winners/facts";
import { SHIFT_COHORT_3 } from "@/lib/content/shift-cohort";
import { costLine, meetingLine, offerLines } from "../offer";

const noon = (day: string) => new Date(`${day}T12:00:00+07:00`);

describe("offerLines", () => {
  it("says when SHIFT High starts until the day it does, then stops", () => {
    const start = RFW.startsOn as string;
    expect(offerLines({ kind: "shift-high" }, noon(start)).facts.some((f) => f.startsWith("เริ่ม "))).toBe(true);
    expect(offerLines({ kind: "shift-high" }, noon("2027-01-20")).facts.some((f) => f.startsWith("เริ่ม "))).toBe(false);
  });

  it("uses an open round's own dates and price", () => {
    const offer = offerLines({ kind: "shift", cohort: SHIFT_COHORT_3 }, noon("2026-11-05"));
    expect(offer.name).toContain("SHIFT[3]");
    expect(offer.facts).toContain(`฿${SHIFT_COHORT_3.priceBaht}`);
  });

  it("names no price while there is none to pay", () => {
    expect(offerLines({ kind: "shift-next" }, noon("2026-12-01")).facts.join()).not.toContain("฿");
  });
});

describe("lines from facts.ts", () => {
  it("leave the line out while a fact is unknown", () => {
    expect(meetingLine({ ...RFW, sessionTime: null })).toBeNull();
    expect(costLine({ ...RFW, priceBaht: null })).toBeNull();
  });
});
