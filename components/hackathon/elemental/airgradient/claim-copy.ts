import { PRIZE_CREDIT_USD } from "@/lib/hackathon/elemental/airgradient-prizes";

/**
 * Copy for /hackathon/elemental/airgradient/claim (Big, 2026-12-14).
 * Thai first, plain words, no em dashes (PRODUCT.md).
 * [TH-REVIEW] DRAFT copy: have it checked before the link goes out.
 */

export const CLAIM_PAGE = {
  title: "รับรางวัลจาก AirGradient",
  lead: "เครื่องวัดคุณภาพอากาศสำหรับ 5 ทีมที่ได้รางวัล",
  intro: `AirGradient มอบเครื่องวัดคุณภาพอากาศให้ 5 ทีมที่ได้รางวัล ทีมละ 1 เครื่อง ทีมเลือกได้ว่าจะรับเครื่อง หรือไม่รับเครื่องแล้วรับเครดิต Claude API ${PRIZE_CREDIT_USD} ดอลลาร์สหรัฐแทน`,
  rules: (deadline: string) => `ทีมละ 1 คำตอบ ใครในทีมก็ส่งหรือแก้ได้ จนถึง ${deadline} น. (เวลาไทย)`,
  yourTeam: "ทีมของคุณ",
  yourMonitor: "เครื่องของทีม",
  loadFailed: "โหลดไม่สำเร็จ รีเฟรชเพื่อลองอีกครั้ง",
} as const;

export const CLAIM_GATE = {
  signedOut: {
    title: "เข้าสู่ระบบก่อน",
    body: "ใช้บัญชีหรือ Discord เดียวกับที่สมัคร Elemental แล้วหน้านี้จะแสดงทีมของคุณ",
    button: "เข้าสู่ระบบ",
  },
  notFound: {
    title: "ไม่พบการสมัครของบัญชีนี้",
    body: "ลองออกจากระบบ แล้วเข้าใหม่ด้วยบัญชีหรือ Discord ที่ใช้สมัคร Elemental",
  },
  notWinner: {
    title: "หน้านี้สำหรับ 5 ทีมที่ได้รางวัลจาก AirGradient",
    body: "ทีมของคุณไม่ได้อยู่ในรายชื่อนี้ ถ้าคิดว่าผิด ทักทีมงานใน Discord ได้เลย",
    link: "ดูเครื่อง AirGradient และเอกสาร",
    href: "/hackathon/elemental/airgradient",
  },
} as const;

export const CLAIM_STATUS = {
  none: "ทีมของคุณยังไม่ได้ตอบ",
  monitor: "ทีมเลือกรับเครื่อง",
  credit: `ทีมเลือกรับเครดิต Claude API ${PRIZE_CREDIT_USD} ดอลลาร์แทน`,
  savedAt: (when: string) => `บันทึกล่าสุด ${when} น.`,
  monitorNext: "ทีมงานจะส่งเครื่องไปตามที่อยู่ที่กรอกไว้",
  creditNext: "ทีมงานจะส่งรายละเอียดเครดิตไปที่อีเมลที่กรอกไว้",
  hidden: "ที่อยู่ เบอร์โทร และอีเมลที่กรอกไว้ไม่แสดงที่หน้านี้ ถ้าจะแก้ ให้กรอกใหม่ทั้งหมดแล้วส่งอีกครั้ง",
  shipped: "ส่งเครื่องให้ทีมแล้ว",
  shippedBody: "ถ้ามีปัญหาเรื่องเครื่องหรือการส่ง ทักทีมงานใน Discord",
  closed: "ปิดรับคำตอบแล้ว",
  closedNone: "ทีมของคุณไม่ได้ตอบทันเวลา ทักทีมงานใน Discord ได้เลย",
  change: "แก้คำตอบ",
  answer: "ส่งคำตอบ",
} as const;

export const CLAIM_FORM = {
  choice: "ทีมจะรับอะไร",
  monitor: "รับเครื่อง",
  monitorHint: "ทีมงานส่งเครื่องไปให้ตามที่อยู่ที่กรอก",
  credit: `รับเครดิต Claude API ${PRIZE_CREDIT_USD} ดอลลาร์แทน`,
  creditHint: "ไม่รับเครื่อง ทีมงานส่งรายละเอียดเครดิตทางอีเมล",
  delivery: "ส่งเครื่องไปที่ไหน",
  deliveryNote: "เห็นเฉพาะทีมงานที่ส่งเครื่อง ใช้ส่งเครื่องครั้งนี้เท่านั้น",
  recipientName: "ชื่อผู้รับ",
  phone: "เบอร์โทรผู้รับ",
  address: "ที่อยู่",
  addressHint: "บ้านเลขที่ ถนน แขวงหรือตำบล เขตหรืออำเภอ จังหวัด",
  postalCode: "รหัสไปรษณีย์",
  note: "ฝากถึงคนส่ง (ไม่บังคับ)",
  noteHint: "เช่น จุดสังเกต หรือเวลาที่สะดวกรับ",
  email: "อีเมลที่จะรับเครดิต",
  emailNote: "ใช้อีเมลนี้อีเมลเดียว เห็นเฉพาะทีมงาน",
  submit: "ส่งคำตอบ",
  sending: "กำลังส่ง",
  saved: "บันทึกคำตอบของทีมแล้ว ขอบคุณ",
  again: "แก้คำตอบอีกครั้ง",
} as const;
