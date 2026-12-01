import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * The 6-digit email code a paid Elemental student can use instead of Discord
 * to make their PassionSeed account (Big, 2026-11-30: Discord one-tap first,
 * an email code as the backup).
 *
 * Stateless, so no table: the code is an HMAC of the pay token, the sign-up's
 * email and a 10-minute window, signed with a server key. A code works in the
 * window it was made and the next one (10 to 20 minutes). A code from an older
 * window, up to two hours back, is "expired" so the page can say so; anything
 * else is "wrong". Guessing is held off by the verify route's rate limits, not
 * by the code length.
 *
 * The key is ELEMENTAL_ACCOUNT_CODE_SECRET when set, else the Supabase service
 * role key the server already has, so the feature needs no new env var.
 */

export const CODE_WINDOW_MS = 10 * 60 * 1000;
/** Windows older than the last two that still answer "expired" rather than "wrong". */
const EXPIRED_LOOKBACK = 12;

/** Codes one sign-up, one address and one network can ask for in an hour. */
export const SEND_LIMITS = { token: 3, email: 5, ip: 10 } as const;

/**
 * Tries one sign-up and one network get in an hour, right or wrong. With a
 * code good for at most 20 minutes, a guesser has about 8 in a million.
 */
export const VERIFY_LIMITS = { token: 8, ip: 30 } as const;

/**
 * What a code from the home's sign-in screen is bound to instead of a pay
 * token: the student types their email there, so there is no token yet.
 */
export const SIGN_IN_SCOPE = "home-sign-in";

export function accountCodeSecret(): string | null {
  return process.env.ELEMENTAL_ACCOUNT_CODE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || null;
}

const windowOf = (now: number) => Math.floor(now / CODE_WINDOW_MS);

function codeFor(token: string, email: string, window: number, secret: string): string {
  const mac = createHmac("sha256", secret)
    .update(`elemental-account-code:v1:${token}:${email.trim().toLowerCase()}:${window}`)
    .digest();
  return String(mac.readUInt32BE(0) % 1_000_000).padStart(6, "0");
}

export function makeAccountCode(token: string, email: string, now = Date.now(), secret = accountCodeSecret()): string {
  if (!secret) throw new Error("Missing ELEMENTAL_ACCOUNT_CODE_SECRET or SUPABASE_SERVICE_ROLE_KEY");
  return codeFor(token, email, windowOf(now), secret);
}

/** Digits only: people paste "123 456" or "123-456" from the email. */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 20) return null;
  const digits = input.replace(/[\s-]/g, "");
  return /^\d{6}$/.test(digits) ? digits : null;
}

const same = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export type CodeCheck = "ok" | "expired" | "wrong";

export function checkAccountCode(
  token: string,
  email: string,
  code: string,
  now = Date.now(),
  secret = accountCodeSecret(),
): CodeCheck {
  if (!secret) return "wrong";
  const current = windowOf(now);
  if (same(code, codeFor(token, email, current, secret)) || same(code, codeFor(token, email, current - 1, secret))) {
    return "ok";
  }
  for (let back = 2; back < 2 + EXPIRED_LOOKBACK; back++) {
    if (same(code, codeFor(token, email, current - back, secret))) return "expired";
  }
  return "wrong";
}

/** "b•••@gmail.com": enough to recognise the address, not enough to read it. */
export function maskContactEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const [user, domain] = email.trim().split("@");
  if (!user || !domain) return null;
  return `${user.slice(0, user.length > 3 ? 2 : 1)}•••@${domain}`;
}
