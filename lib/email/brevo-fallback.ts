/**
 * Backup sender for when Resend is over our plan's limit.
 *
 * Resend's free plan stops at 100 emails a day. On 2-3 Dec 2026 that cap
 * dropped sign-up, login-code and parent-consent emails during Elemental
 * sign-ups. When Resend answers with a limit error (HTTP 429, or a quota or
 * rate-limit error name), the same message goes out through Brevo instead.
 * Any other Resend error (bad address, bad payload) is not retried.
 *
 * Brevo sends from BREVO_FROM_EMAIL (default events@passionseed.org) because
 * Brevo has passionseed.org verified, not the noreply subdomain Resend uses.
 * Without BREVO_API_KEY the fallback is off and callers behave as before.
 *
 * EMAIL_PRIMARY=brevo flips the order: Brevo first, Resend only if Brevo
 * fails. Use it while Resend's daily cap is used up (decided 4 Dec 2026).
 */

export type FallbackMessage = {
  from: string;
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
};

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";
const DEFAULT_BREVO_FROM = "events@passionseed.org";

/** True when a Resend error means "over our limit", not "this message is bad". */
export function isResendLimitError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { statusCode, name } = error as { statusCode?: number | null; name?: unknown };
  if (statusCode === 429) return true;
  return typeof name === "string" && /quota|rate_limit/i.test(name);
}

/** "PassionSeed <hi@x>" -> "PassionSeed"; a bare address -> null. */
function displayName(from: string): string | null {
  const match = /^\s*"?([^"<]*?)"?\s*<[^>]+>\s*$/.exec(from);
  const name = match?.[1]?.trim();
  return name ? name : null;
}

/** Sends one message through Brevo's transactional API. Never throws. */
export async function sendWithBrevo(message: FallbackMessage): Promise<{ ok: true } | { ok: false; reason: string }> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) return { ok: false, reason: "BREVO_API_KEY not set" };
  const senderEmail = process.env.BREVO_FROM_EMAIL || DEFAULT_BREVO_FROM;
  const to = (Array.isArray(message.to) ? message.to : [message.to]).map((email) => ({ email }));
  try {
    const res = await fetch(BREVO_SEND_URL, {
      method: "POST",
      headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { name: displayName(message.from) ?? "PassionSeed", email: senderEmail },
        to,
        subject: message.subject,
        htmlContent: message.html,
        ...(message.text ? { textContent: message.text } : {}),
        ...(message.replyTo ? { replyTo: { email: message.replyTo } } : {}),
      }),
    });
    return res.ok ? { ok: true } : { ok: false, reason: `brevo responded ${res.status}` };
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : "brevo request failed" };
  }
}

/**
 * Call after a Resend send returns an error. Returns true when the error was a
 * limit error and Brevo then sent the message, so the caller can treat it as
 * sent. Logs without addresses (recipients are mostly minors).
 */
export async function sentByBrevoAfterResendLimit(resendError: unknown, message: FallbackMessage): Promise<boolean> {
  if (!isResendLimitError(resendError)) return false;
  const result = await sendWithBrevo(message);
  if (result.ok) {
    console.warn("[email] Resend over its limit; sent through Brevo instead");
    return true;
  }
  console.error("[email] Resend over its limit and the Brevo fallback failed:", result.reason);
  return false;
}

/** True when EMAIL_PRIMARY=brevo and a Brevo key is set. */
export function brevoIsPrimary(): boolean {
  return process.env.EMAIL_PRIMARY === "brevo" && Boolean(process.env.BREVO_API_KEY);
}

type SendError = { message: string; statusCode?: number | null; name?: string };

/**
 * Sends one message with the provider order from EMAIL_PRIMARY. `resendSend`
 * makes the Resend call. Returns `{ error: null }` once either provider took
 * the message, otherwise the last error. Never throws for Brevo; a Resend
 * throw is passed through as before.
 */
export async function sendTransactional(
  message: FallbackMessage,
  resendSend: () => Promise<{ error: SendError | null }>,
): Promise<{ error: SendError | null }> {
  if (brevoIsPrimary()) {
    const brevo = await sendWithBrevo(message);
    if (brevo.ok) return { error: null };
    console.warn("[email] Brevo failed; trying Resend:", brevo.reason);
    const { error } = await resendSend();
    return { error: error ?? null };
  }
  const { error } = await resendSend();
  if (!error) return { error: null };
  if (await sentByBrevoAfterResendLimit(error, message)) return { error: null };
  return { error };
}
