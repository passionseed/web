import { REFLECTION_MIN_CHARS } from "@/lib/shift-island/rounds-rules";
import type { BuildPieceKey } from "@/lib/shift-island/builds";

/**
 * Words of the build sheet (สร้างบนแปลง, migration 20261130110000). DRAFT: every
 * line waits for the three-model Thai review in the root AGENTS.md. No streaks,
 * no "you missed", nothing is ever lost.
 */
export const BUILD = {
  /** DRAFT: the button under the team's tree close-up. */
  open: "สร้างบนแปลง",
  /** DRAFT: its small count badge, read with the button. */
  badge: (n: number) => `รอวาง ${n} ชิ้น`,
  /** DRAFT: the sheet's title. */
  title: "สร้างบนแปลง",
  /** DRAFT: how pieces are earned, always shown. */
  earn: `เขียนสิ่งที่ได้เรียนรู้เรื่องโปรเจกต์วันละบรรทัด (อย่างน้อย ${REFLECTION_MIN_CHARS} ตัวอักษร) ได้ชิ้นส่วนวันละ 1 ชิ้น`,
  /** DRAFT: pieces waiting to be placed. */
  left: (n: number) => (n > 0 ? `มีชิ้นส่วนรอวาง ${n} ชิ้น` : "ตอนนี้ยังไม่มีชิ้นส่วนรอวาง"),
  /** DRAFT: when none are waiting: what to do, no guilt. */
  none: "เขียนบรรทัดของวันนี้ก่อน แล้วกลับมาเลือกว่าจะสร้างอะไร",
  /** DRAFT: after the season. */
  closed: "ซีซันนี้ปิดแล้ว ของที่สร้างไว้ยังอยู่ครบ",
  /** DRAFT: the team builds together. */
  team: "ทุกคนในทีมสร้างบนแปลงเดียวกัน ด้วยชิ้นส่วนของตัวเอง",
  /** DRAFT: spots in use. */
  spots: (used: number, all: number) => `ใช้ไป ${used} จาก ${all} จุด`,
  /** DRAFT: the catalog's heading. */
  pick: "เลือกของที่จะสร้าง",
  /** DRAFT: the catalog's hint. */
  pickHint: "ของใหม่ไปอยู่จุดว่างถัดไป เลือกของที่มีอยู่แล้วซ้ำ จะต่อเติมให้ใหญ่ขึ้น",
  pieces: {
    flowers: "แปลงดอกไม้",
    garden: "แปลงผัก",
    hut: "กระท่อม",
    workbench: "โต๊ะช่าง",
    bench: "ม้านั่ง",
    lamp: "เสาไฟ",
    well: "บ่อน้ำ",
  } satisfies Record<BuildPieceKey, string>,
  /** DRAFT: a tile's state line. */
  level: (level: number, max: number) => `ระดับ ${level}/${max}`,
  fresh: "วางใหม่",
  grow: (level: number) => `ต่อเติมเป็นระดับ ${level}`,
  maxed: "เต็มระดับแล้ว",
  full: "แปลงเต็มแล้ว",
  /** DRAFT: while a tap is saving. */
  saving: "กำลังวาง",
  /** DRAFT: toasts. */
  placed: (name: string) => `วาง${name}แล้ว`,
  grown: (name: string, level: number) => `${name}ระดับ ${level} แล้ว`,
  /** DRAFT: undo, only for the student's own last piece today. */
  undo: (name: string) => `ย้อนชิ้นล่าสุด (${name})`,
  undone: "ย้อนแล้ว ชิ้นส่วนกลับมารอวาง",
  undoHint: "ย้อนได้เฉพาะชิ้นที่คุณวางวันนี้",
  /** DRAFT: the close-up's accessible name. */
  preview: "แปลงของทีมกับของที่สร้างไว้",
};
