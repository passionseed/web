/**
 * What goes with each of the 7 stops (./stops.ts): one short lesson,
 * what the AI coach teaches, and a mentor guide. Used by the loop preview (/shift-high/loop).
 *
 * Every Thai line is a DRAFT until Big rewrites it. Only existing PassionSeed lessons are linked
 * (lib/elemental/web/lessons.ts, checked by a test). A stop with no fitting lesson says so with null.
 * The optional sheet for the board is drawn in components/shift/high/stops/StopCanvas.tsx.
 */

import { ONE_STUDENT } from "./safety";

export type CheckGuide = {
  /** What a mentor can see when the check is met. */
  seen: string;
  /** What looks like it, but is not there yet. */
  notYet: string;
  /** The question to ask instead of telling. */
  ask: string;
};

export type StopGuide = {
  lesson: { id: string; label: string; name?: string; why: string } | null;
  /** "ช่วยสอน<teach>ให้ฉันเข้าใจ" in the coach prompt. */
  teach: string;
  /** One guide per check, in the order of the stop's `checks`. */
  guide: [CheckGuide, CheckGuide];
};

export const STOP_GUIDES: Record<number, StopGuide> = {
  1: {
    lesson: { id: "mom-test", label: "ถามยังไงไม่ให้คนตอบเอาใจเรา", name: "Mom Test", why: "ดูก่อนไปคุย จะได้ถามแล้วได้เรื่องจริง" },
    teach: "วิธีถามให้ได้เรื่องที่เกิดขึ้นจริง และวิธีขอนัดไปดูอย่างสุภาพ",
    guide: [
      { seen: "แต่ละคนเล่าครั้งล่าสุดได้ บอกได้ว่าวันไหน แล้วทำอะไรต่อ", notYet: "มีแต่คำตอบว่าน่าจะใช้ เป็นความเห็นของคนในทีม หรือเป็นคำของคนที่แนะนำมา", ask: "คนที่ 2 เล่าครั้งล่าสุดว่ายังไง" },
      { seen: "บอกได้ว่าที่ไหน ใครรู้จักที่นั่น และอยากไปดูอะไร", notYet: "มีแต่ประเภท เช่น ร้านกาแฟสักร้าน", ask: "ที่บ้านหรือที่โรงเรียน ใครรู้จักที่นี่" },
    ],
  },
  2: {
    lesson: { id: "people-to-ideas", label: "3 วิธี จากเรื่องที่ได้ยิน สู่ไอเดีย", why: "ดูช่วงที่เล่าเรื่องวิธีที่คนแก้กันเองอยู่แล้ว" },
    teach: "วิธีดูคนทำงานโดยไม่กวน และวิธีนับ 1 ตัวเลขให้นับซ้ำได้",
    guide: [
      { seen: "เล่าสิ่งที่เห็นได้เป็นขั้น และมีตัวเลขที่นับเองพร้อมวิธีนับ", notYet: "ตัวเลขมาจากการถามว่าปกติใช้เวลาเท่าไหร่", ask: "ตอนนับ เริ่มนับตรงไหน หยุดตรงไหน" },
      { seen: "ประโยค “ถ้าเห็นว่า… เราจะเปลี่ยนเรื่อง” มีวันที่ก่อนวันไปดู และทีมทำตามนั้น", notYet: "เขียนประโยคนี้หลังกลับมาแล้ว หรือไปต่อเพราะเสียดาย", ask: "ที่เห็นมา ตรงกับประโยคที่เขียนไว้ไหม" },
    ],
  },
  3: {
    lesson: { id: "test-before-build", label: "ยังไม่ต้องสร้างของจริง เอาไปลองก่อน", why: "ดูแล้วจะรู้ว่าแค่กระดาษก็เอาไปลองได้" },
    teach: "วิธีเอาภาพร่าง 2 แบบไปให้คนช่วยแก้ โดยไม่ขายของ",
    guide: [
      { seen: "ภาพร่างมีรอยแก้ของเขา และเขามีของที่ใช้ได้เลยอยู่กับตัว", notYet: "เขาบอกว่าดีแล้ว ไม่ได้แก้อะไรเลย หรือเรายังไม่ได้ให้อะไรเขา", ask: "เขาตัดอะไรออก แล้วเพราะอะไร" },
      { seen: "เขาเป็นคนบอกวันเอง และบอกว่าจะลองกับงานไหน", notYet: "เขาบอกว่าได้หมด ไว้ค่อยลอง หรือทีมเป็นคนเลือกวันให้", ask: "ถ้าวันนั้นเขาไม่ว่าง ใครลองแทน" },
    ],
  },
  4: {
    lesson: { id: "install-seedstack", label: "ติดตั้ง SeedStack ใน 8 ขั้น", why: "ใช้ตอนเริ่มสร้างของจริงด้วย AI" },
    teach: "วิธีเลือกงานหลักอย่างเดียวที่ต้องใช้ได้ก่อน และวิธีทำตัวอย่างสมมติที่เหมือนของจริง",
    guide: [
      { seen: "คนนอกทีมทำจบเองจากเครื่องของเขา", notYet: "คนในทีมสาธิต หรือคอยบอกว่ากดตรงไหน", ask: "ตอนเขาลอง เราพูดอะไรช่วยไปบ้าง" },
      { seen: "คนที่ทำงานนี้บอกเองว่าตัวอย่างเหมือนของจริง และผลถูกทั้ง 3 ชิ้น", notYet: "ทีมคิดเองว่าเหมือน หรือขอเอกสารจริงที่มีชื่อคนมาใช้", ask: "เขาบอกว่าตรงไหนไม่เหมือนของจริง" },
    ],
  },
  5: {
    lesson: { id: "make-it-yours", label: "อยากทำเว็บให้สวยขึ้น: บอก AI ว่าอยากแก้อะไร", why: "ใช้ตอนแก้สิ่งที่เห็นคนติด" },
    teach: "วิธีนั่งดูคนใช้โดยไม่บอกใบ้ และวิธีเขียนไว้ก่อนว่าเห็นอะไรถึงจะไปต่อหรือหยุด",
    guide: [
      { seen: "เป็นงานจริงในวันที่เขาเลือก มีโน้ตว่าเขาหยุดตรงไหน และแก้ไปแล้ว 1 อย่าง", notYet: "ลองกับงานสมมติ หรือเราเป็นคนกดให้", ask: "เขาหยุดตรงที่เราเดาไว้ไหม" },
      { seen: "เส้นไปต่อ แก้ก่อน หรือหยุด มีวันที่ก่อนวันแรกที่ลอง", notYet: "เขียนทีหลัง หรือเขียนแค่ว่าถ้าเขาชอบก็ไปต่อ", ask: "ถ้าได้ครึ่งเดียวของที่หวัง จะทำยังไง" },
    ],
  },
  6: {
    lesson: { id: "mom-test", label: "ถามยังไงไม่ให้คนตอบเอาใจเรา", name: "Mom Test", why: "ดูซ้ำก่อนกลับไปถาม เขาจะได้กล้าบอกว่าไม่ได้ใช้" },
    teach: "วิธีเทียบก่อนกับหลัง และวิธีถามให้เขากล้าบอกว่าพอแค่นี้",
    guide: [
      { seen: "ตัวเลขก่อนกับหลังนับวิธีเดียวกัน", notYet: "เปลี่ยนวิธีนับ หรือมีแค่ตัวเลขหลัง", ask: "ถ้านับอีกวัน คิดว่าจะได้เท่าเดิมไหม" },
      { seen: "เป็นคำของเขาเอง จะต่อ แก้ หรือพอแค่นี้ก็ผ่าน", notYet: "ทีมสรุปให้ว่าเขาน่าจะใช้ต่อ", ask: "เขาพูดว่ายังไง ขอฟังคำของเขา" },
    ],
  },
  7: {
    lesson: null,
    teach: "วิธีเล่าโปรเจกต์ใน 3 นาที ด้วยของจริง เรื่องที่เดาผิด และคำขอที่ชัด",
    guide: [
      { seen: "เปิดของจริงระหว่างเล่า และเทียบที่เดากับที่เห็น", notYet: "มีแต่สไลด์ หรือบอกแค่ว่าเหนื่อย", ask: "เดาผิดไกลสุดคือเรื่องไหน" },
      { seen: "คำขอตอบได้เลยว่าได้หรือไม่ได้ และนำไปหาที่ต่อไป", notYet: "ขอกว้างๆ ว่าขอการสนับสนุน", ask: "ถ้าพี่ตอบว่าได้ พรุ่งนี้พี่ต้องทำอะไร" },
    ],
  },
};

/** The one question about a try: what people did, and what the team had not expected. DRAFT. */
export const RESULT_ASK = "เขาทำหรือพูดอะไร แล้วต่างจากที่เดาไว้ตรงไหน";

/** Asked instead of "what changed your mind" when nobody has tried the work yet. DRAFT. */
export const PLAN_ASK = "จะให้ใครลองอะไร วันไหน";

/** How a mentor runs any talk, whatever the stop. DRAFT. */
export const TALK_GUIDE = [
  ...ONE_STUDENT.mentor,
  "ให้ทีมเล่าก่อน พี่ฟัง",
  "ถามแทนบอก ไม่ทำให้ และไม่ตัดสินใจแทน",
  "จบด้วยสิ่งเดียวที่ทีมเลือกเอง",
] as const;

/** A mentor's note, the same lines as the class sheets: saw, not seen yet, one question, then what the team chose and the day. No private note. DRAFT. */
export const NOTE_LINES = {
  saw: { label: "พี่เห็นอะไร", hint: "เขียนเฉพาะสิ่งที่เห็นหรือได้ยินจริง เช่น คุยแล้ว 2 จาก 3 คน" },
  unseen: { label: "อะไรที่พี่ยังไม่เห็น", hint: "หลักฐานที่ยังขาด ไม่ใช่คำติ" },
  question: { label: "คำถาม 1 ข้อให้ทีมคิดต่อ", hint: "ถามสิ่งที่ทีมยังไม่ได้มอง ไม่ใช่คำสั่ง" },
  oneThing: { label: "สิ่งเดียวที่ทีมเลือกทำ", hint: "ให้ทีมเลือกเอง สั้นๆ เพราะจะขึ้นเป็นบรรทัดใหญ่บนหน้าทีม" },
  when: { label: "วันไหน", hint: "ให้ทีมบอกวัน เช่น วันเสาร์ 23 ม.ค." },
} as const;
