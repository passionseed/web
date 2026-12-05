import { createHash } from "crypto";

/**
 * Hourly limits on the Elemental sign-up and slip upload (security pass,
 * 2026-12-01), counted by the shared limiter in
 * lib/expert-interview/rate-limiter.ts. Neither needs a login, so without a
 * limit one script could make hundreds of fake sign-ups or burn the slip
 * checker's quota.
 *
 * A school's wifi or a phone network puts many students behind one address,
 * so the per-network numbers are loose; the per-email and per-sign-up ones
 * are what stop one person hammering the form.
 */

/**
 * Sign-ups per hour: from one network, and on one contact email (siblings on a parent's email fit easily).
 * 120 per network so a whole class signing up together on school wifi fits in the last push before
 * sign-ups close; the per-email limit is what stops one person (Island lead, 1 Dec).
 */
export const SIGNUP_LIMITS = { ip: 120, email: 5 } as const;

/** Slip uploads per hour: for one sign-up (a few retries when a slip is rejected), and from one network. */
export const SLIP_LIMITS = { registration: 10, ip: 30 } as const;

/** The limiter key: hashed, so a raw address or email never reaches the table. */
export function limitKey(scope: "signup" | "slip", kind: "ip" | "email" | "registration", value: string): string {
  return createHash("sha256").update(`elemental-${scope}:${kind}:${value.trim().toLowerCase()}`).digest("hex");
}
