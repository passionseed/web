import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

/**
 * Demo Day RSVP copy (Angpao, 2026-12-09). DRAFT wording by Claude except the
 * info lines in lib/hackathon/elemental/demo-day-rsvp.ts, which are Angpao's.
 * Thai first, ค่ะ/นะคะ, no em dashes.
 */

/** The consent the parent signs (design doc, "Consent text"; Claude's draft, Angpao to approve). */
export function consentTextTh(studentName: string): string {
  return `ข้าพเจ้าในฐานะผู้ปกครองของ ${studentName} อนุญาตให้นักเรียนเข้าร่วมงาน Demo Day ของ Elemental Hackathon วันเสาร์ที่ 12 ธันวาคม 2569 เวลา 11:00 ถึง 17:00 น. ณ ตึก CSII จุฬาลงกรณ์มหาวิทยาลัย และรับทราบว่าการเดินทางไปและกลับเป็นความรับผิดชอบของผู้ปกครองและนักเรียน`;
}

export const COPY = {
  title: "Demo Day",
  eyebrow: "Elemental Hackathon · ทีมที่ได้รับเชิญ",
  mapButton: "เปิดแผนที่",
  attendQuestion: "สนใจมาเข้าร่วม Demo Day ไหม",
  attendYes: "มา",
  attendNo: "ไม่มา",
  notComingSaved: "บันทึกแล้วค่ะ ว่าไม่มา ถ้าเปลี่ยนใจ กดเปลี่ยนคำตอบได้ก่อนหมดเวลานะคะ",
  parentHeading: "ผู้ปกครองยินยอม",
  parentWhy: "นักเรียนทุกคนที่มางานต้องมีลายเซ็นผู้ปกครอง เซ็นด้วยมือบนหน้าจอเท่านั้นนะคะ",
  signHere: "ให้ผู้ปกครองเซ็นบนเครื่องนี้",
  sendLink: "ส่งลิงก์ให้ผู้ปกครอง",
  linkHelp: "ส่งลิงก์นี้ให้ผู้ปกครองทาง LINE หรือแชตที่ใช้ ผู้ปกครองเปิดแล้วอ่านและเซ็นบนมือถือของตัวเองได้เลยค่ะ ลิงก์นี้ใช้ได้เฉพาะของน้องคนเดียว อย่าส่งในกลุ่มนะคะ",
  share: "แชร์",
  copy: "คัดลอกลิงก์",
  copied: "คัดลอกแล้ว",
  waitingParent: "รอผู้ปกครองเซ็น",
  signedBy: (name: string, when: string) => `ผู้ปกครองเซ็นแล้ว · ${name} · ${when}`,
  signAgain: "เซ็นใหม่",
  guestsHeading: "ชวนใครมาด้วยไหม",
  guestsHelp: "ไม่บังคับค่ะ เช่น ผู้ปกครองหรือคุณครู ใส่ชื่อ เบอร์โทรหรืออีเมล และความสัมพันธ์ ทีมงานจะเตรียมป้ายชื่อให้ (ชวนได้ 1 คน)",
  guestName: "ชื่อ",
  guestContact: "เบอร์โทรหรืออีเมล",
  guestRelationship: "ความสัมพันธ์",
  guestOther: "ระบุ",
  addGuest: "เพิ่มคน",
  removeGuest: "ลบ",
  letterHeading: "ต้องการหนังสือเชิญสำหรับโรงเรียนไหม",
  letterHelp: "ทีมงานจะทำหนังสือเชิญจาก PassionSeed ให้ใช้ยื่นโรงเรียนค่ะ",
  letterYes: "ต้องการ",
  letterNo: "ไม่ต้องการ",
  letterSchool: "ชื่อโรงเรียน",
  letterFullName: "ชื่อ-นามสกุลภาษาไทย (ตามที่จะใส่ในหนังสือ)",
  save: "ส่งคำตอบ",
  saved: "บันทึกคำตอบแล้วค่ะ แก้ไขได้จนถึงวันพฤหัสบดีที่ 10 ธ.ค. 21:00 น.",
  late: "เลยเวลาตอบแล้ว แต่ยังบันทึกได้ค่ะ ทักทีมงานใน Discord ด้วยนะคะ",
  guestsAlreadyListed: (n: number) => `${n} คนมีชื่อในรายชื่อแขกอยู่แล้วค่ะ`,
  // The parent's panel.
  parentTitle: "ความยินยอมของผู้ปกครอง",
  parentName: "ชื่อ-นามสกุลผู้ปกครอง",
  parentRelationship: "ความสัมพันธ์กับนักเรียน (เช่น แม่ พ่อ ผู้ปกครอง)",
  photo: "ยินยอมให้ถ่ายภาพและวิดีโอนักเรียนในงานเพื่อใช้ในสื่อของ PassionSeed",
  padLabel: "ช่องเซ็นชื่อ ใช้นิ้วหรือเมาส์เซ็น",
  padHint: "เซ็นชื่อด้วยนิ้วหรือเมาส์ในกรอบนี้",
  clear: "ล้าง",
  confirm: "ยืนยันลายเซ็น (ลายเซ็นนี้คือการให้ความยินยอม)",
  signedOk: "บันทึกลายเซ็นแล้วค่ะ ขอบคุณค่ะ",
  notDrawn: "ลายเซ็นสั้นไปหรือเซ็นเร็วเกินไปค่ะ ลองเซ็นชื่อให้ชัดอีกครั้งนะคะ",
  notAttending: "นักเรียนเปลี่ยนคำตอบเป็นไม่มาแล้ว จึงยังเซ็นไม่ได้ค่ะ",
  notInvited: "ทีมนี้ไม่ได้อยู่ในรายชื่อที่ได้รับเชิญแล้วค่ะ",
  // Gates.
  signIn: "เข้าสู่ระบบก่อนนะคะ",
  notInvitedTitle: "ยังไม่มีคำเชิญ",
  notInvitedBody: `หน้านี้สำหรับทีมที่ได้รับเชิญไป Demo Day ค่ะ ถ้าคิดว่าทีมได้รับเชิญแล้ว ทักไลน์ ${SHIFT_PAYMENT.lineId} หรือทีมงานใน Discord ได้เลยค่ะ`,
  systemError: `ระบบขัดข้อง ลองใหม่อีกครั้ง หรือทักไลน์ ${SHIFT_PAYMENT.lineId} ได้เลยค่ะ`,
  invalid: "ยังกรอกไม่ครบค่ะ ตรวจช่องที่ขึ้นสีแดงอีกครั้งนะคะ",
} as const;
