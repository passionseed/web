import { REFLECTION_MIN_CHARS } from "@/lib/shift-island/rounds-rules";
import type { BuildPieceKey } from "@/lib/shift-island/builds";

/**
 * Words of the build sheet (สร้างบนแปลง, migration 20261130110000). Thai
 * reviewed 2026-11-30; a piece comes from บันทึกวันนี้ (daily/copy.ts). No
 * streaks, no "you missed", nothing is ever lost.
 */
export const BUILD = {
  /** the button under the team's tree close-up. */
  open: "สร้างบนแปลง",
  /** its small count badge, read with the button. */
  badge: (n: number) => `รอวาง ${n} ชิ้น`,
  /** the sheet's title. */
  title: "สร้างบนแปลง",
  /** how pieces are earned, always shown. */
  /**
   * 20261130150000: a day also counts with an attended update round or 15+ minutes together in Discord voice
   * (still 1 piece a day, whichever). DRAFT for the Thai review.
   */
  earn: `ได้ชิ้นส่วนวันละ 1 ชิ้น เมื่อเขียนบันทึกวันนี้ (อย่างน้อย ${REFLECTION_MIN_CHARS} ตัวอักษร) มาเล่าที่วงกองไฟ หรือคุยงานกับเพื่อนในห้องเสียง Discord 15 นาที`,
  /** pieces waiting to be placed. */
  left: (n: number) => (n > 0 ? `มีชิ้นส่วนรอวาง ${n} ชิ้น` : "ตอนนี้ยังไม่มีชิ้นส่วนรอวาง"),
  /** when none are waiting: what to do, no guilt. */
  /** 20261130150000: any of the three ways. DRAFT. */
  none: "เขียนบันทึกวันนี้ หรือคุยงานกับเพื่อนใน Discord ก่อน แล้วกลับมาเลือกว่าจะสร้างอะไร",
  /** after the season. */
  closed: "ซีซันนี้ปิดแล้ว ของที่สร้างไว้ยังอยู่ครบ",
  /** the team builds together. */
  team: "ทุกคนในทีมสร้างบนแปลงเดียวกัน ด้วยชิ้นส่วนของตัวเอง",
  /** spots in use. */
  spots: (used: number, all: number) => `ใช้ไป ${used} จาก ${all} จุด`,
  /** the catalog's heading. */
  pick: "เลือกของที่จะสร้าง",
  /** the catalog's hint. */
  pickHint: "ของใหม่จะไปอยู่จุดว่างถัดไป ถ้าเลือกของที่มีอยู่แล้ว จะต่อเติมให้ใหญ่ขึ้น",
  pieces: {
    flowers: "แปลงดอกไม้",
    garden: "แปลงผัก",
    hut: "กระท่อม",
    workbench: "โต๊ะช่าง",
    bench: "ม้านั่ง",
    lamp: "เสาไฟ",
    well: "บ่อน้ำ",
  } satisfies Record<BuildPieceKey, string>,
  /** a tile's state line. */
  level: (level: number, max: number) => `ระดับ ${level}/${max}`,
  fresh: "วางใหม่",
  grow: (level: number) => `ต่อเติมเป็นระดับ ${level}`,
  maxed: "เต็มระดับแล้ว",
  full: "แปลงเต็มแล้ว",
  /** while a tap is saving. */
  saving: "กำลังวาง",
  /** toasts. */
  placed: (name: string) => `วาง${name}แล้ว`,
  grown: (name: string, level: number) => `${name}ขึ้นเป็นระดับ ${level} แล้ว`,
  /** undo, only for the student's own last piece today. */
  undo: (name: string) => `เก็บชิ้นล่าสุดคืน (${name})`,
  undone: "เก็บคืนแล้ว ชิ้นส่วนกลับมารอวาง",
  undoHint: "เก็บคืนได้เฉพาะชิ้นที่คุณวางวันนี้",
  /** the close-up's accessible name. */
  preview: "แปลงของทีมกับของที่สร้างไว้",
};
