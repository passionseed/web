/**
 * The Thai for the grade question, the time left and the offer on /me and in onboarding (PS-378).
 * All of it is DRAFT, for Big to edit in place. Date names are in lib/content/tcas-dates.ts.
 */

import type { Grade } from "@/lib/tcas/year";

export const GRADE_LABEL: Record<Grade, string> = { m4: "ม.4", m5: "ม.5", m6: "ม.6", other: "อื่นๆ" };

export const GRADE_COPY = {
  question: "ตอนนี้อยู่ชั้นไหน",
  why: "จะได้บอกถูกว่าเหลือเวลาเท่าไหร่ก่อนถึง TCAS",
  change: "เปลี่ยนชั้น",
  saving: "กำลังบันทึก",
  saved: "บันทึกแล้ว",
  failed: "ยังบันทึกชั้นที่เลือกไม่ได้",
  retry: "ลองอีกครั้ง",
  skip: "ไปต่อก่อน",
} as const;

export const TIME_COPY = {
  m4: (year: number) => ({ title: "ยังมีเวลาประมาณ 2 ปี", text: `รอบของคุณคือ TCAS${year} ตอนนี้ลองได้หลายอย่าง ยังไม่ต้องรีบเลือกคณะ` }),
  m5: (year: number) => ({ title: "รอบพอร์ตของคุณเปิดปีการศึกษาหน้า", text: `ก่อนถึง TCAS${year} ยังมีเวลาทำโปรเจกต์ที่อยากเล่าในพอร์ต` }),
  /** ม.6 while some universities still take, or will take, portfolios. */
  closing: (year: number) => ({ title: "รอบพอร์ตกำลังทยอยปิด", text: `กำหนดการ TCAS${year} ที่ใกล้ถึง` }),
  /** ม.6 after that, while the national calendar goes on. */
  next: (year: number) => ({ title: "ยังมีรอบถัดไป", text: `กำหนดการ TCAS${year} ที่ใกล้ถึง` }),
  /** ม.6 in a year whose calendar we haven't read yet. */
  noDates: (year: number) => ({ title: "ปีนี้ถึงรอบของคุณแล้ว", text: `กำหนดการแต่ละรอบของ TCAS${year} ดูได้ที่ mytcas.com` }),
  /** Tops the page for someone we have no countdown for. */
  none: "เริ่มจากตรงนี้ได้เลย",
} as const;

export const WINDOWS_COPY = {
  title: "วันรับสมัครรอบ 1 Portfolio",
  opens: (range: string) => `ยังไม่เปิด · ${range}`,
  until: (day: string) => `ถึง ${day}`,
  caveat: "วันที่ข้างบนเป็นภาพรวมของมหาวิทยาลัย แต่ละคณะอาจปิดก่อน เช็กกับหลักสูตรที่จะยื่นอีกที",
  rest: "มหาวิทยาลัยอื่นๆ ดูที่ mytcas.com",
} as const;

export const OFFER_COPY = {
  /** In phrases: browsers don't know where "โปรเจกต์" ends and break a line inside it. */
  title: (name: string, days: number) => [`${name} `, "ทำโปรเจกต์จริง", `ให้เสร็จใน ${days} วัน`],
  when: (dates: string, time: string) => [`${dates} `, `ทุกคืน ${time} น. บน Discord`],
  pair: (price: string) => `มากับเพื่อน คนละ ${price}`,
  seats: (seats: number) => `รับ ${seats} คน`,
  forM6: (name: string, ends: string) => `${name} จบ ${ends} โปรเจกต์ที่ทำเสร็จใส่ในพอร์ตได้ ถ้าคณะที่จะยื่นยังเปิดรับอยู่`,
  apply: (name: string) => `สมัคร ${name}`,
  details: "ดูว่าแต่ละวันทำอะไร",
  careers: "ลองอาชีพที่สนใจ ฟรี",
  rest: "อย่างอื่นที่ใช้ได้เลย",
  radar: "ลองส่องอาชีพ ฟรี",
  plan: "ทำแผนของตัวเอง",
  gallery: "ผลงานจากแฮกกาธอน",
} as const;
