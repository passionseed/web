import { EL } from "@/components/hackathon/poster/elemental/brand";
import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";
import { escapeHtml } from "@/lib/trials/parent-email";

import { PARENT_AGREE_LABEL, parentSummaryRows } from "./parent-summary";
import { ADULT_AGE } from "./registration";
import { linkBase } from "./registration-email";

// Email colours. The button is ember, not flame: white text on it stays readable.
const INK = "#1f1a17";
const SOFT = "#6b625b";
const RULE = "#e5ddd3";
const BUTTON = EL.ember;
// Every paragraph sets its own margin: mail apps differ, and the demo page resets them.
const P = "margin:0 0 12px;";

export const ELEMENTAL_PARENT_PREFIX = "/hackathon/elemental/parent/";

export function elementalParentUrl(token: string): string {
  return `${linkBase()}${ELEMENTAL_PARENT_PREFIX}${token}`;
}

/** The email's one button. It opens the page; it never agrees by itself. */
export const PARENT_EMAIL_BUTTON = "เปิดหน้าขอความยินยอม";

/**
 * The email a parent gets (Big, 2026-12-01: less text, near one click): a
 * short summary of the event from facts.ts, then one big button to the page,
 * where one tap on "ยินยอมให้เข้าร่วม" agrees. The button never records
 * consent itself: mail scanners open links, and consent must be a deliberate
 * act, so opening the link only shows the page. The full notice and the
 * optional research question are on the page.
 */
export function buildElementalParentEmail(input: {
  nickname: string;
  url: string;
  /** Staff's broadcast to parents who haven't answered: says older links may be dead, with its own subject so it isn't buried in an old thread. */
  reminder?: boolean;
}): {
  subject: string;
  html: string;
} {
  const who = escapeHtml(input.nickname);
  const url = escapeHtml(input.url);
  const rows = parentSummaryRows(input.nickname)
    .map(
      (row) => `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid ${RULE}"><strong>${escapeHtml(row.label)}</strong><br>${escapeHtml(row.text)}</td>
          </tr>`,
    )
    .join("");
  return {
    subject: `${input.reminder ? "ลิงก์ใหม่ ใช้ได้ตลอด: " : ""}ขอความยินยอมจากผู้ปกครองของ ${input.nickname}: ${ELEMENTAL.edition} Hackathon`,
    html: `
      <div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:${INK};max-width:560px">
        <p style="${P}">สวัสดีค่ะ</p>${
          input.reminder
            ? `
        <p style="${P}">ลิงก์ในอีเมลฉบับก่อนอาจใช้ไม่ได้แล้ว ขอโทษด้วยค่ะ ใช้ลิงก์ในอีเมลนี้แทนได้เลยค่ะ</p>`
            : ""
        }
        <p style="${P}">${who} สมัคร ${ELEMENTAL.edition} Hackathon แล้วค่ะ เนื่องจากอายุยังไม่ถึง ${ADULT_AGE} ปี จึงต้องได้รับความยินยอมจากผู้ปกครองก่อน ทีมถึงจะส่งผลงานได้ค่ะ</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;width:100%;border-top:1px solid ${RULE};margin:16px 0">${rows}
        </table>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px">
          <tr>
            <td style="border-radius:999px;background-color:${BUTTON}" bgcolor="${BUTTON}">
              <a href="${url}" style="display:inline-block;padding:14px 32px;font-size:18px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px">${PARENT_EMAIL_BUTTON}</a>
            </td>
          </tr>
        </table>
        <p style="${P}font-size:14px;color:${SOFT}">ในหน้านั้นกด &ldquo;${PARENT_AGREE_LABEL}&rdquo; ครั้งเดียวก็เสร็จค่ะ การเปิดลิงก์อย่างเดียวยังไม่นับเป็นการยินยอม ลิงก์นี้ไม่หมดอายุ ส่งมาอีกกี่ครั้งก็เป็นลิงก์เดิมค่ะ</p>
        <p style="${P}font-size:13px;color:${SOFT}">ถ้าคุณไม่ได้เป็นผู้ปกครองของ ${who} ไม่ต้องทำอะไรค่ะ หรือแจ้งเราทางไลน์ ${escapeHtml(SHIFT_PAYMENT.lineId)} ได้ค่ะ</p>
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
