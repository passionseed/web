import { RFW } from "@/components/request-for-winners/facts";
import { formatThaiDate } from "@/lib/content/shift-cohort";

/**
 * What the orientation deck and the student guide both say, kept once. Dates come from the round's
 * calendar (request-for-winners/facts.ts), never typed here.
 */

const WEEKDAYS_TH = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

/** "จันทร์ 4 ม.ค.": the full weekday, day and month. */
export function longDayTh(iso: string): string {
  return `${WEEKDAYS_TH[new Date(`${iso}T00:00:00Z`).getUTCDay()]} ${formatThaiDate(iso, false)}`;
}

/** The first class and Demo Day; null while a date is unknown. */
export const FIRST_CLASS_ON = RFW.startsOn;
export const DEMO_DAY_ON = RFW.demoDayOn;

/** What a team shows on Demo Day. */
export const DEMO_DAY_TH = "ของใช้ได้จริง และมีหลักฐานจากคนจริง";

/** What the team helps with. Mentor and framework lines are the SHIFT High page's own facts. */
export const HELP: { title: string; body?: string }[] = [
  { title: "หาเพื่อนร่วมทีม", body: "ขาดคนเขียนโค้ด ออกแบบ หรือขาย บอกพี่ เราช่วยหาให้" },
  { title: "หาพาร์ทเนอร์", body: "คนหรือองค์กรที่จะลองของเราจริง เราช่วยหาและแนะนำให้" },
  ...(RFW.helpTh ?? []).slice(0, 2).map((h) => ({ title: h.title, body: h.body })),
  { title: "หา VC และช่วยหาทุน", body: "ร่วมกับพาร์ทเนอร์ Micro Group: Sakol, CSII และอีกหลายที่" },
  { title: "กิจกรรมและ resource อื่นๆ" },
];

/** The labels on the real buttons, as the team page and the board show them. */
export const BUTTONS = {
  create: "สร้างทีม",
  invite: "ก๊อปลิงก์ชวนเพื่อนเข้าทีม",
  join: "เข้าทีมนี้",
  board: "เปิดไวท์บอร์ดทีม",
} as const;

/** The task before the first class. */
export const TASK = { people: 3, note: "จดคำพูดของเขามาตรงๆ ไม่ต้องสรุปให้สวย" } as const;
