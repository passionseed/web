import { plot } from "./teams";

/**
 * The whiteboard line in a team voice room's chat (features/vcboard.ts):
 * posted when a Host, Helper or Mentor joins, with one button whose answer
 * only the person who pressed sees. Thai first, short, no em dashes.
 * Every Thai line waits for a native review before the event ([TH-REVIEW]).
 */
export const VCBOARD = {
  // [TH-REVIEW] the line in the voice room's chat; the mention never pings.
  line: (staffId: string) => `<@${staffId}> เข้าห้องแล้ว กดปุ่มเพื่อเปิดไวท์บอร์ดของทีม (ลิงก์เห็นเฉพาะทีมงาน)`,
  // [TH-REVIEW] the button, as Big asked (2026-12-06).
  button: "เปิดไวท์บอร์ด",
  // [TH-REVIEW] the private answer: the team's canvas link.
  link: (slot: number | null, links: { board: string; comment: string }) =>
    [
      `ลิงก์ของทีม${typeof slot === "number" ? ` แปลง ${plot(slot)}` : ""} (เห็นแค่คุณ)`,
      `ไวท์บอร์ด: <${links.board}>`,
      `เขียนคอมเมนต์: <${links.comment}>`,
    ].join("\n"),
  // [TH-REVIEW] the team has no canvas link pinned yet.
  none: "ทีมนี้ยังไม่มีไวท์บอร์ด",
  // [TH-REVIEW] someone who is not Host, Helper or Mentor pressed.
  notStaff: "ปุ่มนี้สำหรับทีมงาน (Host, Helper, Mentor) เท่านั้น",
  // [TH-REVIEW] the team is gone or no longer live.
  noTeam: "ไม่พบทีมของห้องนี้แล้ว",
  // [TH-REVIEW] the pins could not be read.
  failed: "ตอนนี้เปิดไวท์บอร์ดไม่ได้ ลองใหม่อีกครั้งนะ",
} as const;
