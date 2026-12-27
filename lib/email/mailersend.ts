/**
 * MailerSend: the last backup sender, used when Resend and Brevo are both
 * over their limits (added 5 Dec 2026). See brevo-fallback.ts for the order.
 *
 * MailerSend has mail.passionseed.org verified (SPF, DKIM and return-path in
 * Cloudflare), so it sends from MAILERSEND_FROM_EMAIL, default
 * hi@mail.passionseed.org. Without MAILERSEND_API_KEY it is off.
 */
import type { FallbackMessage } from "./brevo-fallback";

const MAILERSEND_SEND_URL = "https://api.mailersend.com/v1/email";
const DEFAULT_MAILERSEND_FROM = "hi@mail.passionseed.org";

/** "PassionSeed <hi@x>" -> "PassionSeed"; a bare address -> null. */
export function displayName(from: string): string | null {
  const match = /^\s*"?([^"<]*?)"?\s*<[^>]+>\s*$/.exec(from);
  const name = match?.[1]?.trim();
  return name ? name : null;
}

export function mailerSendConfigured(): boolean {
  return Boolean(process.env.MAILERSEND_API_KEY);
}

/** Sends one message through MailerSend's email API. Never throws. */
export async function sendWithMailerSend(
  message: FallbackMessage,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const apiKey = process.env.MAILERSEND_API_KEY;
  if (!apiKey) return { ok: false, reason: "MAILERSEND_API_KEY not set" };
  const senderEmail = process.env.MAILERSEND_FROM_EMAIL || DEFAULT_MAILERSEND_FROM;
  const to = (Array.isArray(message.to) ? message.to : [message.to]).map((email) => ({ email }));
  try {
    const res = await fetch(MAILERSEND_SEND_URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${apiKey}`,
        "content-type": "application/json",
        "x-requested-with": "XMLHttpRequest",
      },
      body: JSON.stringify({
        from: { email: senderEmail, name: displayName(message.from) ?? "PassionSeed" },
        to,
        subject: message.subject,
        html: message.html,
        ...(message.text ? { text: message.text } : {}),
        ...(message.replyTo ? { reply_to: { email: message.replyTo } } : {}),
      }),
    });
    return res.ok ? { ok: true } : { ok: false, reason: `mailersend responded ${res.status}` };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "mailersend request failed" };
  }
}
