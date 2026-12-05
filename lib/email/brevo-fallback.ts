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
 *
 * MailerSend (mailersend.ts) is the last backup: when Brevo cannot take a
 * message that Resend refused for its limit, MailerSend sends it. With
 * EMAIL_PRIMARY=mailersend it goes first instead, then Resend, then Brevo.
 * Without MAILERSEND_API_KEY this step is skipped.
 */
import { displayName, mailerSendConfigured, sendWithMailerSend } from "./mailersend";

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

type SendResult = { ok: true } | { ok: false; reason: string };
type Backup = { name: string; send: (message: FallbackMessage) => Promise<SendResult> };

const BREVO: Backup = { name: "Brevo", send: sendWithBrevo };
const MAILERSEND: Backup = { name: "MailerSend", send: sendWithMailerSend };

/** Tries each backup in order until one takes the message. Logs without addresses. */
async function sentByBackups(backups: Backup[], message: FallbackMessage): Promise<boolean> {
  for (const backup of backups) {
    const result = await backup.send(message);
    if (result.ok) {
      console.warn(`[email] sent through ${backup.name} instead`);
      return true;
    }
    console.error(`[email] ${backup.name} backup failed:`, result.reason);
  }
  return false;
}

/** The backups worth trying: those with a key set. */
function configured(backups: Backup[]): Backup[] {
  return backups.filter((b) =>
    b === BREVO ? Boolean(process.env.BREVO_API_KEY) : b === MAILERSEND ? mailerSendConfigured() : true,
  );
}

/**
 * Call after a Resend send returns an error. Returns true when the error was a
 * limit error and a backup (Brevo, then MailerSend) then sent the message, so
 * the caller can treat it as sent. Logs without addresses (recipients are
 * mostly minors).
 */
export async function sentByBrevoAfterResendLimit(resendError: unknown, message: FallbackMessage): Promise<boolean> {
  if (!isResendLimitError(resendError)) return false;
  const backups = configured([BREVO, MAILERSEND]);
  if (backups.length === 0) {
    console.error("[email] Resend over its limit and no backup sender is set");
    return false;
  }
  return sentByBackups(backups, message);
}

/** True when EMAIL_PRIMARY=brevo and a Brevo key is set. */
export function brevoIsPrimary(): boolean {
  return process.env.EMAIL_PRIMARY === "brevo" && Boolean(process.env.BREVO_API_KEY);
}

/** True when EMAIL_PRIMARY=mailersend and a MailerSend key is set. */
export function mailerSendIsPrimary(): boolean {
  return process.env.EMAIL_PRIMARY === "mailersend" && mailerSendConfigured();
}

type SendError = { message: string; statusCode?: number | null; name?: string };

/**
 * Sends one message with the provider order from EMAIL_PRIMARY. `resendSend`
 * makes the Resend call. Returns `{ error: null }` once any provider took
 * the message, otherwise the last Resend error. Never throws for Brevo or
 * MailerSend; a Resend throw is passed through as before.
 *
 * - default:                 Resend, then on a limit error Brevo, then MailerSend
 * - EMAIL_PRIMARY=brevo:      Brevo, then Resend, then on a limit error MailerSend
 * - EMAIL_PRIMARY=mailersend: MailerSend, then Resend, then on a limit error Brevo
 */
export async function sendTransactional(
  message: FallbackMessage,
  resendSend: () => Promise<{ error: SendError | null }>,
): Promise<{ error: SendError | null }> {
  const first = mailerSendIsPrimary() ? MAILERSEND : brevoIsPrimary() ? BREVO : null;
  if (first) {
    const result = await first.send(message);
    if (result.ok) return { error: null };
    console.warn(`[email] ${first.name} failed; trying Resend:`, result.reason);
  }
  const { error } = await resendSend();
  if (!error) return { error: null };
  if (!isResendLimitError(error)) return { error };
  const rest = configured([BREVO, MAILERSEND]).filter((b) => b !== first);
  if (rest.length > 0 && (await sentByBackups(rest, message))) return { error: null };
  return { error };
}
