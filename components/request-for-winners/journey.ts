import { formatThaiDate } from "@/lib/content/shift-cohort";

import { RFW } from "./facts";

/**
 * What the 4 weeks help a team do, in two phases, then Demo Day. From Big
 * (2026-12-14): "we will help them do this", pointing at the "Process of
 * Starting Up" lecture slide (test viability, then prepare for launch). The
 * Thai is ours; the English names are the terms teams will meet in a pitch.
 * Which week covers which phase is not decided, so the page shows phases,
 * not weeks.
 */
export const RFW_PROCESS = [
  {
    key: "viability",
    titleTh: "ไปต่อได้จริงไหม",
    titleEn: "Test viability",
    checks: [
      { th: "มีคนเจอปัญหานี้จริง และยังไม่มีใครแก้ได้ดี", en: "Real unmet need" },
      { th: "ตลาดใหญ่พอให้โตได้", en: "Big market" },
      { th: "คู่แข่งยังทำได้ไม่ดี", en: "Weak competition" },
      { th: "มีกลุ่มคนที่ยังไม่มีใครดูแล", en: "Underserved segment" },
      { th: "บอกได้ในประโยคเดียวว่าทำไมต้องเป็นเรา", en: "Clear value proposition" },
    ],
  },
  {
    key: "launch",
    titleTh: "พร้อมเปิดตัวหรือยัง",
    titleEn: "Prepare for launch",
    checks: [
      { th: "หาเงินจากอะไร", en: "Business model" },
      { th: "หาลูกค้ากลุ่มแรกที่ไหน อย่างไร", en: "Go-to-market plan" },
      { th: "ขายได้หนึ่งชิ้น ได้กำไรเท่าไร", en: "Unit economics" },
      { th: "ตัวเลขรายรับรายจ่าย", en: "Financials" },
      { th: "ต้องการอะไรต่อ และลดความเสี่ยงอย่างไร", en: "The ask and de-risking plan" },
    ],
  },
] as const;

export type CalendarDay = {
  iso: string;
  day: number;
  kind: "session" | "demo" | "break" | "off";
  isStart: boolean;
};
/** `isBreak`: the TGAT/TPAT pause; `isHoliday`: the New Year week. Both weeks have no sessions. */
export type CalendarWeek = { days: CalendarDay[]; isBreak: boolean; isHoliday: boolean };

const MONTHS_TH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

function parse(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}
function toIso(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Monday-first weeks from the week of the start date to the week of Demo Day,
 * each day marked as a session, the Demo Day, a break day or a day off.
 * Null while any date it needs is unknown.
 */
export function buildCalendar(facts = RFW): CalendarWeek[] | null {
  const { startsOn, demoDayOn, sessionWeekdays } = facts;
  if (!startsOn || !demoDayOn || !sessionWeekdays) return null;
  const start = parse(startsOn);
  const end = parse(demoDayOn);
  const first = new Date(start);
  first.setUTCDate(first.getUTCDate() - ((first.getUTCDay() + 6) % 7));

  const cancelled = (iso: string) => facts.cancelledOn.includes(iso);
  const inBreak = (iso: string) =>
    Boolean(facts.breakFrom && facts.breakTo && iso >= facts.breakFrom && iso <= facts.breakTo);
  const inHoliday = (iso: string) =>
    Boolean(facts.holidayFrom && facts.holidayTo && iso >= facts.holidayFrom && iso <= facts.holidayTo);

  const weeks: CalendarWeek[] = [];
  for (const cursor = new Date(first); cursor <= end; ) {
    const days: CalendarDay[] = [];
    for (let i = 0; i < 7; i++, cursor.setUTCDate(cursor.getUTCDate() + 1)) {
      const iso = toIso(cursor);
      let kind: CalendarDay["kind"] = "off";
      if (iso === demoDayOn) kind = "demo";
      else if (inBreak(iso) || inHoliday(iso)) kind = "break";
      else if (iso >= startsOn && iso < demoDayOn && !cancelled(iso) && sessionWeekdays.includes(cursor.getUTCDay())) kind = "session";
      days.push({
        iso,
        day: cursor.getUTCDate(),
        kind,
        isStart: iso === startsOn || iso === facts.secondStartsOn,
      });
    }
    weeks.push({
      days,
      isBreak: days.filter((d) => inBreak(d.iso)).length >= 5,
      isHoliday: days.filter((d) => inHoliday(d.iso)).length >= 5,
    });
  }
  return weeks;
}

/** "ธ.ค. 2569 ถึง ม.ค. 2570": the months the grid spans, Buddhist-era years. */
export function monthRange(weeks: CalendarWeek[]): string {
  const label = (iso: string) => `${MONTHS_TH[Number(iso.slice(5, 7)) - 1]} ${Number(iso.slice(0, 4)) + 543}`;
  const first = label(weeks[0].days[0].iso);
  const last = label(weeks[weeks.length - 1].days[6].iso);
  return first === last ? first : `${first} ถึง ${last}`;
}

/** How many live sessions the calendar holds (Demo Day not counted). */
export function sessionCount(weeks: CalendarWeek[]): number {
  return weeks.reduce((n, w) => n + w.days.filter((d) => d.kind === "session").length, 0);
}

/**
 * "14 ครั้ง", or with a second start one count for each start day. Counts only
 * sessions, so the holiday and the break add nothing.
 */
export function sessionsLineTh(weeks: CalendarWeek[], facts = RFW): string {
  const all = sessionCount(weeks);
  const second = facts.secondStartsOn;
  if (!facts.startsOn || !second) return `${all} ครั้ง`;
  const fromSecond = weeks.flatMap((w) => w.days).filter((d) => d.kind === "session" && d.iso >= second).length;
  return `เริ่ม ${formatThaiDate(facts.startsOn, false)} ${all} ครั้ง เริ่ม ${formatThaiDate(second, false)} ${fromSecond} ครั้ง`;
}

/** Today's date in Bangkok, as YYYY-MM-DD. */
export function bangkokIso(now: Date): string {
  return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Days left to apply, counting today: 1 on the closing day itself. Null when
 * the close date is unknown or has passed.
 */
export function daysLeftToApply(now: Date, closesOn = RFW.closesOn): number | null {
  if (!closesOn) return null;
  const today = parse(bangkokIso(now));
  const diff = Math.round((parse(closesOn).getTime() - today.getTime()) / 86_400_000) + 1;
  return diff >= 1 ? diff : null;
}

/** True from the day applications open through the closing day, Bangkok time. */
export function applicationsOpen(now: Date, facts = RFW): boolean {
  const today = bangkokIso(now);
  if (facts.opensOn && today < facts.opensOn) return false;
  // No closing day: open from the opening day on.
  if (!facts.closesOn) return true;
  return daysLeftToApply(now, facts.closesOn) !== null;
}
