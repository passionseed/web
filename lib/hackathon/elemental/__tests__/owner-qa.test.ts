import { mentorCellsSummary, parseQaSessionCell, qaSessionCell } from "../owner-mentor";
import {
  OWNER_QA_ROLE_TEXT,
  QA_PICK_CLOSES_AT,
  checkQaPick,
  checkQaStaff,
  findQaClash,
  ownerQaSavedMessage,
  parseOwnerQaRecord,
  qaOverlapPairs,
  qaOverlaps,
  qaPartsOf,
  qaPickOpen,
  qaStartTaken,
  qaStartTimes,
} from "../owner-qa";

const at = (date: string, time: string, minutes: number, org = "org-a") => ({ org, startsAt: `${date}T${time}:00+07:00`, minutes });

describe("the slot rules", () => {
  it("offers starts every 30 minutes from 09:00, ending by 21:00", () => {
    const half = qaStartTimes(30);
    expect(half[0]).toBe("09:00");
    expect(half[1]).toBe("09:30");
    expect(half.at(-1)).toBe("20:30");
    expect(half).toHaveLength(24);
    const hour = qaStartTimes(60);
    expect(hour.at(-1)).toBe("20:00");
    expect(hour).toHaveLength(23);
  });

  it("accepts a day on 6 to 9 Dec, a 30-minute step inside the window, and 30 or 60 minutes", () => {
    expect(checkQaPick({ date: "2026-12-06", time: "14:30", minutes: 60 })).toEqual({
      ok: true,
      value: { date: "2026-12-06", time: "14:30", minutes: 60, startsAt: "2026-12-06T14:30:00+07:00" },
    });
    expect(checkQaPick({ date: "2026-12-09", time: "20:30", minutes: 30 }).ok).toBe(true);
  });

  it("refuses other days, off-step or out-of-window starts, and other lengths", () => {
    expect(checkQaPick({ date: "2026-12-05", time: "10:00", minutes: 30 }).ok).toBe(false);
    expect(checkQaPick({ date: "2026-12-10", time: "10:00", minutes: 30 }).ok).toBe(false);
    expect(checkQaPick({ date: "2026-12-06", time: "10:15", minutes: 30 }).ok).toBe(false);
    expect(checkQaPick({ date: "2026-12-06", time: "08:30", minutes: 30 }).ok).toBe(false);
    // A 1-hour session at 20:30 would end at 21:30.
    expect(checkQaPick({ date: "2026-12-06", time: "20:30", minutes: 60 }).ok).toBe(false);
    expect(checkQaPick({ date: "2026-12-06", time: "10:00", minutes: 45 }).ok).toBe(false);
    expect(checkQaPick({ date: "2026-12-06", time: "10:00", minutes: "30" }).ok).toBe(false);
    expect(checkQaPick(null).ok).toBe(false);
  });

  it("finds overlaps but lets sessions run back to back", () => {
    expect(qaOverlaps(at("2026-12-06", "14:00", 60), at("2026-12-06", "14:30", 30))).toBe(true);
    expect(qaOverlaps(at("2026-12-06", "14:30", 30), at("2026-12-06", "14:00", 60))).toBe(true);
    expect(qaOverlaps(at("2026-12-06", "14:00", 60), at("2026-12-06", "15:00", 30))).toBe(false);
    expect(qaOverlaps(at("2026-12-06", "14:00", 30), at("2026-12-06", "13:30", 30))).toBe(false);
    expect(qaOverlaps(at("2026-12-06", "14:00", 60), at("2026-12-07", "14:00", 60))).toBe(false);
  });

  it("greys out starts that would overlap someone else's session, for the chosen length", () => {
    const taken = [at("2026-12-07", "15:00", 60, "org-b")];
    expect(qaStartTaken("2026-12-07", "14:30", 30, taken)).toBe(false);
    expect(qaStartTaken("2026-12-07", "14:30", 60, taken)).toBe(true);
    expect(qaStartTaken("2026-12-07", "15:30", 30, taken)).toBe(true);
    expect(qaStartTaken("2026-12-07", "16:00", 60, taken)).toBe(false);
    expect(findQaClash(at("2026-12-07", "15:30", 30), taken)?.org).toBe("org-b");
  });

  it("lists every overlapping pair for the admin warning", () => {
    const pairs = qaOverlapPairs([at("2026-12-06", "10:00", 60, "a"), at("2026-12-06", "10:30", 30, "b"), at("2026-12-06", "11:00", 30, "c")]);
    expect(pairs.map(([x, y]) => `${x.org}+${y.org}`)).toEqual(["a+b"]);
  });

  it("closes picking at the start of Sat 5 Dec, Bangkok time", () => {
    expect(QA_PICK_CLOSES_AT.toISOString()).toBe("2026-12-04T17:00:00.000Z");
    expect(qaPickOpen(new Date("2026-12-04T23:59:59+07:00"))).toBe(true);
    expect(qaPickOpen(new Date("2026-12-05T00:00:00+07:00"))).toBe(false);
  });

  it("reads the Bangkok date and time back from a stored start", () => {
    expect(qaPartsOf("2026-12-08T09:30:00+07:00")).toEqual({ date: "2026-12-08", time: "09:30" });
    expect(qaPartsOf("2026-12-08T02:30:00.000Z")).toEqual({ date: "2026-12-08", time: "09:30" });
  });
});

describe("staff fields", () => {
  it("takes a Google Meet link, cleaned, or nothing", () => {
    expect(checkQaStaff({ host: "  Pim  ", meetUrl: "https://meet.google.com/abc-defg-hij?authuser=1" })).toEqual({
      ok: true,
      value: { host: "Pim", meetUrl: "https://meet.google.com/abc-defg-hij" },
    });
    expect(checkQaStaff({ host: "", meetUrl: "" })).toEqual({ ok: true, value: { host: "", meetUrl: null } });
  });

  it("refuses anything that isn't a Meet link, and odd host names", () => {
    for (const meetUrl of ["http://meet.google.com/abc-defg-hij", "https://meet.google.com.evil.test/abc", "https://zoom.us/j/1", "meet.google.com/abc-defg-hij", "https://meet.google.com/", "javascript:alert(1)"]) {
      expect(checkQaStaff({ host: "", meetUrl }).ok).toBe(false);
    }
    expect(checkQaStaff({ host: "<b>x</b>", meetUrl: "" }).ok).toBe(false);
    expect(checkQaStaff({ host: "x".repeat(81), meetUrl: "" }).ok).toBe(false);
  });
});

describe("the stored record", () => {
  it("parses what the route saves and refuses anything else", () => {
    const record = { v: 1, org: "breathe-bkk", element: "air", startsAt: "2026-12-06T14:30:00+07:00", minutes: 60, savedAt: "2026-12-02T01:00:00.000Z" };
    expect(parseOwnerQaRecord(record)).toEqual(record);
    expect(parseOwnerQaRecord({ ...record, minutes: 45 })).toBeNull();
    expect(parseOwnerQaRecord({ ...record, org: "../x" })).toBeNull();
    expect(parseOwnerQaRecord({ ...record, element: "metal" })).toEqual({ ...record, element: null });
    expect(parseOwnerQaRecord(null)).toBeNull();
  });
});

describe("the owner page's checklist line", () => {
  it("carries the session as one cell and summarises it in Thai", () => {
    const cell = qaSessionCell({ startsAt: "2026-12-06T14:30:00+07:00", minutes: 60 });
    expect(cell).toBe("2026-12-06T14:30/60");
    expect(parseQaSessionCell(cell)).toEqual({ startsAt: "2026-12-06T14:30:00+07:00", minutes: 60 });
    expect(mentorCellsSummary([cell])).toBe("Q&A อา. 6 ธ.ค. 14:30 ถึง 15:30");
    expect(mentorCellsSummary([])).toBe("ยังไม่ได้เลือกเวลา");
    // Old hour cells still read as hours.
    expect(parseQaSessionCell("2026-12-06T09")).toBeNull();
  });

  it("uses the approved role text word for word", () => {
    expect(OWNER_QA_ROLE_TEXT).toBe(
      "เปิด Q&A ให้น้อง ๆ: เลือก 1 ช่วง 30 นาทีถึง 1 ชั่วโมง ระหว่าง 6 ถึง 9 ธ.ค. น้อง ๆ หลายทีมเข้ามาฟังและถามพร้อมกันออนไลน์ มีทีมงานอยู่ด้วยทุกครั้ง"
    );
  });
});

describe("ownerQaSavedMessage", () => {
  it("tells the team when and how long, with the admin link, and no contact details", () => {
    const text = ownerQaSavedMessage({ org: "breathe-bkk", element: "air", startsAt: "2026-12-06T14:30:00+07:00", minutes: 60, moved: false, adminUrl: "https://x.test/qa" });
    expect(text).toContain("**breathe-bkk** (air)");
    expect(text).toContain("14:30");
    expect(text).toContain("60 min");
    expect(text).toContain("https://x.test/qa");
    expect(text).not.toContain("@");
  });
});
