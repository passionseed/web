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
  waitingLine: "ระหว่างรอพี่บิ๊กหรือพี่เปา เขียนบันทึกวันนี้ได้เลย",
  action: "เขียนบันทึกวันนี้",
  /** Today's line is in: more are welcome. */
  actionMore: "เขียนบันทึกเพิ่ม",
  /**
   * 20261130140000: while tonight's update round is open and the student has no seat, the card leads with it.
   * DRAFT for the three-model Thai review.
   */
  round: {
    headline: (time: string) => `คืนนี้ ${time} วงเล่าความคืบหน้าที่กองไฟ`,
    line: "มาเล่าให้เพื่อนฟัง 3 อย่าง ทำอะไรไปแล้ว จะทำอะไรต่อ ติดตรงไหน",
    waitingLine: (time: string) => `ระหว่างรอพี่บิ๊กหรือพี่เปา คืนนี้ ${time} มาเล่าให้เพื่อนฟังที่กองไฟได้`,
    action: "จองที่นั่ง",
  },
};

/**
 * The peer update round on the today sheet (TodaySheet, 20261130140000_shift_quest_update_round).
 * P'Seed, PassionSeed's pixel mascot (the same character as Career Radar's guide), hosts it like a
 * cozy farm-sim neighbour: it invites, never pushes. About other students, totals only, never who.
 * No streak, no "you missed", no guilt: a night without the student is just "วงคืนนี้จบแล้ว".
 * Group voice in the public server only. DRAFT for the three-model Thai review.
 */
export const UPDATE_ROUND = {
  title: "วงเล่าความคืบหน้า",
  /** The speaker of the bubble, for screen readers. */
  host: "P'Seed",
  invite: (time: string, tonight: boolean) => `${tonight ? "คืนนี้" : "พรุ่งนี้"} ${time} ที่กองไฟ มาเล่าให้เพื่อนฟัง 3 อย่าง`,
  threeLabel: "3 อย่างที่เล่า",
  three: ["ทำอะไรไปแล้ว", "จะทำอะไรต่อ", "ติดตรงไหน"] as const,
  book: "จองที่นั่ง",
  booking: "กำลังจอง",
  /** The night's total: never who. */
  count: (n: number) => (n > 0 ? `จองแล้ว ${n} คน` : "ยังไม่มีใครจอง จองเป็นคนแรกได้เลย"),
  bookedBubble: (time: string, tonight: boolean) =>
    tonight ? `จองแล้ว เจอกันที่กองไฟ ${time} นะ` : `จองแล้ว เจอกันพรุ่งนี้ ${time} ที่กองไฟนะ`,
  when: (time: string) => `เข้าห้องเสียงกองไฟใน Discord ตอน ${time} บอทจะแท็กเตือนในเซิร์ฟเวอร์ก่อนเริ่ม 5 นาที`,
  discord: "เปิดห้องกองไฟใน Discord",
  cancel: "ยกเลิกที่นั่ง",
  cancelling: "กำลังยกเลิก",
  /** The round is on and the student has a seat. */
  live: "วงเริ่มแล้ว เข้ากองไฟมาเล่าได้เลย",
  /** The round is on and the student has no seat: the room is open to listen. */
  listen: "วงคืนนี้กำลังเล่าอยู่ที่กองไฟ เข้าไปฟังได้",
  joined: "คืนนี้คุณมาเล่าที่กองไฟแล้ว ขอบคุณที่เล่าให้เพื่อนฟัง",
  /** Neutral: never says the student was not there. */
  over: "วงคืนนี้จบแล้ว",
  staffNote: "จองได้เฉพาะนักเรียน ทีมงานเห็นแค่จำนวน",
  consentNote: "จองได้เมื่อผู้ปกครองยินยอมแล้ว หรือยืนยันอายุเองแล้ว ดูขั้นต่อไปได้ในเมนูของเกาะ",
  safety: "คุยกันในห้องเสียงกองไฟที่ทุกคนในเซิร์ฟเวอร์เข้าได้ ไม่มีแชตส่วนตัว",
  /** The daily note, kept as a small second way. */
  orNote: "หรือบันทึกสั้น ๆ แทน",
  /**
   * 20261130150000: time together in Discord voice today, the student's own team only (the longest any teammate
   * spent with someone in voice), whole minutes. P'Seed says it first. Counts as today once it reaches 15 minutes.
   */
  together: (minutes: number) => `วันนี้ทีมคุณคุยกันใน Discord ${minutes} นาที`,
  togetherCounted: "นับเป็นวันที่ลงมือแล้ว ได้ชิ้นส่วนสร้างบนแปลงด้วย",
  togetherLive: "ตอนนี้มีคนในทีมคุยกันอยู่ใน Discord",
};

/** The map's cue on the team's own plot while a teammate is in voice with someone (20261130150000). DRAFT. */
export const TOGETHER = {
  plotCue: "ทีมกำลังคุยกันใน Discord",
};

/** The festival sheet's lantern line when the lanterns follow turnout. */
export const DAILY_LANTERNS = {
  /** 20261130140000 and 150000: an attended round or 15+ minutes together in voice light one too (one per student per day). DRAFT. */
  turnout: (count: number, target: number) =>
    `โคมที่ลานสว่างขึ้นทีละดวง ทุกครั้งที่มีคนเขียนบันทึกวันนี้ มาเล่าที่วงกองไฟ หรือคุยงานกับเพื่อนใน Discord 15 นาที (คนละดวงต่อวัน) สัปดาห์นี้ ${count}/${target}`,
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
