import type { ConsentFeature } from "./features";

/** DRAFT Thai: Big reads every line here before it goes live (PS-377). */
export const CONSENT_COPY = {
  title: "ขอเช็กอายุก่อนนะ",
  titleGuardian: "ให้ผู้ปกครองอนุญาตก่อนนะ",
  /** Why we ask at all. */
  why: "คนอายุไม่เกิน 18 ปี ต้องให้ผู้ปกครองอนุญาตก่อน เราเลยขอวันเกิด",
  /** What happens next, in the words of what the person was doing. */
  before: {
    ai: "ถามครั้งเดียว แล้วคุยกับ AI ต่อได้เลย",
    north_star: "ถามครั้งเดียว แล้วบันทึกต่อได้เลย",
    direction_finder: "ถามครั้งเดียว แล้วตอบต่อได้เลย",
    reflection: "ถามครั้งเดียว แล้วส่งคำตอบต่อได้เลย",
    project: "ถามครั้งเดียว แล้วบันทึกงานต่อได้เลย",
    community: "ถามครั้งเดียว แล้วโพสต์ต่อได้เลย",
    profile: "ถามครั้งเดียว แล้วแก้โปรไฟล์ต่อได้เลย",
    message: "ถามครั้งเดียว แล้วส่งต่อได้เลย",
    upload: "ถามครั้งเดียว แล้วอัปโหลดต่อได้เลย",
    payment: "ถามครั้งเดียว แล้วส่งสลิปต่อได้เลย",
  } satisfies Record<ConsentFeature, string>,
  submit: "ไปต่อ",
  saving: "กำลังบันทึก…",
  later: "ไว้ทีหลัง",
  /** Shown by the page when the person chose "later", or the check failed. */
  refused: {
    signed_out: "เข้าสู่ระบบก่อนนะ",
    consent_required: "ยังไม่ได้ส่ง สิ่งที่พิมพ์ไว้ยังอยู่",
    consent_unavailable: "ตอนนี้ยังส่งไม่ได้ ลองใหม่อีกครั้งนะ",
  },
  /** Someone 18 or under can't change a saved birth date themselves. */
  birthDateOnRecord: "วันเกิดนี้บันทึกไว้แล้ว ถ้าไม่ถูก บอกทีมงานได้เลย",
  saveErrors: {
    invalid_birth_date: "เช็กวันเกิดอีกครั้งนะ",
    invalid_guardian: "ใส่ข้อมูลผู้ปกครองให้ครบก่อนนะ",
    save_failed: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้งนะ",
  },
} as const;
