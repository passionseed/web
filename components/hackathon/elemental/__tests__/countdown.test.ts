import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";

import { deadlineLineTh, registrationCloseTime, registrationCountdownTh } from "../countdown";
import { thaiDayDate } from "../journey-steps";

/** An instant on Bangkok time (UTC+7). */
const bkk = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`);

describe("registrationCountdownTh", () => {
  const closes = ELEMENTAL.registrationClosesOn;

  it("counts whole Bangkok days to the last day", () => {
    expect(registrationCountdownTh(bkk("2026-11-29", "12:00"))).toBe("เหลืออีก 5 วัน");
    expect(registrationCountdownTh(bkk("2026-12-03", "23:59"))).toBe("เหลืออีก 1 วัน");
  });

  it("turns over at midnight in Bangkok, not at UTC midnight", () => {
    // 1 Dec 00:30 in Bangkok is still 30 Nov in UTC.
    expect(registrationCountdownTh(new Date("2026-11-30T17:30:00Z"))).toBe("เหลืออีก 3 วัน");
    expect(registrationCountdownTh(new Date("2026-11-30T16:59:00Z"))).toBe("เหลืออีก 4 วัน");
  });

  it("says it closes tonight on the last day, with the time from the programme", () => {
    expect(registrationCountdownTh(bkk(closes, "00:01"))).toBe(`ปิดคืนนี้ ${registrationCloseTime()}`);
    expect(registrationCountdownTh(bkk(closes, "23:59"))).toBe("ปิดคืนนี้ 23:59");
  });

  it("returns null once the last day is over", () => {
    expect(registrationCountdownTh(bkk("2026-12-05", "00:00"))).toBeNull();
    expect(registrationCountdownTh(bkk("2026-12-12", "13:00"))).toBeNull();
  });
});

describe("deadlineLineTh", () => {
  it("reads the day and time from facts.ts", () => {
    expect(deadlineLineTh()).toBe(`ปิดรับสมัคร ${thaiDayDate(ELEMENTAL.registrationClosesOn)} ${registrationCloseTime()}`);
    expect(deadlineLineTh()).toBe("ปิดรับสมัคร ศ. 4 ธ.ค. 23:59");
  });
});
