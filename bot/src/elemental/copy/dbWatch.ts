/**
 * The database watchdog's staff notes (dbWatch.ts), posted to the staff
 * channel. Numbers only: never a team, a person or a board.
 *
 * [TH-REVIEW] every Thai line: functional wording, for Big's check.
 */

/** Seconds with one decimal, from milliseconds. */
function secs(ms: number): string {
  return (Math.round(ms / 100) / 10).toFixed(1);
}

export const DB_WATCH = {
  alert: "⚠️ ฐานข้อมูลเริ่มมีปัญหา เว็บและบอร์ดอาจช้าหรือใช้ไม่ได้ ส่งต่อให้ทีมเทคดูด่วน",
  more: "⚠️ ฐานข้อมูลมีปัญหาเพิ่ม",
  clear: (minutes: number) => `✅ ฐานข้อมูลกลับมาปกติแล้ว หลังมีปัญหาราว ${minutes} นาที`,
  restarted: "ℹ️ ฐานข้อมูลเพิ่งรีสตาร์ต ระหว่างนั้นเว็บและบอทอาจใช้ไม่ได้ 1-2 นาที",
  problem: {
    down: (minutes: number) => `ฐานข้อมูลไม่ตอบมา ${minutes} นาทีแล้ว`,
    slow: (ms: number, minutes: number) => `ฐานข้อมูลตอบช้า ครั้งละ ${secs(ms)} วินาที ติดกัน ${minutes} นาที`,
    connections: (n: number, max: number) => `การเชื่อมต่อเกือบเต็ม ${n} จาก ${max}`,
    stuck: (n: number) => `มีคำสั่งค้างนานเกิน 30 วินาที ${n} รายการ`,
    saves: (ms: number, n: number, minutes: number) => `บันทึกบอร์ดช้า เฉลี่ยครั้งละ ${secs(ms)} วินาที (${n} ครั้งใน ${minutes} นาที)`,
  },
  /** One line of the latest numbers under every note. */
  now: (p: { connections: number; max: number; active: number; boardKb: number; saveMs: number | null }) =>
    [
      `ตอนนี้: เชื่อมต่อ ${p.connections}/${p.max}`,
      `กำลังทำงาน ${p.active}`,
      p.saveMs === null ? null : `บันทึกบอร์ดเฉลี่ย ${secs(p.saveMs)} วินาที`,
      `บอร์ดใหญ่สุด ${p.boardKb} KB`,
    ]
      .filter(Boolean)
      .join(" · "),
};
