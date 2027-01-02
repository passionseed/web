import { ROUND_1_WINDOWS, TCAS_DATES, type UniversityWindow } from "@/lib/content/tcas-dates";
import { stillAhead, timeLeft, windowRow } from "@/lib/me/time";
import { dateRange } from "@/lib/me/when";

const at = (day: string, time = "12:00") => new Date(`${day}T${time}:00+07:00`);
const names = (rows: { what: string }[]) => rows.map((r) => r.what);

test("ม.6: portfolio is closing now, then the next two national dates", () => {
  const time = timeLeft(70, at("2027-01-02"));
  expect(time).toMatchObject({ answered: true, grade: "m6", title: "รอบพอร์ตกำลังทยอยปิด" });
  expect(time.dates.map((d) => `${d.what} ${d.when}`)).toEqual(["สมัครสอบ A-Level 14–20 ม.ค.", "สอบ TGAT/TPAT2-5 30 ม.ค.–1 ก.พ."]);
});

test("ม.5 and ม.4 get a time and no date: there is no official calendar for them", () => {
  for (const [year, title] of [[71, "รอบพอร์ตของคุณเปิดปีการศึกษาหน้า"], [72, "ยังมีเวลาประมาณ 2 ปี"]] as const) {
    const time = timeLeft(year, at("2027-01-02"));
    expect(time).toMatchObject({ title, dates: [], windows: [] });
    expect(time.text).toContain(`TCAS${year}`);
    expect(time.text).not.toMatch(/ม\.ค\.|ส\.ค\./);
  }
});

test("อื่นๆ and a TCAS year that is over get no countdown, and aren't asked again", () => {
  expect(timeLeft("other", at("2027-01-02"))).toMatchObject({ answered: true, grade: "other", title: null, dates: [], windows: [] });
  expect(timeLeft(69, at("2027-01-02"))).toMatchObject({ answered: true, grade: null, title: null, dates: [], windows: [] });
  expect(timeLeft(70, at("2027-06-16"))).toMatchObject({ answered: true, title: null, dates: [] });
  expect(timeLeft(null, at("2027-01-02"))).toMatchObject({ answered: false, title: null });
});

test("round 4 still shows after the school year has changed", () => {
  expect(names(timeLeft(70, at("2027-05-20")).dates)).toEqual(["รอบ 4 Direct Admission"]);
  expect(names(timeLeft(70, at("2027-06-15", "23:59")).dates)).toEqual(["รอบ 4 Direct Admission"]);
});

test("a ม.6 whose calendar we haven't read is sent to mytcas.com, with no made-up date", () => {
  const time = timeLeft(71, at("2027-06-01"));
  expect(time).toMatchObject({ grade: "m6", dates: [], windows: [], more: { href: "https://www.mytcas.com/" } });
});

test("a national date shows through its last day and is gone the next", () => {
  expect(names(timeLeft(70, at("2027-01-20", "23:59")).dates)[0]).toBe("สมัครสอบ A-Level");
  expect(names(timeLeft(70, at("2027-01-21", "00:00")).dates)[0]).toBe("สอบ TGAT/TPAT2-5");
  // Round 2 has no national closing day, so only its first day counts.
  expect(names(timeLeft(70, at("2027-03-13")).dates)).toEqual(["สอบ A-Level", "รอบ 2 Quota ทยอยเปิดรับ"]);
  expect(names(timeLeft(70, at("2027-03-14")).dates)).toEqual(["สอบ A-Level", "สมัครรอบ 3 Admission"]);
});

describe("university windows, round 1", () => {
  const shown = (day: string, time?: string) => names(timeLeft(70, at(day, time)).windows);
  const KMITL = "สจล.";
  const KU = "ม.เกษตร บางเขน รอบ 1.2";
  const KKU = "ม.ขอนแก่น รอบ 1.2";

  test("each is there on its closing day and gone the next", () => {
    expect(shown("2027-01-28", "23:59")).toEqual([KMITL, KU, KKU]);
    expect(shown("2027-01-29", "00:00")).toEqual([KU, KKU]);
    expect(shown("2027-02-04", "23:59")).toEqual([KU, KKU]);
    expect(shown("2027-02-05", "00:00")).toEqual([KKU]);
    expect(shown("2027-02-15", "23:59")).toEqual([KKU]);
    expect(shown("2027-02-16", "00:00")).toEqual([]);
  });

  test("the title stops saying portfolios are closing once they have", () => {
    expect(timeLeft(70, at("2027-02-16")).title).toBe("ยังมีรอบถัดไป");
  });

  test("Khon Kaen shows the day it opens in January, and never reads as open before it", () => {
    const kku = (day: string) => timeLeft(70, at(day)).windows.find((w) => w.what === KKU)!;
    expect(kku("2027-01-05").when).toBe("ยังไม่เปิด · 10–15 ก.พ.");
    expect(kku("2027-02-09").when).toBe("ยังไม่เปิด · 10–15 ก.พ.");
    expect(JSON.stringify(kku("2027-01-05"))).not.toMatch(/ยังเปิด|ยังรับ|ถึง/);
    expect(kku("2027-02-10").when).toBe("ถึง 15 ก.พ.");
  });

  test("only ม.6 sees them", () => {
    for (const year of [71, 72, "other", null] as const) expect(timeLeft(year, at("2027-01-05")).windows).toEqual([]);
  });

  test("the structure works for any university (made-up one)", () => {
    const made: UniversityWindow = { university: "ม.สมมติ", start: "2030-01-30", end: "2030-02-02", note: "n", source: "https://example.com", checked: "2030-01-01" };
    expect(windowRow(made, "2030-01-29")).toEqual({ what: "ม.สมมติ", when: "ยังไม่เปิด · 30 ม.ค.–2 ก.พ.", note: "n", href: "https://example.com" });
    expect(stillAhead([made], "2030-02-02")).toHaveLength(1);
    expect(stillAhead([made], "2030-02-03")).toHaveLength(0);
    expect(stillAhead(undefined, "2030-02-03")).toEqual([]);
  });
});

test("every entry names an official page, the day it was checked, and days in order", () => {
  const entries = [...Object.values(TCAS_DATES), ...Object.values(ROUND_1_WINDOWS)].flat();
  for (const { source, checked, start, end } of entries) {
    expect(source).toMatch(/^https:\/\/(www\.mytcas\.com|assets\.mytcas\.com|www\.reg\.kmitl\.ac\.th|www\.admission\.ku\.ac\.th|admissions\.kku\.ac\.th)\//);
    for (const day of [checked, start, end ?? start]) expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(start <= (end ?? start)).toBe(true);
  }
  for (const list of Object.values(TCAS_DATES)) expect(list.map((d) => d.start)).toEqual(list.map((d) => d.start).sort());
});

test("dates read the Thai way", () => {
  expect(dateRange("2027-01-14", "2027-01-20")).toBe("14–20 ม.ค.");
  expect(dateRange("2027-01-30", "2027-02-01")).toBe("30 ม.ค.–1 ก.พ.");
  expect(dateRange("2027-02-13", "2027-02-13")).toBe("13 ก.พ.");
  expect(dateRange("2027-03-13", null)).toBe("13 มี.ค. เป็นต้นไป");
});
