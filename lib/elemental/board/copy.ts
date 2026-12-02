import type { EvidenceZone } from "./contract";

/**
 * Thai copy drawn into each team's board frame. DRAFT: every line needs the
 * three-model Thai review in AGENTS.md before the event. Zone titles and
 * questions are drawn once, when the board is made; changing them here only
 * reaches boards made afterwards.
 */
export const BOARD_COPY: {
  hint: string;
  header: (label: string) => string;
  zones: Record<EvidenceZone, { title: string; question: string }>;
  problemTemplate: string;
  vitamin: string;
  staff: { quiet: string; nudges: string[] };
} = {
  // [TH-REVIEW] the frame's one-line hint, under the header.
  hint: "กด + เพิ่ม ในช่องไหนก็ได้ หรือลากโน้ตไปวาง ลากลูกศรจากโน้ตสัมภาษณ์และจากฟีเจอร์ไปหาจุดปัญหาที่เกี่ยวข้อง",
  // [TH-REVIEW] header: label, then the seven boxes.
  header: (label: string) => `${label}   กล่องหลักฐาน  E1.1 · E1.2 · E1.3 · E2.1 · E2.2 · E3.1 · E3.2`,
  zones: {
    // [TH-REVIEW] Gemini drafts, 2 Dec, with the Cursor (proofread) and Codex (logic) fixes applied; Big signs off.
    target: { title: "ลูกค้าเป้าหมาย", question: "เขียนให้ชัดใน 1 บรรทัด: \"ลูกค้าเป้าหมายของเราคือ...\"" },
    // [TH-REVIEW]
    interview: { title: "คุยกับกลุ่มเป้าหมาย", question: "ครั้งล่าสุดที่เจอปัญหานี้ เกิดอะไรขึ้น แล้วตอนนั้นเขาทำอะไร?" },
    // [TH-REVIEW]
    pain: { title: "จุดปัญหา · Pain", question: "จัดกลุ่มโน้ตตามจุดปัญหาแล้วลากลูกศรไปหา จุดไหนคนเสียเวลาหรือเงินแก้อยู่แล้ว?" },
    // [TH-REVIEW]
    problem: { title: "สรุปปัญหา", question: "สรุปปัญหาให้จบใน 1 ประโยคตามแบบฟอร์มในกรอบ" },
    // [TH-REVIEW]
    idea: { title: "ฟีเจอร์หลัก", question: "ใส่ไม่เกิน 3 ฟีเจอร์ ลากลูกศรจากแต่ละฟีเจอร์ไปหาจุดปัญหา ไม่มีลูกศรคือวิตามิน" },
    // [TH-REVIEW]
    test: { title: "ให้กลุ่มเป้าหมายลองใช้", question: "ให้เขาลองงานหลัก ทำจนเสร็จเองโดยไม่มีคนช่วยไหม?" },
    // [TH-REVIEW]
    pivot: { title: "สิ่งที่เปลี่ยน · Pivot", question: "ฟีดแบ็กข้อไหนทำให้ทีมเปลี่ยนอะไร? เขียนเทียบก่อนกับหลัง" },
    // [TH-REVIEW]
    pitch: { title: "ลองเสนอให้ลูกค้า · Pitch", question: "เอาแค่คำพูดไม่ได้ เขาทำอะไรต่อ (ขอใช้อีก บอกเพื่อน หรือเฉย ๆ)?" },
    // [TH-REVIEW]
    mentor: { title: "คุยกับเมนเทอร์", question: "เมนเทอร์บอกอะไรบ้าง แล้วทีมจะทำอะไรต่อ?" },
  },
  // [TH-REVIEW] the problem sentence's template, an editable text under the problem zone's title.
  problemTemplate: "[ลูกค้า] ต้อง [งานที่ต้องทำ] แต่ [ปัญหาที่เจ็บ] ตอนนี้เขาแก้ด้วย [วิธีที่ใช้อยู่] ซึ่งยัง [ไม่ดีตรงไหน]",
  // [TH-REVIEW] the grey label on a feature with no arrow to a pain (staff page, later the board).
  vitamin: "ยังไม่โยงจุดปัญหา · Vitamin",
  // [TH-REVIEW] staff page: a board with no edits for 24 hours, and two nudges staff may paste to the team.
  staff: {
    quiet: "ไม่มีการแก้ไขบอร์ดมาอย่างน้อย 24 ชม.",
    nudges: [
      "บอร์ดนิ่งมาครบวันแล้ว ทีมติดอยู่ตรงไหนไหม? ทักมาคุยกันได้เลย",
      "ถ้าทีมไปคุยหรือลองทำอะไรมาแล้ว โยนโน้ตคร่าว ๆ ลงบอร์ดได้เลย ไม่ต้องรอให้สวย",
    ],
  },
};
