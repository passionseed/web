/**
 * What /shift-high/curriculum says: the curriculum Big agreed on 27 Dec 2026, planned backward from Demo Day.
 * A team learns in loops ("รอบ"), and the 7 planets are knowledge to use, not steps to pass.
 * Every Thai line is a DRAFT until Big rewrites it.
 *
 * The planets' words are the same as in the voyage preview (./voyage.ts and ./voyage-skills.ts on #821).
 * Once that is merged, read them from there and keep only the page's own words here.
 */

import { skillById } from ".";

export type Skill = {
  name: string;
  /** The same skill in ./skills.ts, which explains it at length. The two new skills have none yet. */
  id?: string;
  /** What to do for level 1, on a first visit, and for level 2, which asks for more. */
  levels: readonly [string, string];
};

export type Planet = Skill & {
  /** 1 to 7: which picture. Never shown, because planets have no order. */
  n: number;
  question: string;
  /** How a team can tell it knows this well. A place to get to over many loops, never a gate. */
  know: readonly [string, string];
};

/** \u2060 keeps a phone from breaking a word in two. */
export const PLANETS: readonly Planet[] = [
  {
    n: 1,
    question: "ใครเจอปัญหานี้หนักสุด",
    name: "หาคนที่ใช่มาคุย",
    id: "find-people",
    levels: ["ถาม 1 คนว่า “ครั้งล่าสุดที่เจอเรื่องนี้คือเมื่อไหร่”", "ไปถามคนอีกกลุ่มที่ยังไม่เคยถาม"],
    know: ["คุยกับคนที่เจอเรื่องนี้จริงครบ 5 คน", "เขียนได้ในประโยคเดียวว่าใครเจอปัญหาอะไรหนักสุด โดยไม่มีวิธีแก้ปนอยู่"],
  },
  {
    n: 2,
    question: "ตอนนี้เขาแก้ยัง\u2060ไง ไปต่อหรือเปลี่ยน",
    name: "หาช่องว่าง",
    id: "white-space",
    levels: ["ขอให้เขาทำให้ดูว่าตอนนี้แก้ยังไง แล้วจับเวลา", "เทียบ 2 คนที่แก้ไม่เหมือนกัน ใครเสียแรงกว่า"],
    know: ["บอกได้ว่าตอนนี้เขาแก้ยังไงอยู่ และเสียเวลา เงิน หรือแรงไปเท่าไหร่", "ทีมเลือกแล้วว่าจะไปต่อ ทำให้เล็กลง หรือเลิกทำเรื่องนี้ พร้อมเหตุผล"],
  },
  {
    n: 3,
    question: "ของเราช่วยอะไรเขา",
    name: "ทดสอบก่อนสร้าง",
    id: "test-before-build",
    levels: ["วาดหน้าจอแรกลงกระดาษ แล้วเอาไปให้เขาดู", "ตัดให้เหลืออย่างเดียวที่เขาขาดไม่ได้"],
    know: ["บอกได้ในประโยคเดียวว่าช่วยใคร ทำอะไร แล้วเขาได้อะไร", "เอาภาพร่างให้คนที่เจอปัญหานี้ดู 1 คน แล้วจดว่าเขาว่ายังไง"],
  },
  {
    n: 4,
    question: "เปิดใช้ได้จริงไหม",
    name: "สร้างด้วย AI",
    id: "ai-build",
    levels: ["ทำงานหลักอย่างเดียวให้จบ แล้วส่งลิงก์ให้ 1 คนเปิดเอง", "ให้คนที่ไม่เคยเห็นเลยลองใช้จนจบ โดยเราไม่ช่วย"],
    know: ["มีลิงก์ที่คนอื่นเปิดเองได้ โดยทีมไม่ต้องช่วย", "คนนอกทีมที่เพิ่งเคยเห็น ใช้งานหลักได้จนจบ และได้ผลตรงกับของจริง"],
  },
  {
    n: 5,
    question: "คนจริงใช้แล้วเป็นยัง\u2060ไง",
    name: "ให้คนจริงลองใช้",
    id: "user-test",
    levels: ["ให้ 1 คนลอง นั่งดูเงียบๆ แล้วจดตรงที่เขาหยุด", "ให้เขาใช้ตอนที่ต้องใช้จริง ไม่ใช่แค่ลองให้เราดู"],
    know: ["นั่งดูคนจริงลองใช้ครบ 5 คน โดยไม่บอกใบ้", "แก้ไปแล้วอย่างน้อย 1 อย่าง จากสิ่งที่เห็น"],
  },
  {
    n: 6,
    question: "มีใครกลับมาใช้เองไหม",
    name: "กลับไปหาคนเดิม",
    levels: ["กลับไปหาคนที่เคยลอง ถามว่าใช้อีกไหม เพราะอะไร", "ดูว่าใครกลับมาเองโดยที่เราไม่ได้ตาม"],
    know: ["ครบ 1 สัปดาห์แล้ว กลับไปถามครบทั้ง 5 คน", "บอกได้ว่าทำไมเขาถึงกลับมา หรือไม่กลับมา"],
  },
  {
    n: 7,
    question: "เล่าให้ฟังใน 3 นาที",
    name: "เล่าเรื่องให้จำได้",
    id: "pitch-story",
    levels: ["เล่าให้คนที่ไม่รู้จักโปร\u2060เจ\u2060กต์ฟัง แล้วให้เขาเล่ากลับ", "เปิดบันทึก แล้วเล่ารอบที่เราเดาผิดมากที่สุด"],
    know: ["เปิดของจริงให้ดูสดๆ แล้วปิดด้วยคำขอ 1 อย่าง ว่าขออะไร จากใคร", "เล่าเรื่องที่ทีมเคยคิดผิดด้วย 1 เรื่อง"],
  },
];

/** The two skills practised in every loop, whatever its planets. */
export const EVERY_LOOP: readonly Skill[] = [
  { name: "จับสมมติฐาน", id: "assumptions", levels: ["เขียนไว้ก่อนไปเจอ ว่าเราเดาว่าเขาจะทำอะไร", "เลือกเองว่าเดาข้อไหนผิดแล้วพังหมด แล้วไปหาคำตอบข้อนั้นก่อน"] },
  { name: "ช่วยทีมอื่น", levels: ["ถามทีมอื่น 1 คำถาม ที่ทำให้เขาเห็นว่ายังไม่รู้อะไร", "ทีมนั้นเอาคำถามเราไปหาคำตอบจริง แล้วกลับมาเล่า"] },
];

/** The same skill in the skills file: what it is, why it matters and what a mentor asks. Undefined for the two new ones. */
export const aboutSkill = ({ id }: Skill) => (id ? skillById(id) : undefined);

export const SKILL_COUNT = PLANETS.length + EVERY_LOOP.length;

/** Loop 1 is ours, and easy. After that the team picks. */
export const FIRST_LOOP_PLANETS: readonly number[] = [1, 3, 5];

export const HEAD = {
  title: "ออกไปเจอคนจริง แล้วก\u2060ลับมาทำให้ดีขึ้น",
  lead: "SHIFT High เรียนเป็นรอบสั้นๆ รอบละ 1 คำถาม พอถึง Demo Day ทุกคนหาคำตอบเองเป็น และเลือกเองได้ว่าจะทำอะไรต่อ",
} as const;

export const LOOP = {
  id: "loop",
  tab: "1 รอบ",
  title: "1 รอบทำอะไรบ้าง",
  steps: [
    { do: "ยังไม่รู้อะไร", how: "เลือกข้อที่เรายังเดาอยู่ และถ้าเดาผิดแล้วพังทั้งโปร\u2060เจ\u2060กต์" },
    { do: "หาคำตอบด้วยวิธีที่ง่ายที่สุด", how: "ถามเขา ไปดูเขาทำ หรือทำของเล็กๆ ให้เขาลอง" },
    { do: "คนจริงทำให้เห็น", how: "ดูว่าเขาทำอะไร คำชมหรือคำว่าน่าใช้ยังไม่นับ" },
    { do: "ได้รู้อะไร", how: "เทียบกับที่เดาไว้ แล้วเลือกคำถามของรอบต่อไป" },
  ],
  prompts: {
    title: "4 คำถามไว้ช่วยคิด",
    hint: "ไม่ใช่ข้อสอบ ตอบว่ายังไม่รู้ก็ได้",
    asks: [
      "เรื่องนี้เกิดกับเขาจริงไหม ครั้งล่าสุดเมื่อไหร่ แล้วเขาเสียอะไรไป",
      "เขาทำยังไงกับมัน ถ้าไม่ได้ทำอะไร อะไรขวางอยู่",
      "ตอนที่เขามีโอกาสใช้ของเราจริงๆ เกิดอะไรขึ้น",
      "พอเจอเรื่องนี้อีก เขากลับมาใช้เองไหม",
    ],
  },
} as const;

export const MONTH = {
  id: "month",
  tab: "ตาราง",
  title: "ตาราง",
  lead: "คลาสทุกจันทร์ พุธ เสาร์ 19:00",
  parts: [
    { when: "4 ถึง 9 ม.ค.", name: "รอบแรก พี่พาทำ", what: "คุยกับคนที่เจอเรื่องนี้จริง ทำของเล็กๆ ให้เขาลอง แล้วดูว่าเดาถูกไหม" },
    { when: "11 ถึง 27 ม.ค.", name: "ทีมเลือกเอง", what: "ทีมเลือกคำถามและดาวเอง กี่รอบก็ได้ พี่ช่วยน้อยลงเรื่อยๆ" },
    { when: "28 ม.ค. ถึง 2 ก.พ.", name: "พัก", what: "ไม่มีคลาส ไม่มีงาน" },
    { when: "พุธ 3 ก.พ.", name: "ซ้อมเล่า", what: "เล่าให้ทีมอื่นฟัง แล้วให้เขาเล่ากลับว่าจำอะไรได้" },
    { when: "เสาร์ 6 ก.พ.", name: "Demo Day", what: "เล่าให้คนที่ใช้ของเรา ผู้ปกครอง รุ่นพี่ SHIFT และนัก\u2060ลงทุนที่เรารู้จักฟัง" },
  ],
} as const;

export const SKY = {
  id: "planets",
  tab: "7 ดาว",
  title: `7 ดาว ${SKILL_COUNT} ทักษะ`,
  lead: "ดาวคือความรู้ที่หยิบมาใช้ตอนต้องใช้ ไม่ต้องไปตามลำดับ และกลับมาดาวเดิมได้",
  levels: "แต่ละทักษะมี 2 เลเวล พี่ให้เมื่อเห็นว่าทำได้จริง ไม่มีคะแนน ไม่มีอันดับ",
  first: "รอบแรก",
  more: "อ่านเพิ่ม",
  what: "คืออะไร",
  why: "ทำไมต้องฝึก",
  asks: "พี่จะถามว่า",
  know: "รู้เรื่องนี้ดีเมื่อ",
  every: { title: "ฝึกได้ทุกรอบ", lead: "ไม่ว่ารอบนั้นจะไปดาวไหน" },
} as const;

export const TEAM = {
  id: "team",
  tab: "ในทีม",
  title: "ในทีมทำงานกันยังไง",
  rules: [
    { name: "กัปตัน", what: "แต่ละรอบมีกัปตัน 1 คน ทีมใหญ่เป็นคู่ได้ กัปตันเลือกคำถามและเป็นคนคุยกับคนจริง ทีมตกลงกันเองว่าใครเป็น ให้คนที่ยังไม่เคยได้ก่อน ทุกคนได้เป็นอย่างน้อย 1 รอบ" },
    { name: "ไปเจอคนจริง", what: "ไปกับเพื่อนในทีม ที่ที่เขาทำงาน ในเวลาทำการ และบอกที่บ้านก่อน เขาไม่สะดวกก็ไม่เป็นไร เราไม่จดชื่อและไม่อัดเสียง" },
    { name: "ติดอยู่", what: "ทุกทีมเคยติด ไม่ได้แปลว่าแพ้ บอกพี่ได้ แล้วพี่จะเข้าไปหาในห้องของทีม" },
  ],
} as const;

export const END = {
  id: "demo-day",
  tab: "Demo Day",
  title: "แบบไหนถึงเรียกว่าสำเร็จ",
  yes: "ของยังหยาบ แต่มีคนจริงลองแล้ว และทีมบอกได้ว่าเขาทำให้เปลี่ยนอะไร",
  no: "ของสวย แต่ยังไม่มีใครได้ลอง",
  labels: { yes: "สำเร็จ", no: "ยังไม่สำเร็จ" },
  after: "Demo Day ไม่ใช่จุดจบ ทุกทีมบอกว่ารอบต่อไปจะไปหาคำ\u2060ตอบเรื่องอะไร",
} as const;

/** In page order. */
export const SECTIONS = [LOOP, MONTH, SKY, TEAM, END] as const;
