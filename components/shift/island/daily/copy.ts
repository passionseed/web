/**
 * The daily line, its gift, the lanterns by turnout and the admin's opens.
 * Thai reviewed 2026-11-30: the action is called บันทึกวันนี้ everywhere
 * (sheet, next-step card, build sheet, lanterns, daily DM, install card,
 * admin totals); the verb is เขียนบันทึกวันนี้.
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
    done: "วันนี้ได้ลงมือทำแล้ว",
    stuck: "วันนี้ติดอยู่",
  } satisfies Record<DailyChip, string>,
  more: "อยากเล่าเพิ่มไหม (ไม่บังคับ)",
  moreHint: "ทำอะไรไป หรือติดตรงไหน สั้นๆ ก็พอ · เห็นแค่คุณ",
  /** No chip and the text is too short to be a line by itself. */
  needMore: `เลือกหนึ่งข้อ หรือเขียนเองอย่างน้อย ${REFLECTION_MIN_CHARS} ตัวอักษร`,
  save: "บันทึก",
  done: "เขียนบันทึกวันนี้แล้ว",
  /** Already written today: more lines are welcome, the gift is once a day. */
  again: "วันนี้เขียนบันทึกแล้ว จะเขียนเพิ่มอีกก็ได้",
  giftHeading: "ทีมได้ของขวัญหนึ่งชิ้นจากบันทึกวันนี้",
};

/** The next-step card's daily step. */
export const DAILY_STEP = {
  /** The headline when nothing else waits for the student. */
  headline: "วันนี้งานเป็นยังไงบ้าง",
  line: "กดเลือกได้เลย ไม่ต้องเขียนยาว",
  /** The headline's line while work waits on a mentor and the line is still open today. */
  waitingLine: "ระหว่างรอพี่เลี้ยง เขียนบันทึกวันนี้ได้เลย",
  action: "เขียนบันทึกวันนี้",
  /** Today's line is in: more are welcome. */
  actionMore: "เขียนบันทึกเพิ่ม",
};

/** The festival sheet's lantern line when the lanterns follow turnout. */
export const DAILY_LANTERNS = {
  turnout: (count: number, target: number) =>
    `โคมที่ลานสว่างขึ้นทีละดวง ทุกครั้งที่มีคนเขียนบันทึกวันนี้ (คนละดวงต่อวัน) สัปดาห์นี้ ${count}/${target}`,
};

/** The admin overview's opens section: counts only. */
export const DAILY_ADMIN = {
  heading: "การเปิดเกาะ 7 วันล่าสุด",
  /** Students (not staff) who opened on 4+ of the days, out of every student. */
  opened4plus: (n: number, students: number) => `เปิดเกาะ 4 วันขึ้นไป: ${n} จาก ${students} คน`,
  wrote4plus: (n: number) => `เขียนบันทึกวันนี้ 4 วันขึ้นไป: ${n} คน`,
  openedAny: (n: number) => `เปิดเกาะอย่างน้อย 1 วัน: ${n} คน`,
  day: (date: string, opened: number, wrote: number) => `${date}: เปิดเกาะ ${opened} คน · เขียนบันทึก ${wrote} คน`,
  note: "นับเฉพาะนักเรียน ไม่นับทีมงาน",
};
