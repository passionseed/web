/**
 * Every new line on the way in (PS-377), in one place so the founder can read
 * and edit them together. All Thai here is a draft until then.
 * Rules: short, no em dashes, no lecturing (PRODUCT.md).
 */
import type { InAppBrowser } from "./inAppBrowser";
import type { LoginReason } from "./loginReason";

export const LOGIN_COPY = {
  failed: "เข้าสู่ระบบไม่สำเร็จ ลองอีกครั้งได้เลย",

  email: {
    open: "เคยสมัครด้วยอีเมล? ใส่รหัสผ่าน",
    email: "อีเมล",
    password: "รหัสผ่าน",
    submit: "เข้าสู่ระบบ",
    pending: "กำลังเข้าสู่ระบบ…",
    forgot: "ลืมรหัสผ่าน?",
    /** The same line whether the email exists or not. */
    wrong: "อีเมลหรือรหัสผ่านไม่ถูก ลองใหม่ หรือกดลืมรหัสผ่าน",
    busy: "ลองหลายครั้งเกินไป รอสักครู่แล้วลองใหม่",
    offline: "เชื่อมต่อไม่ได้ เช็กอินเทอร์เน็ตแล้วลองใหม่",
  },

  inApp: {
    googleBlocked: (app: string) => `Google ไม่ให้เข้าสู่ระบบในแอป ${app} ต้องเปิดหน้านี้ในเบราว์เซอร์`,
    open: "เปิดในเบราว์เซอร์",
    how: {
      android: "แตะ ⋮ มุมจอ แล้วเลือกเปิดใน Chrome หรือเบราว์เซอร์ หรือคัดลอกลิงก์ไปเปิดเอง",
      ios: "แตะ ⋯ มุมบน แล้วเลือกเปิดในเบราว์เซอร์ หรือคัดลอกลิงก์ไปเปิดเอง",
    },
    copy: "คัดลอกลิงก์",
    copied: {
      android: "คัดลอกแล้ว เอาไปวางใน Chrome",
      ios: "คัดลอกแล้ว เอาไปวางใน Safari หรือ Chrome",
    },
    copyFailed: "คัดลอกไม่ได้ กดค้างที่ลิงก์นี้แล้วคัดลอกเอง",
    address: "ลิงก์ของหน้านี้",
  },

  switchAccount: {
    title: ["มีบัญชี", "เข้าสู่ระบบอยู่"],
    who: (hint: string) => `บัญชี ${hint}`,
    whoUnknown: "เครื่องนี้มีบัญชีที่เข้าสู่ระบบอยู่",
    stay: "ใช้บัญชีนี้ต่อ",
    other: "ใช้บัญชีอื่น",
    pending: "กำลังออกจากบัญชีนี้…",
    failed: "ออกจากบัญชีไม่สำเร็จ ลองอีกครั้ง",
    teamPage: "มีทีมแล้วแต่ไม่เห็น? ลองบัญชีอื่น",
  },
} as const;

/** Why a login did not finish. Only these lines are ever shown, never text from the address. */
export const LOGIN_REASON_COPY: Record<LoginReason, string> = {
  cancelled: "ยังไม่ได้เข้าสู่ระบบ เลือกวิธีเข้าได้เลย",
  expired: "ใช้เวลานานเกินไป กดเข้าสู่ระบบอีกครั้ง",
  busy: LOGIN_COPY.email.busy,
  failed: LOGIN_COPY.failed,
};

/** A Google or Discord account that already belongs to another account here. */
export const LINKED_ELSEWHERE = {
  title: "บัญชีนี้ผูกกับอีกบัญชีแล้ว",
  lead: "Google หรือ Discord นี้เคยใช้สมัครไว้แล้ว เข้าด้วยบัญชีนั้นได้เลย",
  button: "เข้าด้วยบัญชีนั้น",
  english:
    "This Google or Discord account already belongs to another account here. Sign in with it directly. To move it to the account you use now, ask us in Discord.",
} as const;

export const IN_APP_NAMES: Record<InAppBrowser, string> = {
  line: "LINE",
  instagram: "Instagram",
  facebook: "Facebook",
  messenger: "Messenger",
};

/** The forgot and reset pages. Thai, like /login, whatever language the phone is set to. */
export const PASSWORD_COPY = {
  forgotTitle: "ลืมรหัสผ่าน",
  forgotLead: "ใส่อีเมลที่ใช้สมัคร เราจะส่งลิงก์ตั้งรหัสผ่านใหม่ให้",
  email: "อีเมล",
  send: "ส่งลิงก์",
  sending: "กำลังส่ง…",
  sendFailed: "ส่งอีเมลไม่สำเร็จ ลองใหม่อีกครั้งนะ",
  back: "กลับไปหน้าเข้าสู่ระบบ",
  /** The same line whether the email exists or not. */
  sent: "ถ้าอีเมลนี้มีบัญชี เราจะส่งลิงก์ไปให้ในไม่กี่นาที เปิดลิงก์ในเบราว์เซอร์นี้นะ",

  resetTitle: "ตั้งรหัสผ่านใหม่",
  resetLead: "ตั้งเสร็จแล้วเข้าใช้ต่อได้เลย",
  newPassword: "รหัสผ่านใหม่",
  confirm: "ใส่รหัสผ่านใหม่อีกครั้ง",
  save: "บันทึกรหัสผ่านใหม่",
  saving: "กำลังบันทึก…",
  saveFailed: "ตั้งรหัสผ่านไม่สำเร็จ ลองใหม่อีกครั้งนะ",
  mismatch: "รหัสผ่านสองช่องไม่ตรงกัน",
  short: "รหัสผ่านต้องมีอย่างน้อย 6 ตัว",
  account: (hint: string) => `บัญชี ${hint}`,
  saved: "ตั้งรหัสผ่านใหม่แล้ว กำลังพาไปต่อ…",
  deadTitle: "ลิงก์นี้ใช้ไม่ได้แล้ว",
  dead: "ลิงก์อาจหมดอายุ ถูกใช้ไปแล้ว หรือเปิดคนละเบราว์เซอร์กับตอนที่ขอ",
  askAgain: "ขอลิงก์ใหม่",
  weak: "รหัสผ่านนี้เดาง่ายไป ลองยาวขึ้นหรือผสมตัวเลข",
  same: "รหัสผ่านนี้เหมือนของเดิม ตั้งอันใหม่นะ",
  busy: LOGIN_COPY.email.busy,
  offline: LOGIN_COPY.email.offline,
} as const;
