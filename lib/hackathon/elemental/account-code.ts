import { createHmac, randomInt } from "node:crypto";

/**
 * The 6-digit email code a paid Elemental student can use instead of Discord
 * to make their PassionSeed account (Big, 2026-11-30: Discord one-tap first,
 * an email code as the backup).
 *
 * Each code is random and works once (security review of #451). Sending one
 * stores a challenge (account-code-store.ts, hackathon_account_code_challenges):
 * a keyed hash of the code, bound to the sign-up (or the home's sign-in
 * screen) and the email, good for CODE_TTL_MS. The first right try spends it
 * in one conditional UPDATE, before any session is made; a spent or
 * expired code answers "expired" so the page can say so, anything else is
 * "wrong". Guessing is held off by the verify routes' rate limits.
 *
 * The key is ELEMENTAL_ACCOUNT_CODE_SECRET when set, else the Supabase service
 * role key the server already has, so the feature needs no new env var.
 */

export const CODE_TTL_MS = 10 * 60 * 1000;

/**
 * Codes one sign-up, one address and one network can ask for in an hour. A
 * whole school on its wifi shares one network address, so the network limit
 * fits a class signing in together (raised 2026-12-02 from 10 and 30).
 */
export const SEND_LIMITS = { token: 3, email: 5, ip: 60 } as const;

/**
 * Tries one sign-up and one network get in an hour, right or wrong. With at
 * most three live codes, each good for ten minutes, a guesser has about 24 in
 * a million.
 */
export const VERIFY_LIMITS = { token: 8, ip: 150 } as const;

/**
 * What a code from the home's sign-in screen is bound to instead of a pay
 * token: the student types their email there, so there is no token yet.
 */
export const SIGN_IN_SCOPE = "home-sign-in";

export function accountCodeSecret(): string | null {
  return process.env.ELEMENTAL_ACCOUNT_CODE_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || null;
}

export function newAccountCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

const mac = (secret: string, message: string) => createHmac("sha256", secret).update(message).digest("hex");

/** Who a code is for: the scope (pay token or SIGN_IN_SCOPE) and the email, keyed so the table reveals neither. */
export function codeSubject(scope: string, email: string, secret: string): string {
  return mac(secret, `elemental-account-code:v2:subject:${scope}:${email.trim().toLowerCase()}`);
}

/** The stored form of one code for one subject. */
export function codeDigest(subject: string, code: string, secret: string): string {
  return mac(secret, `elemental-account-code:v2:code:${subject}:${code}`);
}

/** Digits only: people paste "123 456" or "123-456" from the email. */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 20) return null;
  const digits = input.replace(/[\s-]/g, "");
  return /^\d{6}$/.test(digits) ? digits : null;
}

export type CodeCheck = "ok" | "expired" | "wrong";

/** "b•••@gmail.com": enough to recognise the address, not enough to read it. */
export function maskContactEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const [user, domain] = email.trim().split("@");
  if (!user || !domain) return null;
  return `${user.slice(0, user.length > 3 ? 2 : 1)}•••@${domain}`;
}
