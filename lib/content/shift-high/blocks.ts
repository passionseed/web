/**
 * The foundation check: what a team's product stands on. The blocks come from the 7 stops
 * (./stops.ts), roots first, so this is the stops seen from the side and not a second system.
 * Big, 22 Dec: teams build a good idea and still get no good feedback; "they just need to look at the
 * roots, like, which way is weak, which building blocks are risky."
 *
 * Every Thai line is a DRAFT until Big rewrites it. Used by the loop preview (lib/shift-high/foundation.ts).
 */

export const BLOCK_IDS = ["who", "problem", "today", "promise", "works", "used", "back"] as const;
export type BlockId = (typeof BLOCK_IDS)[number];

/** How solid a block is, by its evidence. */
export const LEVELS = ["guess", "heard", "seen"] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_COPY: Record<Level, { label: string; means: string }> = {
  guess: { label: "ยังเดาอยู่", means: "ทีมคิดเอง ยังไม่ได้ถามใคร" },
  heard: { label: "ได้ยินจากคนจริง", means: "คนที่เจอเรื่องนี้เล่าให้ฟัง" },
  seen: { label: "เห็นคนทำจริง", means: "ทีมเห็นกับตา หรือมีของที่เขาทำให้ดู" },
};

export type Block = {
  id: BlockId;
  /** The stop this block belongs to (1 to 6). Stop 7 tells the story and adds no block. */
  stop: number;
  name: string;
  /** The question that shows whether it holds. */
  ask: string;
  /** What this block looks like when it is weak, so a team can recognise it. */
  weak: string;
  /** One small test to run this week. */
  test: string;
};

/** Roots first: each block stands on the ones before it. */
export const BLOCKS: readonly Block[] = [
  {
    id: "who",
    stop: 1,
    name: "ใครเจอหนักสุด",
    ask: "คนกลุ่มนี้เหมือนกันตรงไหน แล้วใครไม่ใช่กลุ่มนี้",
    weak: "กลุ่มกว้างไป แต่ละคนที่คุยเจอไม่เหมือนกัน",
    test: "แยกคนที่เคยคุยเป็น 2 กลุ่มตามสิ่งที่เขาเจอ แล้วไปคุยกับกลุ่มที่เจอหนักกว่าเพิ่ม 2 คน",
  },
  {
    id: "problem",
    stop: 1,
    name: "ปัญหา",
    ask: "ครั้งล่าสุดที่เกิดขึ้นคือเมื่อไหร่",
    weak: "เขาบอกว่าเป็นปัญหา แต่นึกครั้งล่าสุดไม่ออก",
    test: "ถามคนกลุ่มนี้ 2 คน ให้เล่าครั้งล่าสุดที่เจอเรื่องนี้ตั้งแต่ต้นจนจบ",
  },
  {
    id: "today",
    stop: 2,
    name: "ตอนนี้เขาทำยังไง",
    ask: "ถ้าไม่มีของเรา พรุ่งนี้เขาจะทำยังไง",
    weak: "วิธีเดิมก็พอใช้ได้ เขาไม่ได้เสียอะไรมาก",
    test: "ขอให้ 1 คนทำให้ดูว่าตอนนี้เขาแก้เรื่องนี้ยังไง แล้วจับเวลา",
  },
  {
    id: "promise",
    stop: 3,
    name: "ของเราช่วยอะไร",
    ask: "ถ้าเหลืออย่างเดียว จะเก็บอะไรไว้",
    weak: "เขาเข้าใจว่าทำอะไรได้ แต่ไม่รู้ว่าจะใช้ตอนไหน",
    test: "อ่านประโยคเดียวของทีมให้ 2 คนฟัง แล้วให้เขาเล่ากลับว่าได้อะไร",
  },
  {
    id: "works",
    stop: 4,
    name: "ใช้ได้จริง",
    ask: "คนที่เพิ่งเคยเห็น ทำงานหลักจนจบเองได้ไหม แล้วสิ่งที่ได้ตรงกับของจริงไหม",
    weak: "ใช้ได้เมื่อทีมคอยบอก หรือเปิดได้แต่ข้อมูลไม่ตรงกับของจริง",
    test: "ส่งลิงก์ให้คนนอกทีม 1 คน ดูเงียบๆ ว่าทำจบไหม แล้วเทียบสิ่งที่ได้กับของจริง",
  },
  {
    id: "used",
    stop: 5,
    name: "คนใช้แล้วได้ผล",
    ask: "หลังใช้แล้ว อะไรในวันนั้นของเขาเปลี่ยนไป",
    weak: "เขาชมว่าดี แต่ไม่ได้ใช้ทำอะไรต่อ",
    test: "นั่งดูอีก 1 คนใช้กับเรื่องจริงของเขา ไม่ใช่เรื่องสมมติ",
  },
  {
    id: "back",
    stop: 6,
    name: "กลับมาใช้เอง",
    ask: "มีใครกลับมาโดยที่เราไม่ได้ทักไปไหม",
    weak: "ใช้ครั้งเดียวแล้วหายไป",
    test: "ถามคนที่หายไป 1 คน ว่าครั้งต่อมาที่เจอเรื่องนี้ เขาทำยังไง",
  },
];

const INDEX = new Map(BLOCKS.map((block) => [block.id, block]));

export function blockById(id: BlockId): Block {
  return INDEX.get(id)!;
}

/** What a team can pick for how people took its work. The same words show on the mentor's page. */
export const REACTION_COPY = {
  good: "ชอบ อยากใช้ต่อ",
  lukewarm: "เฉยๆ",
  cant: "ทำไม่จบ หรือหาไม่เจอ",
  bad: "ทำได้ แต่ไม่อยากใช้ต่อ",
  none: "ยังไม่มีใครลอง",
} as const;

/** Everything else the foundation check says. */
export const FOUNDATION_COPY = {
  title: "แต่ละเรื่อง ทีมรู้จากไหน",
  lead: "ยังเดาอยู่ก็สร้างต่อได้ แค่รู้ว่าเรื่องไหนหลักฐานน้อยที่สุด แล้วไปเช็กทีละเรื่อง",
  riskiest: "เรื่องที่หลักฐานน้อยที่สุด",
  /** Instead of `riskiest` when the team has not said yet how it knows. */
  unsure: "เรื่องที่ทีมยังไม่ได้บอกว่ารู้จากไหน",
  /** How sure the team is, always apart from what it sent. */
  sure: "รู้จากไหน",
  untold: "ทีมยังไม่ได้บอก",
  nothing: "ยังไม่ได้ส่งงานเรื่องนี้",
  /** Above the same block once it is the team's one thing. */
  why: "เรื่องที่กำลังเช็ก",
  test: "ลองทำสัปดาห์นี้",
  /** Shown under what people did, in the team's words, when they did not want to go on. Never says why they did not. */
  trace: "ไม่ต้องทำใหม่ทั้งหมด ไล่กลับไปดูว่าเรื่องไหนที่ทีมยังเดาอยู่ แล้วไปเช็กเรื่องนั้น",
  /** The same place, when they could not finish. */
  cant: "ทำไม่จบ ไม่ได้แปลว่าเขาไม่ชอบ ดูก่อนว่าเขาหยุดตรงไหน แล้วแก้ตรงนั้น",
  back: "งานที่ทำไว้ยังอยู่ครบ",
  confirmed: "พี่เห็นด้วย",
  questioned: "พี่ยังไม่แน่ใจ",
} as const;
