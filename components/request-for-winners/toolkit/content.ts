/**
 * The Shift[High] toolkit (Big, 2026-12-18): a 6-point check, then one kit for each of the six things
 * real use takes, the same six /shift-high lists under the iceberg (ShiftHighWhy). The check and
 * Kit 1 are free; the other kits are for teams in the round (Big: "free check and kit 1"). A team
 * brings its filled-in kit sheet to mentor time (Big: "Yes").
 *
 * Sources: the Island quest guide (docs/designs/shift-high-quest-pitfalls.md, Act 1), the Elemental
 * workshop of 5 Dec (lib/hackathon/elemental/guidebook.ts) and the interview method on /shift-high
 * (theme-test/copy.ts, COPY.listen). Lines written new for this page are marked [TH-REVIEW].
 */

export type Score = 0 | 1 | 2;

export interface CheckArea {
  key: string;
  /** The need, as /shift-high names it. */
  title: string;
  /** [TH-REVIEW] one question a team can answer from what it has done, not what it plans. */
  question: string;
  /** Three answers, worst to best: they score 0, 1 and 2. [TH-REVIEW] */
  answers: readonly [string, string, string];
  /** The kit for this need. */
  kit: string;
  /** Only Kit 1 is free; it has a page. */
  href?: string;
}

export const CHECK: readonly CheckArea[] = [
  {
    key: "users",
    title: "คนใช้จริง",
    question: "คุยกับคนที่จะใช้จริงมาแล้วกี่คน",
    answers: ["ยังไม่ได้คุยกับใคร", "คุยแล้ว 1 ถึง 2 คน", "คุยแล้ว 3 คนขึ้นไป"],
    kit: "ชุดที่ 1 หาคนใช้จริง",
    href: "/shift-high/kit/find-users",
  },
  {
    key: "problem",
    title: "ปัญหาที่มีอยู่จริง",
    question: "มีคนเล่าให้ฟังไหมว่า ครั้งล่าสุดที่เจอปัญหานี้ เกิดอะไรขึ้น",
    answers: ["ยังไม่มี", "มีคนเล่าแล้ว แต่ยังไม่เจอเรื่องซ้ำกัน", "หลายคนเล่าเรื่องคล้ายกัน"],
    kit: "ชุดที่ 2 พิสูจน์ว่าปัญหามีจริง",
  },
  {
    key: "feedback",
    title: "ให้คนลอง แล้วเอามาแก้",
    question: "มีคนนอกทีมลองใช้ของที่ทำแล้วหรือยัง",
    answers: ["ยังไม่มี", "ลองแล้ว แต่ยังไม่ได้ให้ลองซ้ำหลังแก้", "ลองแล้ว แก้ตาม แล้วให้ลองอีกรอบ"],
    kit: "ชุดที่ 3 ให้ลอง แล้วแก้",
  },
  {
    key: "reach",
    title: "วิธีเข้าถึงคนใช้",
    question: "คนที่ไม่รู้จักทีม เข้ามาใช้ของที่ทำแล้วหรือยัง",
    answers: ["ยังไม่มี", "มี แต่ทีมต้องส่งลิงก์ให้", "มีคนหาเจอและเข้ามาใช้เองแล้ว"],
    kit: "ชุดที่ 4 พาไปถึงคนใช้",
  },
  {
    key: "daily",
    title: "ใช้ได้ทุกวัน ไม่ใช่แค่วันเดโม",
    question: "เคยเปิดให้คนใช้ครบหนึ่งสัปดาห์ โดยทีมไม่ต้องคอยช่วยไหม",
    answers: ["ยังไม่มีของที่ใช้ได้", "ใช้ได้ แต่ทีมต้องคอยช่วย", "ใช้ได้ครบสัปดาห์ โดยทีมไม่ต้องช่วย"],
    kit: "ชุดที่ 5 สร้างให้ใช้ได้ทุกวัน",
  },
  {
    key: "next",
    title: "เหตุผลที่ทีมจะทำต่อ",
    question: "มีอะไรที่ทำให้ทีมทำต่อหลัง Demo Day ได้แล้วหรือยัง",
    answers: ["ยังไม่มี", "มีคนสนใจ แต่ยังไม่ตกลง", "มีรายได้ มีพาร์ตเนอร์ หรือมีคนตกลงเอาไปใช้แล้ว"],
    kit: "ชุดที่ 6 หาเหตุผลที่จะทำต่อ",
  },
];

/** The need to start with: the lowest score, and on a tie the earlier one, since each builds on the last. */
export function weakest(scores: readonly Score[]): number {
  let at = 0;
  scores.forEach((s, i) => {
    if (s < scores[at]) at = i;
  });
  return at;
}

/** Kit 1: find real users. Free (Big, 2026-12-18). */
export const KIT_FIND_USERS = {
  title: "ชุดที่ 1 หาคนใช้จริง",
  // Island quest 1's purpose.
  lead: "ก่อนสร้างอะไรเพิ่ม หาคนที่เจอปัญหานี้จริง แล้วไปคุยกับเขา",
  // Island quests 1 and 2, in one line. [TH-REVIEW]
  doneWhen: "คุยกับคนที่เจอปัญหานี้จริงครบ 3 คน คนละ 10 นาที แล้วจดให้ได้ว่าครั้งล่าสุดที่แต่ละคนเจอปัญหานี้ เกิดอะไรขึ้น",
  steps: {
    who: {
      title: "ระบุให้ชัดว่าเขาเป็นใคร",
      // Island quest 1, pitfall A.
      body: "บอกให้ได้ว่าเขาเป็นใคร อยู่ที่ไหน เจอได้เมื่อไหร่",
      not: "นักเรียน",
      but: "นักเรียน ม.6 ที่อ่านหนังสือสอบคนเดียวตอนดึก",
      fill: ["คนใช้ของเราคือ", "เจอเขาได้ที่", "ช่วงเวลา"],
    },
    list: {
      title: "ลิสต์คนที่ติดต่อได้ 10 คน",
      // Island quest 1, pitfall B.
      body: "เริ่มจากคนใกล้ตัวก่อน เช่น ครู ร้านของญาติ รุ่นพี่ เขียนแค่ว่าเขาเป็นใคร ไม่ต้องใส่ชื่อจริง",
      columns: ["เขาเป็นใคร (บทบาท)", "ติดต่อผ่านใคร หรือทางไหน", "ทักแล้ว"],
      rows: 10,
    },
    invite: {
      title: "ส่งข้อความชวนคุย",
      body: "ขอแค่ 10 นาที บอกให้ชัดว่าอยากฟังเรื่องอะไร และไม่ได้มาขายของ", // [TH-REVIEW]
      // [TH-REVIEW] a template; the blanks are the team's.
      message:
        "สวัสดีครับ/ค่ะ เราชื่อ ____ เป็นนักเรียน ____ กำลังทำ project เรื่อง ____ อยากขอฟังเรื่องที่คุณเจอเกี่ยวกับ ____ สัก 10 นาที ไม่ได้ขายของ ไม่ต้องเตรียมอะไร สะดวกคุยวันไหนบ้างครับ/คะ",
    },
    ask: {
      title: "ถาม 5 ข้อนี้",
      body: "ถามถึงเรื่องที่เกิดขึ้นจริง ไม่ใช่ความเห็นต่อไอเดียของคุณ", // Island quest 2's purpose, shortened.
      questions: [
        "ครั้งล่าสุดที่เจอเรื่อง ____ เกิดอะไรขึ้น", // Island quest 2, example
        "ตอนนั้นทำยังไง ตอนนี้แก้ยังไง", // COPY.listen
        "วิธีนี้ยุ่งยาก เสียเวลา หรือเสียเงินแค่ไหน", // COPY.listen
        "เคยลองวิธีอื่นไหม ตอนนี้ยังใช้อยู่ไหม เพราะอะไร", // [TH-REVIEW] the workshop's workaround hunt
        "มีใครอีกไหมที่เจอเรื่องนี้ แนะนำให้เราคุยได้ไหม", // Island quest 3: ask for 2 more people
      ],
      // Island quest 2, the pitfall.
      dont: "อย่าถามว่า “ถ้ามีแอปนี้จะใช้ไหม” เก็บไอเดียของคุณไว้เล่าตอนท้าย",
    },
    note: {
      title: "จดทันทีหลังคุย",
      // Island quest 1, evidence.
      body: "เขาเป็นใคร (บอกแค่บทบาท) คุยกันที่ไหน นานแค่ไหน และเขาเล่าอะไรที่คุณไม่เคยรู้",
    },
  },
  /** A made-up team, from the Island guide's own examples. [TH-REVIEW] */
  example: {
    team: "ตัวอย่าง: ทีมทำระบบสั่งข้าวล่วงหน้าให้ร้านหน้าโรงเรียน",
    who: "แม่ค้าข้าวมันไก่หน้าโรงเรียนที่ขายถึงสองทุ่ม เจอได้ที่ร้าน ช่วงบ่ายสามหลังของหมดรอบเที่ยง",
    list: ["แม่ค้าร้านข้าวหน้าโรงเรียน (ผ่านครูประจำชั้น)", "ป้าที่ขายข้าวในโรงอาหาร (เดินไปคุยเอง)", "รุ่นพี่ที่ช่วยร้านของญาติ (ทักใน LINE)"],
    heard: "คุยกับคนขายข้าว 3 คน แล้วพบว่าปัญหาจริงไม่ใช่ลูกค้าน้อย แต่คือเตรียมของไม่ทัน",
  },
  /** The workshop clips of 5 Dec, on YouTube. */
  clips: [
    { title: "หาคนจาก 3 วง", length: "3:36", url: "https://youtu.be/p525QCoWBGw" },
    { title: "Mom Test: ถามยังไงให้ได้ความจริง", length: "4:22", url: "https://youtu.be/aURPS4LRcMw" },
  ],
  // The Island guide's safeguarding line: students are minors, and this sends them to adults.
  safety:
    "ก่อนไปเจอใคร บอกพ่อแม่หรือครูว่าจะไปคุยกับใคร นัดที่โรงเรียน ที่สาธารณะ หรือคุยออนไลน์โดยมีคนอื่นอยู่ด้วย และไม่ใส่ชื่อจริง เบอร์โทร หรือที่อยู่ของเขาในบันทึก",
} as const;

/** What a team gets in Shift[High], for "สิ่งที่ทีมคุณได้" on /shift-high. [TH-REVIEW] */
export const WHAT_YOU_GET = [
  { title: "แผนของทีมคุณเอง", body: "เช็ก project 6 ด้าน แล้วดูว่าทีมควรเริ่มตรงไหน" },
  { title: "ชุดเครื่องมือ 6 ชุด", body: "แต่ละชุดมีชีตให้กรอก ตัวอย่างที่กรอกแล้ว และคลิปสั้น" },
  { title: "Mentor สัปดาห์ละ 3 ครั้ง", body: "ช่วยแก้งานที่ทีมทำมาจริง เอาชีตที่กรอกแล้วมาด้วย" },
  { title: "หลักฐานที่เก็บไว้ใช้ต่อได้", body: "บันทึกการคุยกับผู้ใช้ ผลทดสอบ และลิงก์ผลงาน" },
] as const;
