import { RFW } from "../facts";
import { applicationsOpen, buildCalendar, daysLeftToApply, monthRange, RFW_PROCESS, sessionCount } from "../journey";
import { deadlineLine } from "../applyClock";

/** 10:00 in Bangkok on that day. */
const bkk = (iso: string) => new Date(`${iso}T03:00:00Z`);

describe("buildCalendar", () => {
  const weeks = buildCalendar()!;

  it("runs Monday-first from the start week to the Demo Day week", () => {
    expect(weeks).toHaveLength(5);
    expect(weeks[0].days[0].iso).toBe("2026-12-21");
    expect(weeks[4].days[6].iso).toBe("2027-01-24");
  });

  it("meets Monday, Wednesday and Saturday: 11 sessions, none in the New Year break", () => {
    expect(sessionCount(weeks)).toBe(11);
    expect(weeks[1].isBreak).toBe(true);
    expect(weeks[1].days.every((d) => d.kind !== "session")).toBe(true);
  });

  it("marks the start and Demo Day", () => {
    expect(weeks[0].days[0]).toMatchObject({ isStart: true, kind: "session" });
    expect(weeks[4].days[5]).toMatchObject({ iso: "2027-01-23", kind: "demo" });
  });

  it("names the months it spans in Buddhist-era years", () => {
    expect(monthRange(weeks)).toBe("ธ.ค. 2569 ถึง ม.ค. 2570");
  });

  it("is hidden while a date is unknown", () => {
    expect(buildCalendar({ ...RFW, startsOn: null })).toBeNull();
  });
});

describe("deadline", () => {
  it("counts today and the closing day", () => {
    expect(daysLeftToApply(bkk("2026-12-14"))).toBe(6);
    expect(daysLeftToApply(bkk("2026-12-19"))).toBe(1);
    expect(daysLeftToApply(bkk("2026-12-20"))).toBeNull();
  });

  it("uses Bangkok's date, not UTC's", () => {
    // 23:30 UTC on the 19th is already the 20th in Bangkok.
    expect(daysLeftToApply(new Date("2026-12-19T17:30:00Z"))).toBeNull();
  });

  it("is open only from opening day through closing day", () => {
    expect(applicationsOpen(bkk("2026-12-11"))).toBe(false);
    expect(applicationsOpen(bkk("2026-12-12"))).toBe(true);
    expect(applicationsOpen(bkk("2026-12-19"))).toBe(true);
    expect(applicationsOpen(bkk("2026-12-20"))).toBe(false);
  });

  it("says the last day plainly, without dashes", () => {
    expect(deadlineLine(bkk("2026-12-14"))).toContain("เหลืออีก 6 วัน");
    expect(deadlineLine(bkk("2026-12-19"))).toContain("วันนี้วันสุดท้าย");
    expect(deadlineLine(bkk("2026-12-14"))).not.toMatch(/[—–]/);
  });
});

describe("RFW_PROCESS", () => {
  it("has two phases of five checks, Thai without dashes", () => {
    expect(RFW_PROCESS.map((p) => p.checks.length)).toEqual([5, 5]);
    for (const p of RFW_PROCESS) for (const c of p.checks) expect(c.th).not.toMatch(/[—–]/);
  });
});
