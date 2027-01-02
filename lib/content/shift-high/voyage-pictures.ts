/**
 * The few words in and under the picture of each skill, on the page behind อ่านเพิ่ม (Big, 28 Dec 2026: "not just wall of
 * text, do infographic"). They say in short what the live skills page says in full (`what` and `why`, ./skills.ts), and
 * the planets' own lines (./voyage.ts). All DRAFT.
 */
export const PICTURE_WORDS = {
  "find-people": {
    wrong: { ask: "ไอเดียเราดีไหม", answer: "ดี", end: "ทุกคนชม แต่พอทำเสร็จไม่มีใครใช้" },
    right: { ask: "ครั้งล่าสุดที่เจอเรื่องนี้คือเมื่อไหร่", end: "ได้ฟังเรื่องที่เกิดขึ้นจริงกับเขา" },
  },
  "white-space": { taken: "มีคนทำดีอยู่แล้ว ทำซ้ำก็เสียแรง", gap: "ตรงนี้เขายังทำได้ไม่ดี" },
  "test-before-build": {
    small: { time: "1 วัน", end: "เอาของชิ้นเล็กไปให้คนลองก่อน" },
    big: { time: "1 เดือน", end: "สร้างของชิ้นใหญ่ แล้วไม่มีคนใช้" },
  },
  "ai-build": { us: { who: "เรา", does: "รู้ว่าอยากได้อะไร" }, ai: { who: "AI", does: "ช่วยให้สร้างเร็วขึ้น" }, made: "เปิดใช้ได้จริงบนมือถือ" },
  "user-test": { steps: ["ให้คนนอกทีมลอง", "นั่งดูว่าติดตรงไหน", "แก้ แล้วให้ลองใหม่"], again: "ทำซ้ำไปเรื่อยๆ" },
  "go-back": { first: "วันที่เขาลอง", week: "ครบ 1 สัปดาห์", ask: "ใช้อีกไหม เพราะอะไร" },
  "pitch-story": { time: "3 นาที", parts: ["เรื่องของคนจริง", "เปิดของจริงให้ดู", "คำขอ 1 อย่าง"], end: "คนฟังเอาไปเล่าต่อได้" },
} as const;
export type PicturedSkill = keyof typeof PICTURE_WORDS;
