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
  hint: "กด + เพิ่ม ในช่องไหนก็ได้ หรือลากโน้ตไปวาง ลากลูกศรจากคำสัมภาษณ์ไปหาความเจ็บ และจากฟีเจอร์ไปหาความเจ็บ",
  // [TH-REVIEW] header: label, then the seven boxes.
  header: (label: string) => `${label}   กล่องหลักฐาน  E1.1 · E1.2 · E1.3 · E2.1 · E2.2 · E3.1 · E3.2`,
  zones: {
    // [TH-REVIEW] drafts by Gemini (Antigravity), 2 Dec; Cursor and Codex review next.
    target: { title: "ลูกค้าของเรา", question: "เขียนให้ชัดใน 1 บรรทัด: \"ลูกค้าของเราคือ...\"" },
    // [TH-REVIEW]
    interview: { title: "คุยกับคนจริง", question: "จดจากที่คุย: ครั้งล่าสุดเกิดตอนไหน ตอนนี้เขาแก้ยังไงอยู่?" },
    // [TH-REVIEW]
    pain: { title: "จุดที่เจ็บจริง · Pain", question: "จัดกลุ่มแล้วโยงลูกศรจากโน้ต อันไหนคนยอมเสียเวลาหรือเงินแก้?" },
    // [TH-REVIEW]
    problem: { title: "สรุปปัญหา", question: "สรุปปัญหาให้จบใน 1 ประโยคตามแบบฟอร์มในกรอบ" },
    // [TH-REVIEW]
    idea: { title: "ฟีเจอร์หลัก", question: "ไม่เกิน 3 ฟีเจอร์ โยงลูกศรไปจุดเจ็บทุกอัน ไม่งั้นเป็นวิตามิน" },
    // [TH-REVIEW]
    test: { title: "ให้คนจริงลองใช้", question: "ตอนเขาลองใช้จริง ทำขั้นตอนหลักได้เองโดยไม่ต้องช่วยไหม?" },
    // [TH-REVIEW]
    pivot: { title: "สิ่งที่เปลี่ยน · Pivot", question: "หลังได้ฟีดแบ็ก ทีมเปลี่ยนอะไรไปบ้าง? เขียนเทียบก่อนกับหลัง" },
    // [TH-REVIEW]
    pitch: { title: "ลองเสนอให้ลูกค้า · Pitch", question: "ไม่เอาแค่คำพูด เขาทำอะไรต่อ (ขอใช้อีก บอกเพื่อน หรือเฉย ๆ)?" },
    // [TH-REVIEW]
    mentor: { title: "คุยกับเมนเทอร์", question: "เมนเทอร์บอกอะไรไว้ แล้วทีมจะทำอะไรต่อ?" },
  },
  // [TH-REVIEW] the problem sentence's template, an editable text under the problem zone's title.
  problemTemplate: "[ลูกค้า] ต้อง [งานที่ต้องทำ] แต่ [ปัญหาที่เจ็บ] ตอนนี้เขาแก้ด้วย [วิธีที่ใช้อยู่] ซึ่งยัง [ไม่ดีตรงไหน]",
  // [TH-REVIEW] the grey label on a feature with no arrow to a pain (staff page, later the board).
  vitamin: "ยังไม่โยงจุดเจ็บ · Vitamin",
  // [TH-REVIEW] staff page: a board with no edits for 24 hours, and two nudges staff may paste to the team.
  staff: {
    quiet: "บอร์ดนิ่งเกิน 24 ชม.",
    nudges: [
      "บอร์ดนิ่งมาครบวันแล้ว ทีมติดตรงไหนอยู่ไหม? ทักมาคุยกันได้เลย",
      "ถ้าทีมไปคุยหรือลองทำอะไรมาแล้ว โยนโน้ตคร่าว ๆ ลงบอร์ดได้เลย ไม่ต้องรอให้สวย",
    ],
  },
};
