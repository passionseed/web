/**
 * Empty slots on the seven-block /shift-high page (2026-12-20). Drafts (2026-12-21) for Big to edit; Big has the final say, on /shift-high and /request-for-winners alike. One comment per
 * key: where it shows, and what it must answer. Facts (price, dates, names) stay in ../facts.ts.
 */
export const SLOTS = {
  /** Hero and finale, the paid way in (opens #pay): for a team with a project that didn't win. Must say ฿499. */
  S1_A: "มี project แต่ยังไม่ชนะ? ลุยต่อ ฿499", // DRAFT 2026-12-21, Big edits
  /** Hero and finale, the free way in (jumps to the free row in the price block): won or reached the finals? Free, whole team. */
  S1_B: "ชนะหรือเข้ารอบชิงมา? ฟรีทั้งทีม", // DRAFT 2026-12-21, Big edits
  /** Hero and finale, links to /shift: no project yet? Where to start instead. */
  S1_C: "ยังไม่มี project? เริ่มที่ SHIFT ก่อน", // DRAFT 2026-12-21, Big edits

  /** Map block, what-you-get item 1, title: the first thing a team gets. */
  G1_TITLE: "จุดเริ่มของทีมเอง", // DRAFT 2026-12-21, Big edits
  /** Map block, what-you-get item 1, one line under the title: what it is, in a student's words. */
  G1_BODY: "ตอบ 3 คำถาม รู้เลยว่าทีมเริ่มที่สถานีไหน", // DRAFT 2026-12-21, Big edits
  /** Map block, what-you-get item 2, title. */
  G2_TITLE: "ชีต ตัวอย่าง คลิป", // DRAFT 2026-12-21, Big edits
  /** Map block, what-you-get item 2, one line under the title. */
  G2_BODY: "มีชีตให้กรอก ตัวอย่างที่กรอกแล้ว และคลิปสั้น ดูแล้วทำได้เลย", // DRAFT 2026-12-21, Big edits
  /** Map block, what-you-get item 3, title. */
  G3_TITLE: "เจอพี่ๆ สัปดาห์ละ 3 ครั้ง", // DRAFT 2026-12-21, Big edits
  /** Map block, what-you-get item 3, one line under the title. */
  G3_BODY: "ฝึกทีละสกิล เอางานที่ทำจริงมาให้พี่ๆ ช่วยดูบน Discord", // DRAFT 2026-12-21, Big edits
  /** Map block, what-you-get item 4, title. */
  G4_TITLE: "Level up ด้วยหลักฐานจริง", // DRAFT 2026-12-21, Big edits
  /** Map block, what-you-get item 4, one line under the title. */
  G4_BODY: "คำพูดผู้ใช้ ผลทดสอบ ลิงก์งาน เก็บไว้หน้าทีม ใส่พอร์ตได้เลย", // DRAFT 2026-12-21, Big edits

  /** Week 1 block, heading: what a team has done by the end of its first week. */
  S2_TITLE: "สัปดาห์แรก ได้ลงสนามจริง", // DRAFT 2026-12-21, Big edits
  /** Week 1 block, step 1: the first thing the team does. */
  S2_1: "ตอบ 3 คำถามบนแผนที่ รู้เลยว่าทีมเริ่มสถานีไหน", // DRAFT 2026-12-21, Big edits
  /** Week 1 block, step 2: what comes next. */
  S2_2: "รับชีตกับตัวอย่าง แล้วเริ่มลงมือได้เลย", // DRAFT 2026-12-21, Big edits
  /** Week 1 block, step 3: what the team holds at the end of week 1. */
  S2_3: "ออกไปคุยกับคนที่เจอปัญหาจริง เอาคำพูดจริงมาให้พี่ๆ ช่วยดู", // DRAFT 2026-12-21, Big edits

  /** Under the calendar, one line: what happens in each session, or why this rhythm. */
  S4: "ทุกครั้งฝึก 1 สกิลจากงานจริง มาสัปดาห์ละครั้งก็พอ ขาดได้ ไม่ตกขบวน", // DRAFT 2026-12-21, Big edits

  /** Proof block, the one line above the Growa example: building is easy with AI, real use is the hard part. */
  AI_LINE: "สร้างให้เสร็จด้วย AI ไม่ยาก ส่วนที่ยากคือทำให้มีคนใช้จริง", // DRAFT 2026-12-21, Big edits

  /** Price block, paid row, the "Mentor" line: who mentors and how often, in Big's words. */
  S5: "พี่บิ๊ก Bunyasit Fang ผู้ร่วมก่อตั้ง PassionSeed เคยพา Portex ชนะ HK Tech 300 SEA 2024", // DRAFT 2026-12-21, Big edits
  /** Price block, free row, next to "ฟรี": who it is for (winners and finalists of any contest, the whole team). */
  FREE_WHO: "ทั้งทีม ชนะหรือเข้ารอบชิงรายการไหนก็ได้", // DRAFT 2026-12-21, Big edits
} as const;
