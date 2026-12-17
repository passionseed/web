import { RFW } from "../facts";
import { applicationsOpen, buildCalendar, daysLeftToApply, monthRange, RFW_PROCESS, sessionCount } from "../journey";
import { deadlineLine } from "../applyClock";

/** 10:00 in Bangkok on that day. */
const bkk = (iso: string) => new Date(`${iso}T03:00:00Z`);

describe("buildCalendar", () => {
  const weeks = buildCalendar()!;

  it("runs Monday-first from the start week to the Demo Day week", () => {
    expect(weeks).toHaveLength(5);
    expect(weeks[0].days[0].iso).toBe("2027-01-04");
    expect(weeks[4].days[6].iso).toBe("2027-02-07");
  });

  it("meets Monday, Wednesday and Saturday: 11 sessions, none in the TGAT/TPAT pause", () => {
    expect(sessionCount(weeks)).toBe(11);
    expect(weeks[4].isBreak).toBe(true);
    expect(weeks[4].days.every((d) => d.kind !== "session")).toBe(true);
    // Exam days, 30 January to 1 February, stay free.
    const exams = weeks.flatMap((w) => w.days).filter((d) => d.iso >= "2027-01-30" && d.iso <= "2027-02-01");
    expect(exams.map((d) => d.kind)).toEqual(["break", "break", "break"]);
  });

  it("marks the start and Demo Day", () => {
    expect(weeks[0].days[0]).toMatchObject({ isStart: true, kind: "session" });
    expect(weeks[4].days[5]).toMatchObject({ iso: "2027-02-06", kind: "demo" });
  });

  it("names the months it spans in Buddhist-era years", () => {
    expect(monthRange(weeks)).toBe("ม.ค. 2570 ถึง ก.พ. 2570");
  });

  it("is hidden while a date is unknown", () => {
    expect(buildCalendar({ ...RFW, startsOn: null })).toBeNull();
  });
});

/** A closing day to test with: the page itself has none now. */
const CLOSES = "2026-12-19";

describe("deadline", () => {
  it("counts today and the closing day", () => {
    expect(daysLeftToApply(bkk("2026-12-14"), CLOSES)).toBe(6);
    expect(daysLeftToApply(bkk("2026-12-19"), CLOSES)).toBe(1);
    expect(daysLeftToApply(bkk("2026-12-20"), CLOSES)).toBeNull();
  });

  it("uses Bangkok's date, not UTC's", () => {
    // 23:30 UTC on the 19th is already the 20th in Bangkok.
    expect(daysLeftToApply(new Date("2026-12-19T17:30:00Z"), CLOSES)).toBeNull();
  });

  it("is open only from opening day through closing day", () => {
    const dated = { ...RFW, closesOn: CLOSES };
    expect(applicationsOpen(bkk("2026-12-11"), dated)).toBe(false);
    expect(applicationsOpen(bkk("2026-12-12"), dated)).toBe(true);
    expect(applicationsOpen(bkk("2026-12-19"), dated)).toBe(true);
    expect(applicationsOpen(bkk("2026-12-20"), dated)).toBe(false);
  });

  it("stays open, with no deadline line, when there is no closing day", () => {
    const open = { ...RFW, closesOn: null };
    expect(applicationsOpen(bkk("2026-12-11"), open)).toBe(false);
    expect(applicationsOpen(bkk("2027-03-01"), open)).toBe(true);
    expect(deadlineLine(bkk("2027-03-01"), null)).toBeNull();
  });

  it("says the last day plainly, without dashes", () => {
    expect(deadlineLine(bkk("2026-12-14"), CLOSES)).toContain("เหลืออีก 6 วัน");
    expect(deadlineLine(bkk("2026-12-19"), CLOSES)).toContain("วันนี้วันสุดท้าย");
    expect(deadlineLine(bkk("2026-12-14"), CLOSES)).not.toMatch(/[—–]/);
  });
});

describe("RFW_PROCESS", () => {
  it("has two phases of five checks, Thai without dashes", () => {
    expect(RFW_PROCESS.map((p) => p.checks.length)).toEqual([5, 5]);
    for (const p of RFW_PROCESS) for (const c of p.checks) expect(c.th).not.toMatch(/[—–]/);
  });
});
