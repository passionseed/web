import { handInTh } from "@/components/hackathon/elemental/elemental-faq";
import { SHIFT_PAYMENT } from "@/lib/content/shift-cohort";

import { EMAIL_SIGN_IN_TH, SEAT_BUTTON_TH, seatEmail } from "./discord-nudge";
import { ELEMENTAL_DISCORD_BUTTON_TH, elementalJoinPath } from "./discordLink";
import { parentState, type ParentRow } from "./research";

/** The button on the home's parent step (ParentShareLink.tsx), quoted in the email; a test keeps them equal. */
export const SEND_PARENT_BUTTON_TH = "ให้ผู้ปกครองยืนยัน";

export type ParentAddressRow = {
  pay_token: string;
  status: string;
  contact_email: string | null;
  user_id: string | null;
  members: ParentRow[];
};

export type ParentAddressNudge = { to: string; payToken: string; hasAccount: boolean };

/**
 * Paid sign-ups with a member under 20 whose parent address was never given
 * (parentState "not_sent"): their team can't hand in until that parent
 * agrees, and nobody can email the parent (Big, 2026-12-06). One email per
 * sign-up, to its contact address: the student, never a parent.
 */
export function pickParentAddressNudges(rows: readonly ParentAddressRow[]): ParentAddressNudge[] {
  const seen = new Set<string>();
  const nudges: ParentAddressNudge[] = [];
  for (const r of rows) {
    if (r.status !== "paid" || !r.contact_email?.includes("@") || seen.has(r.pay_token)) continue;
    if (!r.members.some((m) => parentState(m) === "not_sent")) continue;
    seen.add(r.pay_token);
    nudges.push({ to: r.contact_email.trim(), payToken: r.pay_token, hasAccount: Boolean(r.user_id) });
  }
  return nudges;
}

// [TH-REVIEW] 6 Dec 2026, not yet checked by a Thai reviewer. Every quoted label is the
// real one: the sign-in and Discord buttons (discord-nudge.ts, discordLink.ts) and the
// parent step's button (ParentShareLink.tsx).
export function parentAddressNudgeContent({ payToken, base, hasAccount }: { payToken: string; base: string; hasAccount: boolean }) {
  const url = new URL(elementalJoinPath(payToken), base).toString();
  const signIn = hasAccount
    ? `เปิดหน้าที่นั่งของคุณ ถ้าหน้าขอให้เข้าสู่ระบบ กด "${EMAIL_SIGN_IN_TH}" แล้วใส่รหัส 6 หลักที่ส่งไปทางอีเมล`
    : `เปิดหน้าที่นั่งของคุณ แล้วกด "${ELEMENTAL_DISCORD_BUTTON_TH}"`;
  return seatEmail(
    "ผู้ปกครองยังไม่ได้ยืนยัน: จะได้เกียรติบัตรเมื่อผู้ปกครองยืนยัน",
    [
      `อายุยังไม่ถึง 20 ปี ผู้ปกครองต้องยืนยันก่อน ถึงจะได้เกียรติบัตร ทีมส่งผลงานได้ตามปกติ (ส่งผลงานภายใน ${handInTh()} น.) ตอนนี้ผู้ปกครองของคุณยังไม่ได้ยืนยัน`,
      signIn,
      `ในหน้าหลักของงาน กด "${SEND_PARENT_BUTTON_TH}" แล้วให้ผู้ปกครองกดยินยอมในเครื่องของคุณ หรือส่งลิงก์ให้ผู้ปกครองทาง LINE กดครั้งเดียวก็เสร็จ`,
      `ถ้าติดปัญหา ทักไลน์ ${SHIFT_PAYMENT.lineId} ได้เลย`,
    ],
    SEAT_BUTTON_TH,
    url,
  );
}
