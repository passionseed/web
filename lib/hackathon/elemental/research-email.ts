import { ELEMENTAL, thaiDayRange } from "@/components/hackathon/poster/elemental/facts";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { escapeHtml } from "@/lib/trials/parent-email";

import { linkBase } from "./registration-email";
import { HAND_IN_TH } from "./research";

export const ELEMENTAL_PARENT_PREFIX = "/hackathon/elemental/parent/";

export function elementalParentUrl(token: string): string {
  return `${linkBase()}${ELEMENTAL_PARENT_PREFIX}${token}`;
}

/**
 * The email a parent gets: who it's about, what we ask, and the link. The
 * details (what we keep, research yes or no) are on the linked page.
 */
export function buildElementalParentEmail(input: { nickname: string; url: string; until: string }): {
  subject: string;
  html: string;
} {
  const who = escapeHtml(input.nickname);
  const url = escapeHtml(input.url);
  return {
    subject: `ขอความยินยอมจากผู้ปกครองของ ${input.nickname}: ${ELEMENTAL.edition} Hackathon`,
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#1f1a17">
        <p>สวัสดีค่ะ</p>
        <p>${who} สมัครและจ่ายค่าเข้าร่วม ${ELEMENTAL.series} ${ELEMENTAL.edition} Hackathon ของ PassionSeed แล้วค่ะ
        งานจัดออนไลน์ทาง Discord วันที่ ${thaiDayRange()}</p>
        <p>${who} อายุยังไม่ถึง 20 ปี เราจึงขอความยินยอมจากผู้ปกครองด้วยค่ะ
        ในลิงก์มีรายละเอียดว่าเราเก็บข้อมูลอะไร และมีคำถามแยกว่ายินยอมให้ใช้คำตอบและผลงานในงานวิจัยหรือไม่ (เลือกได้ ไม่มีผลกับการแข่ง)</p>
        <p><a href="${url}" style="color:#235b84">เปิดอ่านรายละเอียด</a> (ลิงก์ใช้ได้จนถึง ${escapeHtml(input.until)})</p>
        <p>ทีมจะส่งผลงานได้เมื่อทุกคนในทีมทำขั้นก่อนเริ่มครบ ซึ่งรวมความยินยอมของผู้ปกครองด้วย ส่งผลงานภายใน ${HAND_IN_TH} ค่ะ</p>
        <p style="font-size:13px;color:#6b625b">ถ้าคุณไม่ได้เป็นผู้ปกครองของ ${who} ไม่ต้องทำอะไรค่ะ หรือแจ้งเราทางไลน์ ${escapeHtml(SHIFT_PAYMENT.lineId)} ได้ค่ะ</p>
      </div>
    `,
  };
}

export type ParentNoticeKind = "answered" | "withdrew";

/**
 * The short notice to the sign-up's contact email when a parent answers or
 * withdraws on the link (security review of #451): if a student signed as
 * their own parent, whoever made the sign-up hears about it. It says only
 * that the parent answered, never what.
 */
export function buildElementalParentNotice(input: { nickname: string; kind: ParentNoticeKind }): {
  subject: string;
  html: string;
} {
  const who = escapeHtml(input.nickname);
  const did = input.kind === "answered" ? "ตอบแบบฟอร์มความยินยอม" : "ถอนความยินยอม";
  const doer = input.kind === "answered" ? "เป็นคนตอบ" : "เป็นคนถอน";
  return {
    // Says what happened in the parent's name, not that the parent did it: this notice exists in case they didn't.
    subject: `มีการ${did}ในนามผู้ปกครองของ ${input.nickname} แล้ว: ${ELEMENTAL.edition} Hackathon`,
    html: `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#1f1a17">
        <p>สวัสดีค่ะ</p>
        <p>มีการ${did}ในนามผู้ปกครองของ ${who} สำหรับ ${ELEMENTAL.series} ${ELEMENTAL.edition} Hackathon แล้วค่ะ</p>
        <p>ถ้าผู้ปกครองของ ${who} ไม่ได้${doer} ทักไลน์ทีมงาน ${escapeHtml(SHIFT_PAYMENT.lineId)} ได้เลยค่ะ</p>
      </div>
    `,
  };
}
