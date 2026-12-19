/**
 * The three belts on the SHIFT High map, each a real stretch of the solar system: the asteroid belt
 * past Mars, the centaurs between Saturn and Uranus, and the Kuiper belt past Neptune. Each lies
 * between two zones and asks the one question a team should be able to answer before it flies on:
 * why the question matters, and what a mentor would need to see.
 * Drafts from Big (2026-12-19); a belt is a checkpoint, not a lock.
 */
export type Belt = {
  /** 1 to 3. Belt n lies between zone n and zone n + 1. */
  n: 1 | 2 | 3;
  /** The zones on either side, by number. */
  from: 1 | 2 | 3;
  to: 2 | 3 | 4;
  /** The real stretch of the solar system the ship crosses here, Thai and English. */
  place: string;
  placeEn: string;
  /** The question the belt asks, Thai, short. */
  question: string;
  /** Why answering it first matters, one Thai sentence. */
  why: string;
  /** What shows the team may cross, one Thai sentence. Observable, not a feeling. */
  gate: string;
};

export const BELTS: Belt[] = [
  {
    n: 1,
    from: 1,
    to: 2,
    place: "แถบดาวเคราะห์น้อย",
    placeEn: "Asteroid belt",
    question: "ปัญหานี้จริงพอให้ลงมือสร้างหรือยัง",
    why: "ถ้าลงมือสร้างก่อนรู้ว่าปัญหามีจริง จะเสียเวลาทำของที่ไม่มีใครใช้",
    gate: "มีคำพูดจริงจากคนที่เจอปัญหา และรู้ว่าเขาเสียอะไรไปบ้าง",
  },
  {
    n: 2,
    from: 2,
    to: 3,
    place: "กลุ่มเซนทอร์",
    placeEn: "Centaurs",
    question: "มีคนใช้จริงหรือยัง",
    why: "ถ้ารีบขยายก่อนมีคนใช้จริง คนใหม่เข้ามาลองแล้วก็จะหายไปหมด",
    gate: "มีคนนอกทีมลองใช้ แล้วกลับมาใช้อีกเองโดยไม่ต้องตาม",
  },
  {
    n: 3,
    from: 3,
    to: 4,
    place: "แถบไคเปอร์",
    placeEn: "Kuiper belt",
    question: "หาคนใช้ใหม่ซ้ำได้หรือยัง",
    why: "ถ้ายังไม่รู้ทางหาคนใช้ที่ทำซ้ำได้ ทีมจะโตแค่ตอนที่เราออกแรงเอง",
    gate: "มีวิธีหาคนใช้หนึ่งช่องทางที่พาคนใหม่เข้ามาได้มากกว่า 1 รอบ",
  },
];

export function beltByN(n: number): Belt | undefined {
  return BELTS.find((belt) => belt.n === n);
}
