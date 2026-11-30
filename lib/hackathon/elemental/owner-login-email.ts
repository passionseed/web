import { createHash } from "node:crypto";

import { Resend } from "resend";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";

import { linkBase } from "./registration-email";
import { LOGIN_TTL_MS } from "./owner-session";

/** Login emails one address can get in an hour. */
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

/** Best effort: a failed or rate-limited email only logs. */
export async function sendOwnerLoginEmail(to: string, token: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return;
  const from = process.env.RESEND_FROM_EMAIL || "hi@noreply.passionseed.org";
  try {
    const key = createHash("sha256").update(`elemental-owner-login-email:${to}`).digest("hex");
    const { allowed } = await checkRateLimit(key, EMAILS_PER_HOUR);
    if (!allowed) {
      console.warn("[elemental owner login] email skipped: hourly limit for this address");
      return;
    }
    const { error } = await new Resend(apiKey).emails.send({
      from: `PassionSeed <${from}>`,
      to: [to],
      replyTo: "hi@passionseed.org",
      ...ownerLoginEmailContent(token),
    });
    if (error) console.error("[elemental owner login] email failed", error.message);
  } catch (error) {
    console.error("[elemental owner login] email failed", error instanceof Error ? error.message : error);
  }
}
