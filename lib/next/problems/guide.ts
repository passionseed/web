import type { Problem, Tool } from "../types";

/**
 * What a team gets to work with for each kind of annoyance: things worth asking, things people
 * tend to say, what to count, and a first version of the thing to build. The maker changes all of it.
 * Owned by the partner lead, together with the list of annoyances.
 */
export interface MakerGuide {
  /** Questions about last time, never "would you use this?". Three or four. */
  ask: string[];
  /** Things the owner might really say. Tapped, not typed. Four to six. */
  heard: string[];
  /** What to count while standing there, as "how many times ...". */
  count: string;
  /** A starting point that already works. */
  tool: Tool;
  /** What to ask the owner to try first. Two or three. */
  tryThis: string[];
}

const GUIDES: Record<string, MakerGuide> = {
  "wrong-table": {
    ask: ["ครั้งล่าสุดที่ส่งผิดโต๊ะเกิดอะไรขึ้น", "ตอนนั้นใครจด ใครส่ง", "พอผิดแล้วทำยังไงต่อ"],
    heard: ["คนมาพร้อมกันตอนเที่ยงครึ่ง", "จดแล้วอ่านลายมือไม่ออก", "ลูกค้าย้ายโต๊ะเอง", "มือเปียก หยิบปากกาไม่ทัน"],
    count: "เดินไปส่งแล้วต้องเดินกลับ",
    tool: { kind: "board", title: "ออเดอร์โต๊ะไหน", big: true, who: ["โต๊ะ 1", "โต๊ะ 2", "โต๊ะ 3", "โต๊ะ 4", "โต๊ะ 5", "โต๊ะ 6"], what: ["เส้นเล็ก", "เส้นใหญ่", "บะหมี่", "เกาเหลา", "ไม่ผัก", "พิเศษ"] },
    tryThis: ["รับออเดอร์แล้วกดเลขโต๊ะก่อน", "ส่งครบแล้วค่อยกดเสร็จ"],
  },
};

const ANY: MakerGuide = {
  ask: ["ครั้งล่าสุดที่เกิดเรื่องนี้เป็นยังไง", "ตอนนั้นทำยังไงต่อ", "เคยลองแก้แบบไหนมาแล้วบ้าง"],
  heard: ["เกิดตอนที่ยุ่งที่สุด", "เคยจดแล้วแต่ลืมดู", "ทำคนเดียวไม่ทัน", "คนอื่นไม่รู้ว่าต้องทำอะไร"],
  count: "เกิดเรื่องนี้ขึ้น",
  tool: { kind: "rounds", title: "ทำอะไรไปแล้วบ้าง", big: true, items: ["อย่างแรก", "อย่างที่สอง", "อย่างที่สาม"] },
  tryThis: ["ใช้ตอนที่ยุ่งที่สุดของวัน"],
};

export function makerGuide(problem: Problem): MakerGuide {
  return GUIDES[problem.kindId] ?? ANY;
}
