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

/** What each member guessed before going, and what they saw. `now` is empty when the guess held. */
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
  { x: 14, y: 16, width: 122, height: 202 },
  { x: 148, y: 16, width: 198, height: 60 },
  { x: 154, y: 88, width: 192, height: 60 },
  { x: 148, y: 160, width: 198, height: 60 },
];
const TALL_RIGHT: readonly Slot[] = [
  { x: 224, y: 18, width: 122, height: 200 },
  { x: 14, y: 16, width: 198, height: 60 },
  { x: 20, y: 88, width: 192, height: 60 },
  { x: 14, y: 160, width: 198, height: 60 },
];

function lay(slots: readonly Slot[], pieces: Pick<Piece, "kind" | "by" | "text">[]): Piece[] {
  return pieces.map((piece, i) => ({ id: `p${i + 1}`, ...piece, ...slots[i] }));
}

export const SAMPLE_WORK: Record<number, StopWork> = {
  1: {
    answer: "ครูห้องสมุดเจอทุกวัน เลยเลือกห้องสมุดให้ทีมงานตรวจ",
    pieces: lay(TALL_RIGHT, [
      { kind: "photo", by: "B", text: "สมุดที่จดตอนไปคุย" },
      { kind: "note", by: "A", text: "คุยแล้ว 3 คน เล่าครั้งล่าสุดได้ครบ" },
      { kind: "note", by: "C", text: "ครูห้องสมุดเจอทุกวัน อีก 2 คนเดือนละครั้ง" },
      { kind: "note", by: "A", text: "เลือกห้องสมุด ส่งให้ทีมงานตรวจแล้ว" },
    ]),
    minds: [
      { by: "A", first: "นักเรียนที่ยืมบ่อยน่าจะเจอหนักสุด", now: "ครูที่ต้องตามหนังสือเจอหนักกว่า" },
      { by: "B", first: "ครูคงไม่ว่างคุย", now: "คุยได้ 10 นาทีหลังเลิกเรียน" },
      { by: "C", first: "ครูห้องสมุดน่าจะเจอทุกวัน" },
    ],
  },
  2: {
    answer: "เขียนใบทวงมือ 25 นาทีต่อวัน ทีมไปต่อ แต่ทำแค่ใบทวง",
    pieces: lay(TALL_LEFT, [
      { kind: "sketch", by: "C", text: "ครูทำอะไรบ้างหลังเลิกเรียน" },
      { kind: "note", by: "B", text: "จับเวลาแล้ว 25 นาที ต่อ 12 ใบ" },
      { kind: "note", by: "A", text: "ครูเปิดสมุดยืม 2 เล่มสลับกัน" },
      { kind: "note", by: "C", text: "ไปต่อ แต่ทำแค่ใบทวง" },
    ]),
    minds: [
      { by: "A", first: "ครูจำได้ว่าใครค้าง", now: "ต้องไล่ดูในสมุดทุกวัน" },
      { by: "B", first: "ใช้เวลาไม่ถึง 10 นาที", now: "25 นาที และทำทุกวัน" },
      { by: "C", first: "ถ้าไม่ถึง 10 นาที เราจะเปลี่ยนเรื่อง", now: "เกิน เลยไปต่อ" },
    ],
  },
  3: {
    answer: "ครูตัดช่องเบอร์โทรออก และเลือกเองว่าจะลองวันจันทร์ 25 ม.ค.",
    pieces: lay(TALL_LEFT, [
      { kind: "sketch", by: "A", text: "แบบที่ 1 มีรอยขีดของครู" },
      { kind: "note", by: "B", text: "ครูตัดช่องเบอร์โทรออก" },
      { kind: "note", by: "C", text: "แบบที่ 2 ใช้ไม่ได้ ต้องพิมพ์เยอะไป" },
      { kind: "note", by: "A", text: "ครูเลือกเอง: ลองวันจันทร์ 25 ม.ค." },
    ]),
    minds: [
      { by: "A", first: "ครูอยากเห็นรายชื่อทั้งหมด", now: "ขอแค่คนที่ค้างวันนี้" },
      { by: "B", first: "ครูจะชอบแบบที่ 2", now: "แบบที่ 2 พิมพ์เยอะไป" },
      { by: "C", first: "ครูน่าจะแก้อย่างน้อย 1 จุด" },
    ],
  },
  4: {
    answer: "คนนอกทีมทำใบทวงเองได้ และครูบอกว่าตัวอย่าง 3 ใบเหมือนของจริง",
    pieces: lay(TALL_RIGHT, [
      { kind: "photo", by: "A", text: "หน้าจอที่ใช้ได้แล้ว" },
      { kind: "link", by: "B", text: "ลิงก์ที่เปิดใช้ได้" },
      { kind: "note", by: "C", text: "งานหลัก: เลือกหนังสือที่ค้าง แล้วได้ใบทวง" },
      { kind: "note", by: "B", text: "ครูดูตัวอย่าง 3 ใบ บอกว่าเหมือนของจริง" },
    ]),
    minds: [
      { by: "A", first: "ต้องมีระบบสมาชิกก่อน", now: "ไม่ต้องมีก็ใช้ได้" },
      { by: "B", first: "ตัวอย่างจะถูกทั้ง 3 ใบ", now: "ใบที่ 2 วันที่ผิด แก้แล้ว" },
      { by: "C", first: "คนนอกทีมทำจบเองได้" },
    ],
  },
  5: {
    answer: "ครูใช้เองกับใบทวงจริง 1 วัน หยุดตรงเลือกห้อง แก้แล้ว",
    pieces: lay(TALL_LEFT, [
      { kind: "photo", by: "C", text: "ที่เดาไว้ว่าครูจะหยุด" },
      { kind: "note", by: "A", text: "ครูทำใบทวงจริง 12 ใบ เรานั่งดู" },
      { kind: "note", by: "B", text: "หยุดตรงเลือกห้องเรียน 2 รอบ" },
      { kind: "note", by: "C", text: "แก้แล้ว: เรียงห้องตามสมุดของครู" },
    ]),
    minds: [
      { by: "A", first: "ครูจะติดตอนพิมพ์", now: "ติดตอนเลือกห้อง" },
      { by: "B", first: "ต่ำกว่า 15 นาทีเราจะไปต่อ", now: "ได้ 11 นาที" },
      { by: "C", first: "ครูต้องถามเราตอนใช้", now: "ถามครั้งเดียว" },
    ],
  },
  6: {
    answer: "จาก 25 เหลือ 10 นาที ครูใช้ต่อ แต่ให้แก้ใบที่พิมพ์ไม่ออก",
    pieces: lay(TALL_RIGHT, [
      { kind: "sketch", by: "B", text: "ก่อนกับหลัง วันต่อวัน" },
      { kind: "note", by: "A", text: "ก่อน 25 นาที หลัง 10 นาที นับวิธีเดิม" },
      { kind: "note", by: "C", text: "วันพุธครูกลับไปเขียนมือ เพราะพิมพ์ไม่ออก" },
      { kind: "note", by: "B", text: "ครูบอกเอง: ใช้ต่อ แต่แก้เรื่องพิมพ์ก่อน" },
    ]),
    minds: [
      { by: "A", first: "จะเหลือ 15 นาที", now: "เหลือ 10 นาที" },
      { by: "B", first: "ครูจะใช้ครบทุกวัน", now: "วันพุธกลับไปเขียนมือ" },
      { by: "C", first: "ครูจะใช้ต่อ" },
    ],
  },
  7: {
    answer: "เปิดใบทวงให้ดูสดๆ แล้วขอไปดูห้องสมุดอีก 1 โรงเรียน",
    pieces: lay(TALL_LEFT, [
      { kind: "sketch", by: "A", text: "เรียงเรื่องที่จะเล่า" },
      { kind: "note", by: "C", text: "เดาผิดไกลสุด: คิดว่าครูใช้ไม่ถึง 10 นาที" },
      { kind: "link", by: "B", text: "ลิงก์ที่จะเปิดสดๆ" },
      { kind: "note", by: "A", text: "ขอ: ไปดูห้องสมุดอีก 1 โรงเรียน" },
    ]),
    minds: [
      { by: "A", first: "คนฟังจะจำหน้าจอได้", now: "จำเรื่อง 25 นาทีได้" },
      { by: "B", first: "เปิดวิดีโอปลอดภัยกว่า", now: "เปิดของจริงแล้วคนเชื่อกว่า" },
      { by: "C", first: "คนจะถามเรื่องราคา", now: "ถามว่าครูพูดว่าอะไร" },
    ],
  },
};

/** The team without a partner: the stops it has passed, with three students instead of a place. */
const SOLO_WORK: Record<number, StopWork> = {
  1: {
    answer: "ม.6 ที่สอบ 3 วิชาติดกัน เลือกไม่ถูกว่าเริ่มอ่านวิชาไหน",
    pieces: lay(TALL_RIGHT, [
      { kind: "photo", by: "B", text: "สมุดที่จดตอนไปคุย" },
      { kind: "note", by: "A", text: "คุยแล้ว 3 คน เล่าคืนก่อนสอบได้ครบ" },
      { kind: "note", by: "C", text: "ทั้ง 3 คนสอบหลายวิชาติดกัน" },
      { kind: "note", by: "A", text: "ให้ 1 คนทำให้ดูในห้องเรียน" },
    ]),
    minds: [
      { by: "A", first: "เพื่อนขี้เกียจ", now: "อยากอ่าน แต่ไม่รู้ว่าเริ่มตรงไหน" },
      { by: "B", first: "ทุกคนอ่านไม่ทันเหมือนกัน", now: "คนสอบวิชาเดียวไม่เจอเรื่องนี้" },
      { by: "C", first: "ม.6 น่าจะเจอหนักสุด" },
    ],
  },
  2: {
    answer: "ใช้ 18 นาทีกว่าจะเริ่มอ่าน ทีมทำแค่คืนก่อนสอบ",
    pieces: lay(TALL_LEFT, [
      { kind: "sketch", by: "C", text: "เปิดหนังสือ 4 เล่มสลับกัน" },
      { kind: "note", by: "B", text: "จับเวลาแล้ว 18 นาทีกว่าจะเริ่ม" },
      { kind: "note", by: "A", text: "ถามเพื่อนในแชตก่อนทุกครั้ง" },
      { kind: "note", by: "C", text: "ทำให้เล็กลง แค่คืนก่อนสอบ" },
    ]),
    minds: [
      { by: "A", first: "ใช้ 5 นาทีเลือก", now: "18 นาที" },
      { by: "B", first: "เขาวางแผนไว้แล้ว", now: "เปิดเล่มที่อยู่บนสุดก่อน" },
      { by: "C", first: "ถ้าเกิน 10 นาที เราจะทำต่อ" },
    ],
  },
  3: {
    answer: "ตัดปฏิทินออก และ 3 คนจะลองคืนวันจันทร์ 25 ม.ค.",
    pieces: lay(TALL_LEFT, [
      { kind: "sketch", by: "A", text: "แบบที่ 1 มีรอยขีดแก้" },
      { kind: "note", by: "B", text: "เขาตัดปฏิทินออก" },
      { kind: "note", by: "C", text: "มองหาแค่ปุ่มเริ่ม" },
      { kind: "note", by: "A", text: "3 คนจะลองคืนวันจันทร์ 25 ม.ค." },
    ]),
    minds: [
      { by: "A", first: "คนจะชอบปฏิทิน", now: "ตัดออกทั้งหน้า" },
      { by: "B", first: "ต้องกรอกทุกวิชา", now: "ขอแค่ 3 วิชา" },
      { by: "C", first: "เขาจะมองหาปุ่มเริ่มก่อน" },
    ],
  },
};

/** A stop's made-up work: the library team's, or that of the team without a partner. */
export const sampleWork = (stop: number, solo: boolean): StopWork => (solo && SOLO_WORK[stop]) || SAMPLE_WORK[stop];

/** What is in the area so far. Part way, the last piece and the viewer's own note are still missing. */
export function piecesAt(stop: number, work: Work, solo = false): Piece[] {
  const { pieces } = sampleWork(stop, solo);
  if (work === "empty") return [];
  return work === "sent" ? pieces : pieces.slice(0, -1);
}

export function mindsAt(stop: number, work: Work, solo = false): Mind[] {
  const { minds } = sampleWork(stop, solo);
  if (work === "empty") return [];
  return work === "sent" ? minds : minds.filter((mind) => mind.by !== VIEWER);
}
