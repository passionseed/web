/**
 * DRAFT (all of it, until the three-model Thai review in the root AGENTS.md):
 * the daily line, its gift, the lanterns by turnout and the admin's opens.
 * No streaks, no "you missed", nothing about speed or volume; a gift never
 * grows the tree, so nothing here says it does.
 */
import { REFLECTION_MIN_CHARS } from "@/lib/shift-island/rounds-rules";

/** The three quick answers. Each saved sentence is long enough to count as the day's line on its own. */
export type DailyChip = "notStarted" | "done" | "stuck";

export const DAILY_CHIPS: readonly DailyChip[] = ["notStarted", "done", "stuck"];

export const DAILY_LINE = {
  /** The sheet's title (also the deep link /shift/island?do=today). */
  title: "บันทึกวันนี้",
  ask: "วันนี้งานเป็นยังไงบ้าง",
  /** The chips, as the student taps them. */
  chips: {
    notStarted: "ยังไม่ได้เริ่ม",
    done: "ทำแล้ว",
    stuck: "ติดอยู่",
  } satisfies Record<DailyChip, string>,
  /** What a chip saves as the line (each at least REFLECTION_MIN_CHARS characters). */
  saved: {
    notStarted: "วันนี้ยังไม่ได้เริ่ม",
    done: "วันนี้ทำไปแล้ว",
    stuck: "วันนี้ติดอยู่",
  } satisfies Record<DailyChip, string>,
  more: "อยากเล่าเพิ่มไหม (ไม่บังคับ)",
  moreHint: "ทำอะไรไป หรือติดตรงไหน สั้นๆ ก็พอ · เห็นแค่คุณ",
  /** No chip and the text is too short to be a line by itself. */
  needMore: `เลือกหนึ่งข้อ หรือเขียนเองอย่างน้อย ${REFLECTION_MIN_CHARS} ตัวอักษร`,
  save: "เก็บไว้",
  done: "เก็บบันทึกวันนี้แล้ว",
  /** Already written today: more lines are welcome, the gift is once a day. */
  again: "วันนี้เขียนไปแล้ว เขียนเพิ่มได้อีก",
  giftHeading: "เขียนบันทึกวันนี้แล้ว ทีมได้ของขวัญหนึ่งชิ้น",
};

/** The next-step card's daily step. */
export const DAILY_STEP = {
  /** The headline when nothing else waits for the student. */
  headline: "วันนี้งานเป็นยังไงบ้าง",
  line: "กดเลือกได้เลย ไม่ต้องเขียนยาว",
  /** The headline's line while work waits on a mentor and the line is still open today. */
  waitingLine: "ระหว่างรอ เขียนบันทึกวันนี้ได้",
  action: "เขียนบันทึกวันนี้",
  /** Today's line is in: more are welcome. */
  actionMore: "เขียนเพิ่ม",
};

/** The festival sheet's lantern line when the lanterns follow turnout. */
export const DAILY_LANTERNS = {
  turnout: (count: number, target: number) =>
    `โคมที่ลานสว่างขึ้นเมื่อคนบนเกาะเขียนบันทึกวันนี้ นับคนละครั้งต่อวัน สัปดาห์นี้ ${count}/${target}`,
};

/** The admin overview's opens section: counts only. */
export const DAILY_ADMIN = {
  heading: "การเปิดเกาะ 7 วันล่าสุด",
  /** Students (not staff) who opened on 4+ of the days, out of every student. */
  opened4plus: (n: number, students: number) => `เปิดเกาะ 4 วันขึ้นไป: ${n} จาก ${students} คน`,
  wrote4plus: (n: number) => `เขียนบันทึก 4 วันขึ้นไป: ${n} คน`,
  openedAny: (n: number) => `เปิดอย่างน้อย 1 วัน: ${n} คน`,
  day: (date: string, opened: number, wrote: number) => `${date}: เปิด ${opened} · เขียน ${wrote}`,
  note: "นับเฉพาะนักเรียน ไม่นับทีมงาน",
};
