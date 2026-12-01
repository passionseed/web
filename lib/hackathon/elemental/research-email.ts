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
        <p>${who} สมัครและจ่ายค่าเข้าร่วม ${ELEMENTAL.series} ${ELEMENTAL.edition} Hackathon ของ PassionSeed แล้ว
        งานจัดออนไลน์ทาง Discord วันที่ ${thaiDayRange()}</p>
        <p>${who} อายุยังไม่ถึง 20 ปี กฎหมาย PDPA จึงขอให้ผู้ปกครองยินยอมด้วยค่ะ
        ในลิงก์มีรายละเอียดว่าเราเก็บข้อมูลอะไร และมีคำถามแยกว่ายินยอมให้ใช้คำตอบในงานวิจัยหรือไม่ (เลือกได้ ไม่มีผลกับการแข่ง)</p>
        <p><a href="${url}" style="color:#235b84">อ่านรายละเอียดและยืนยัน</a> (ลิงก์ใช้ได้ถึง ${escapeHtml(input.until)})</p>
        <p>${who} ส่งผลงานได้เมื่อผู้ปกครองยืนยันแล้ว ส่งผลงานภายใน ${HAND_IN_TH}</p>
        <p style="font-size:13px;color:#6b625b">ไม่ได้เป็นผู้ปกครองของ ${who}? ไม่ต้องทำอะไร หรือแจ้งเราทางไลน์ ${escapeHtml(SHIFT_PAYMENT.lineId)}</p>
      </div>
    `,
  };
}
