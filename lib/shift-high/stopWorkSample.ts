import type { Work } from "./stopView";

/**
 * One made-up team's work at each of the 7 stops, for the preview only. No real team, student or
 * interview is behind any line, and every line is a DRAFT for Big.
 */

export type Member = "A" | "B" | "C";

export const MEMBERS: readonly Member[] = ["A", "B", "C"];

/** The member the preview is seen as: the one who has not written their note yet. */
export const VIEWER: Member = "C";

/** One thing a teammate put in the stop's area. Units are the area's own: 360 wide. */
export type Piece = {
  id: string;
  kind: "note" | "sketch" | "photo" | "link";
  by: Member;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

/** "What I thought at first, what changed my mind", one per member. `now` is empty when nothing changed. */
export type Mind = { by: Member; first: string; now?: string };

type StopWork = {
  /** The sent answer in one line, for the trail. */
  answer: string;
  /** In the order they were added: the last one arrives just before sending. */
  pieces: Piece[];
  minds: Mind[];
};

type Slot = Pick<Piece, "x" | "y" | "width" | "height">;

/** Two loose ways to lay out four pieces, so that the areas do not all look alike. */
const TALL_LEFT: readonly Slot[] = [
  { x: 14, y: 14, width: 118, height: 160 },
  { x: 146, y: 20, width: 198, height: 46 },
  { x: 156, y: 78, width: 188, height: 40 },
  { x: 146, y: 130, width: 198, height: 46 },
];
const TALL_RIGHT: readonly Slot[] = [
  { x: 228, y: 18, width: 118, height: 156 },
  { x: 14, y: 14, width: 198, height: 46 },
  { x: 22, y: 72, width: 190, height: 46 },
  { x: 14, y: 130, width: 198, height: 46 },
];

function lay(slots: readonly Slot[], pieces: Pick<Piece, "kind" | "by" | "text">[]): Piece[] {
  return pieces.map((piece, i) => ({ id: `p${i + 1}`, ...piece, ...slots[i] }));
}

export const SAMPLE_WORK: Record<number, StopWork> = {
  1: {
    answer: "คนที่ปลูกต้นไม้ริมระเบียงแต่ไม่อยู่บ้านบ่อย ต้นไม้ตายหนักสุด",
    pieces: lay(TALL_RIGHT, [
      { kind: "photo", by: "B", text: "สมุดที่จดตอนไปคุย" },
      { kind: "note", by: "A", text: "คุยครบ 5 คนแล้ว" },
      { kind: "note", by: "C", text: "3 ใน 5 คน ต้นไม้ตายตอนไม่อยู่บ้าน" },
      { kind: "note", by: "A", text: "หนักสุด: คนที่ไม่อยู่บ้านบ่อย" },
    ]),
    minds: [
      { by: "A", first: "มือใหม่น่าจะเจอหนักสุด", now: "คนปลูกมานานแต่ไม่อยู่บ้าน เจอหนักกว่า" },
      { by: "B", first: "ต้นไม้ตายเพราะลืมรดน้ำ", now: "บางคนรดเยอะไปก็ตาย" },
      { by: "C", first: "คนที่ไม่อยู่บ้านบ่อยน่าจะเจอหนัก" },
    ],
  },
  2: {
    answer: "ตอนนี้ฝากคนข้างบ้านรดให้ ทีมไปต่อ แต่ทำให้เล็กลง",
    pieces: lay(TALL_LEFT, [
      { kind: "sketch", by: "C", text: "ก่อนออกจากบ้านเขาทำอะไรบ้าง" },
      { kind: "note", by: "B", text: "ฝากคนข้างบ้านรดให้ ต้องขอทุกครั้ง" },
      { kind: "note", by: "A", text: "บางคนยอมให้ตาย แล้วซื้อใหม่" },
      { kind: "note", by: "C", text: "ไปต่อ แต่ทำแค่ต้นไม้ริมระเบียง" },
    ]),
    minds: [
      { by: "A", first: "ยังไม่มีใครแก้เรื่องนี้ได้", now: "เขามีวิธีอยู่แล้ว แค่เหนื่อยที่ต้องขอ" },
      { by: "B", first: "ควรทำให้ต้นไม้ทุกแบบ", now: "เริ่มจากริมระเบียงอย่างเดียวก่อน" },
      { by: "C", first: "ไปต่อได้เลย" },
    ],
  },
  3: {
    answer: "ช่วยคนที่ไม่อยู่บ้านบ่อย รู้ว่าวันนี้ต้องรดน้ำต้นไหน ต้นไม้จะได้ไม่ตาย",
    pieces: lay(TALL_LEFT, [
      { kind: "sketch", by: "A", text: "หน้าจอแรก" },
      { kind: "note", by: "B", text: "ช่วยคนที่ไม่อยู่บ้านบ่อย ให้ต้นไม้ไม่ตาย" },
      { kind: "link", by: "C", text: "แอปที่ทำคล้ายกัน" },
      { kind: "note", by: "A", text: "ให้ดูแล้ว 1 คน เขาหาปุ่มเริ่มไม่เจอ" },
    ]),
    minds: [
      { by: "A", first: "ต้องเตือนทุกวัน", now: "เขาอยากรู้แค่ว่าวันนี้ต้องรดไหม" },
      { by: "B", first: "หน้าแรกควรมีชื่อต้นไม้ครบทุกต้น", now: "เอาแค่ต้นที่ต้องรดวันนี้" },
      { by: "C", first: "คนน่าจะเข้าใจภาพร่างได้เอง", now: "เขาหาปุ่มเริ่มไม่เจอ" },
    ],
  },
  4: {
    answer: "มีลิงก์แล้ว คนนอกทีมเพิ่มต้นไม้เองได้จนจบ",
    pieces: lay(TALL_RIGHT, [
      { kind: "photo", by: "A", text: "หน้าจอที่ใช้ได้แล้ว" },
      { kind: "link", by: "B", text: "ลิงก์ที่เปิดใช้ได้" },
      { kind: "note", by: "C", text: "งานหลัก: เพิ่มต้นไม้ แล้วดูว่าวันนี้ต้องรดไหม" },
      { kind: "note", by: "B", text: "คนนอกทีม 1 คน ทำจนจบเอง" },
    ]),
    minds: [
      { by: "A", first: "ต้องมีระบบสมาชิกก่อน", now: "ไม่ต้องมีก็ใช้ได้" },
      { by: "B", first: "เปิดในคอมได้ก็พอ", now: "คนเปิดจากมือถือ" },
      { by: "C", first: "ทำงานหลักอย่างเดียวก่อน" },
    ],
  },
  5: {
    answer: "ดูครบ 5 คน ติดตรงเลือกชนิดต้นไม้ เลยเปลี่ยนเป็นถ่ายรูปแทน",
    pieces: lay(TALL_LEFT, [
      { kind: "photo", by: "C", text: "ตรงที่คนหยุด" },
      { kind: "note", by: "A", text: "ดูครบ 5 คน ไม่ได้บอกใบ้" },
      { kind: "note", by: "B", text: "4 คนหยุดตรงเลือกชนิดต้นไม้" },
      { kind: "note", by: "C", text: "แก้แล้ว: ถ่ายรูปแทนการเลือก" },
    ]),
    minds: [
      { by: "A", first: "คนจะติดตรงปุ่มบันทึก", now: "ติดตั้งแต่เลือกชนิดต้นไม้" },
      { by: "B", first: "ทุกคนรู้ชื่อต้นไม้ตัวเอง", now: "ส่วนใหญ่ไม่รู้" },
      { by: "C", first: "ดู 5 คนน่าจะเจอเรื่องซ้ำกัน" },
    ],
  },
  6: {
    answer: "กลับมาเอง 2 คน เพราะต้องไม่อยู่บ้านอีกรอบ",
    pieces: lay(TALL_RIGHT, [
      { kind: "sketch", by: "B", text: "ใครกลับมาวันไหน" },
      { kind: "note", by: "A", text: "ถามครบ 5 คน หลังผ่านไป 1 สัปดาห์" },
      { kind: "note", by: "C", text: "กลับมาเอง 2 คน ก่อนไปต่างจังหวัด" },
      { kind: "note", by: "B", text: "อีก 3 คนอยู่บ้าน เลยไม่ได้เปิด" },
    ]),
    minds: [
      { by: "A", first: "คนจะเปิดทุกวัน", now: "เปิดเฉพาะตอนจะไม่อยู่บ้าน" },
      { by: "B", first: "คนที่ไม่กลับมาคือไม่ชอบ", now: "เขาแค่ยังไม่ต้องใช้" },
      { by: "C", first: "น่าจะมีคนกลับมา" },
    ],
  },
  7: {
    answer: "เล่าใน 3 นาที เปิดของจริง แล้วขอคนมาลองเพิ่ม",
    pieces: lay(TALL_LEFT, [
      { kind: "sketch", by: "A", text: "เรียงเรื่องที่จะเล่า" },
      { kind: "note", by: "C", text: "เคยคิดผิด: คนจะเปิดทุกวัน" },
      { kind: "link", by: "B", text: "ลิงก์ที่จะเปิดสดๆ" },
      { kind: "note", by: "A", text: "ขอ 1 อย่าง: คนมาลองเพิ่ม 10 คน" },
    ]),
    minds: [
      { by: "A", first: "ต้องเล่าทุกอย่างที่ทำ", now: "เล่าเรื่องเดียวให้จบดีกว่า" },
      { by: "B", first: "เปิดวิดีโอปลอดภัยกว่า", now: "เปิดของจริงแล้วคนเชื่อกว่า" },
      { by: "C", first: "เล่าเรื่องที่คิดผิดด้วยน่าจะดี" },
    ],
  },
};

/** What is in the area so far. Part way, the last piece and the viewer's own note are still missing. */
export function piecesAt(stop: number, work: Work): Piece[] {
  const { pieces } = SAMPLE_WORK[stop];
  if (work === "empty") return [];
  return work === "sent" ? pieces : pieces.slice(0, -1);
}

export function mindsAt(stop: number, work: Work): Mind[] {
  const { minds } = SAMPLE_WORK[stop];
  if (work === "empty") return [];
  return work === "sent" ? minds : minds.filter((mind) => mind.by !== VIEWER);
}
