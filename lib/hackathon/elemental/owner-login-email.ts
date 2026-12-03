import { createHash } from "node:crypto";

import { Resend } from "resend";
import { sentByBrevoAfterResendLimit } from "@/lib/email/brevo-fallback";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";

import { linkBase } from "./registration-email";
import { EMAIL_CHANGE_TTL_MS, LOGIN_TTL_MS, REGISTER_TTL_MS } from "./owner-session";

/** Login, registration and email-change emails one address can get in an hour, together. */
const EMAILS_PER_HOUR = 5;

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export const ownerLoginUrl = (token: string) => `${linkBase()}/hackathon/elemental/owner/login?t=${encodeURIComponent(token)}`;

export function ownerLoginEmailContent(token: string) {
  const url = ownerLoginUrl(token);
  const minutes = Math.round(LOGIN_TTL_MS / 60000);
  const subject = `ลิงก์เข้าหน้าเจ้าของโจทย์ ${ELEMENTAL.edition} Hackathon`;
  const lead = `กดลิงก์นี้เพื่อเข้าหน้าเจ้าของโจทย์ ลิงก์ใช้ได้ ${minutes} นาที`;
  const outro = "ถ้าไม่ได้ขอ ไม่ต้องทำอะไร";
  return {
    subject,
    text: [lead, url, outro].join("\n\n"),
    html: `<p>${lead}</p><p><a href="${escape(url)}">${escape(url)}</a></p><p>${outro}</p>`,
  };
}

export const ownerRegisterUrl = (token: string) =>
  `${linkBase()}/hackathon/elemental/owner/register?t=${encodeURIComponent(token)}`;

/** The email that finishes a registration on the owner page. Opening the link checks the address is theirs. */
export function ownerRegisterEmailContent(token: string) {
  const url = ownerRegisterUrl(token);
  const hours = Math.round(REGISTER_TTL_MS / 3_600_000);
  const subject = `ยืนยันอีเมลเพื่อลงทะเบียน ${ELEMENTAL.edition} Hackathon`;
  const lead = `กดลิงก์นี้เพื่อยืนยันอีเมลและเข้าหน้าเจ้าของโจทย์ของคุณ ลิงก์ใช้ได้ ${hours} ชั่วโมง`;
  const outro = "ถ้าไม่ได้ลงทะเบียน ไม่ต้องทำอะไร เราจะไม่บันทึกข้อมูลนี้";
  return {
    subject,
    text: [lead, url, outro].join("\n\n"),
    html: `<p>${lead}</p><p><a href="${escape(url)}">${escape(url)}</a></p><p>${outro}</p>`,
  };
}

export const ownerEmailChangeUrl = (token: string) =>
  `${linkBase()}/hackathon/elemental/owner/verify-email?t=${encodeURIComponent(token)}`;

/** The email that confirms a new login email from the confirmation form. Opening the link checks the address is theirs. */
export function ownerEmailChangeEmailContent(token: string) {
  const url = ownerEmailChangeUrl(token);
  const hours = Math.round(EMAIL_CHANGE_TTL_MS / 3_600_000);
  const subject = `ยืนยันอีเมลสำหรับหน้าเจ้าของโจทย์ ${ELEMENTAL.edition} Hackathon`;
  const lead = `กดลิงก์นี้เพื่อยืนยันว่าอีเมลนี้เป็นของคุณ แล้วใช้อีเมลนี้เข้าหน้าเจ้าของโจทย์ได้ ลิงก์ใช้ได้ครั้งเดียว ภายใน ${hours} ชั่วโมง`;
  const outro = "ถ้าไม่ได้ขอ ไม่ต้องทำอะไร เราจะไม่ใช้อีเมลนี้";
  return {
    subject,
    text: [lead, url, outro].join("\n\n"),
    html: `<p>${lead}</p><p><a href="${escape(url)}">${escape(url)}</a></p><p>${outro}</p>`,
  };
}

/** Best effort: a failed or rate-limited email only logs. */
export async function sendOwnerLoginEmail(to: string, token: string): Promise<void> {
  await sendOwnerEmail(to, ownerLoginEmailContent(token));
}

/** Best effort, like the login email, and under the same hourly limit per address. */
export async function sendOwnerRegisterEmail(to: string, token: string): Promise<void> {
  await sendOwnerEmail(to, ownerRegisterEmailContent(token));
}

/** Best effort, under the same hourly limit per address. */
export async function sendOwnerEmailChangeEmail(to: string, token: string): Promise<void> {
  await sendOwnerEmail(to, ownerEmailChangeEmailContent(token));
}

/**
 * Sends one email to an owner through Resend, under the hourly limit per
 * address. Never throws: a missing key, the limit or a failure only logs, and
 * the result says whether it went (the digest records only sent ones).
 */
export async function sendOwnerEmail(to: string, content: { subject: string; text: string; html: string }): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  const from = process.env.RESEND_FROM_EMAIL || "hi@noreply.passionseed.org";
  try {
    const key = createHash("sha256").update(`elemental-owner-login-email:${to}`).digest("hex");
    const { allowed } = await checkRateLimit(key, EMAILS_PER_HOUR);
    if (!allowed) {
      console.warn("[elemental owner login] email skipped: hourly limit for this address");
      return false;
    }
    const message = {
      from: `PassionSeed <${from}>`,
      to: [to],
      replyTo: "hi@passionseed.org",
      ...content,
    };
    const { error } = await new Resend(apiKey).emails.send(message);
    if (error && !(await sentByBrevoAfterResendLimit(error, message))) {
      console.error("[elemental owner login] email failed", error.message);
      return false;
    }
    return true;
  } catch (error) {
    console.error("[elemental owner login] email failed", error instanceof Error ? error.message : error);
    return false;
  }
}
