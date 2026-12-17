/**
 * The daily usage report's caption and chart labels (usageReport.ts), posted
 * to the staff channel at 22:00 Bangkok time for the 24 hours before it
 * (22:00 the day before to 22:00 today). Numbers only: never a person,
 * a team, a board or anything a student wrote.
 *
 * [TH-REVIEW] every Thai line: functional wording, for Big's check.
 */

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** "2026-12-05" → "5 ธ.ค." */
export function thaiDay(day: string): string {
  const [, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[(m ?? 1) - 1] ?? ""}`.trim();
}

/** 1234 → "1,234" */
export function count(n: number): string {
  return Math.max(0, Math.round(n)).toLocaleString("en-US");
}

/** A Bangkok wall-clock moment: "2026-12-05" and "22:00". */
export interface BangkokMoment {
  day: string;
  time: string;
}

/** "22:00 น. 5 ธ.ค." */
export function moment(m: BangkokMoment): string {
  return `${m.time} น. ${thaiDay(m.day)}`;
}

export interface CaptionNumbers {
  /** The 24 hours the report covers: from (in) to until (out), in Bangkok time. */
  from: BangkokMoment;
  until: BangkokMoment;
  changes: number;
  users: number;
  boards: number;
  /** The busiest ten minutes, null when nobody saved. */
  peak: { day: string; from: string; to: string; count: number } | null;
  /** Database alerts posted in the window, and the "HH:MM" counting began when the bot started inside it (null: the whole window). Null: not shown. */
  alerts: { count: number; since: string | null } | null;
}

export const USAGE_REPORT = {
  caption: (n: CaptionNumbers): string => {
    const lines = [`📊 การใช้บอร์ด Elemental ใน 24 ชั่วโมงที่ผ่านมา`, `ตั้งแต่ ${moment(n.from)} ถึง ${moment(n.until)}`];
    if (n.changes === 0) {
      lines.push("• ช่วงนี้ไม่มีใครแก้บอร์ด");
    } else {
      lines.push(`• แก้บอร์ดรวม ${count(n.changes)} ครั้ง`);
      lines.push(`• คนที่แก้บอร์ด ${count(n.users)} คน ใน ${count(n.boards)} บอร์ด`);
      if (n.peak) lines.push(`• ช่วงที่แน่นสุด ${n.peak.from}-${n.peak.to} น. ${thaiDay(n.peak.day)} แก้ ${count(n.peak.count)} ครั้ง`);
    }
    if (n.alerts) {
      const since = n.alerts.since ? ` (นับตั้งแต่บอทเริ่มใหม่ ${n.alerts.since} น.)` : "";
      lines.push(`• บอทแจ้งเตือนฐานข้อมูล ${count(n.alerts.count)} ครั้ง${since}`);
    }
    return lines.join("\n");
  },
  chart: {
    title: (from: BangkokMoment, until: BangkokMoment) => `การแก้บอร์ด Elemental ทุก 10 นาที · ${moment(from)} ถึง ${moment(until)}`,
    yLabel: "ครั้ง",
    xLabel: "เวลา (กรุงเทพฯ)",
  },
  alt: (from: BangkokMoment, until: BangkokMoment) => `กราฟจำนวนครั้งที่แก้บอร์ดทุก 10 นาที ตั้งแต่ ${moment(from)} ถึง ${moment(until)}`,
};
