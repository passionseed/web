import { ANY_PROBLEM_NOTE } from "../challenges";

/**
 * Every line on the element-select page. DRAFT: [TH-REVIEW] before it ships
 * (the three-model review in AGENTS.md). Element names come from
 * elementLabel ("ธาตุดิน"); problem titles are the board's own (problem-owners.ts).
 */
export const SELECT_COPY = {
  team: (name: string | null) => (name ? `ทีม ${name}` : "ทีมของคุณ"),
  title: "เลือกธาตุของทีม",
  titleLocked: "ธาตุของทีม",
  now: (element: string) => `ตอนนี้ทีมอยู่${element}`,
  byStaff: "ทีมงานเลือกให้ไว้ก่อน ทีมเปลี่ยนเองได้",
  none: "ทีมยังไม่ได้เลือกธาตุ",
  start: "เริ่ม",
  startLocked: "ดูธาตุและโจทย์",
  until: (when: string) => `ใครในทีมก็เปลี่ยนได้ถึง ${when} ทีมจะใช้ธาตุที่เลือกล่าสุด`,
  teams: (n: number) => `${n} ทีม`,
  problems: "โจทย์ในธาตุนี้",
  anyProblem: ANY_PROBLEM_NOTE,
  starter: "โจทย์ตั้งต้น",
  owner: "เจ้าของโจทย์",
  newsClip: "คลิปจาก",
  cases: (n: number) => `${n} เคสจริง`,
  waiting: (owner?: string) => (owner ? `รอโจทย์จาก ${owner}` : "รอเจ้าของโจทย์"),
  hold: (element: string) => `กดค้างเพื่อเลือก${element}`,
  holdSwitch: (element: string) => `กดค้างเพื่อย้ายไป${element}`,
  holdHint: "กดค้างไว้จนแถบเต็ม",
  current: "ธาตุของทีมตอนนี้",
  islandNote: "ย้ายแล้ว ห้อง Discord ของทีมจะย้ายไปอยู่หมวดของธาตุใหม่ และทีมต้องลิงก์บอร์ดใหม่",
  saving: "กำลังบันทึก",
  failed: "บันทึกไม่สำเร็จ ลองอีกครั้ง",
  locked: (when: string) => `ปิดเปลี่ยนธาตุแล้วตั้งแต่ ${when}`,
  lockedHandedIn: "ทีมส่งผลงานแล้ว เลยเปลี่ยนธาตุไม่ได้",
  revealIs: "คือ",
  revealTell: "เพื่อนในทีมเห็นธาตุนี้ที่หน้าหลักของตัวเอง",
  revealProblems: "ดูโจทย์ของธาตุนี้",
  home: "หน้าหลัก",
  demoSaved: "เดโม ไม่ได้บันทึกจริง",
  swipe: "ปัดซ้ายขวาเพื่อดูธาตุอื่น",
} as const;
