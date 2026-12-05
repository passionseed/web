/**
 * The daily usage report's caption and chart labels (usageReport.ts), posted
 * to the staff channel at 22:00 Bangkok time. Numbers only: never a person,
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

export interface CaptionNumbers {
  day: string;
  /** "22:00": the report covers 00:00 to this time. */
  until: string;
  changes: number;
  users: number;
  boards: number;
  /** The busiest ten minutes, null on a day with no saves. */
  peak: { from: string; to: string; count: number } | null;
  /** Database alerts posted today, and the "HH:MM" counting began when the bot started today (null: since midnight). Null: not shown. */
  alerts: { count: number; since: string | null } | null;
}

export const USAGE_REPORT = {
  caption: (n: CaptionNumbers): string => {
    const lines = [`📊 การใช้บอร์ด Elemental วันที่ ${thaiDay(n.day)} (00:00-${n.until})`];
    if (n.changes === 0) {
      lines.push("• วันนี้ยังไม่มีใครแก้บอร์ด");
    } else {
      lines.push(`• แก้บอร์ดรวม ${count(n.changes)} ครั้ง`);
      lines.push(`• คนที่แก้บอร์ด ${count(n.users)} คน ใน ${count(n.boards)} บอร์ด`);
      if (n.peak) lines.push(`• ช่วงที่แน่นสุด ${n.peak.from}-${n.peak.to} แก้ ${count(n.peak.count)} ครั้ง`);
    }
    if (n.alerts) {
      const since = n.alerts.since ? ` (นับตั้งแต่บอทเริ่มใหม่ ${n.alerts.since})` : "";
      lines.push(`• บอทแจ้งเตือนฐานข้อมูล ${count(n.alerts.count)} ครั้ง${since}`);
    }
    return lines.join("\n");
  },
  chart: {
    title: (day: string) => `การแก้บอร์ด Elemental ทุก 10 นาที · ${thaiDay(day)}`,
    yLabel: "ครั้ง",
    xLabel: "เวลา (กรุงเทพฯ)",
  },
  alt: (day: string) => `กราฟจำนวนครั้งที่แก้บอร์ดทุก 10 นาที วันที่ ${thaiDay(day)}`,
};
