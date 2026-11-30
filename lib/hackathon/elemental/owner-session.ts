import { createHmac, timingSafeEqual } from "node:crypto";

import { isValidOrg, linkSecret, parseOwnerElement, type OwnerElement } from "./owner-link";

/**
 * Email login for problem owners (Big, 2026-11-30). An owner types the email
 * they gave on the confirmation form; we email them a login link that works
 * for LOGIN_TTL_MS, and opening it sets a session cookie for SESSION_TTL_MS.
 * No passwords and no database: both tokens are
 * "<org>.<element or ->.<expiry ms>.<hmac>", signed with the owner-link key.
 */

export const OWNER_SESSION_COOKIE = "elemental_owner";
export const LOGIN_TTL_MS = 30 * 60 * 1000;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type OwnerIdentity = { org: string; element: OwnerElement | null };
type TokenKind = "login" | "session" | "register";

/** How long the link in a registration email works. Opening it again within this time logs in again. */
export const REGISTER_TTL_MS = 24 * 60 * 60 * 1000;

const mac = (kind: TokenKind, body: string, secret: string) =>
  createHmac("sha256", secret).update(`elemental-owner-${kind}:v1:${body}`).digest("base64url").slice(0, 32);

export function signOwnerToken(
  kind: "login" | "session",
  who: OwnerIdentity,
  expiresAt: number,
  secret = linkSecret()
): string {
  if (!secret) throw new Error("Missing ELEMENTAL_OWNER_LINK_SECRET or B2_APPLICATION_KEY");
  if (!isValidOrg(who.org)) throw new Error(`Invalid org slug: ${who.org}`);
  const body = `${who.org}.${who.element ?? "-"}.${Math.floor(expiresAt)}`;
  return `${body}.${mac(kind, body, secret)}`;
}

/** Who the token is for, or null if it's forged, cut short or expired. */
export function readOwnerToken(
  kind: "login" | "session",
  token: unknown,
  now = Date.now(),
  secret = linkSecret()
): OwnerIdentity | null {
  if (!secret || typeof token !== "string" || token.length > 200) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [org, el, exp, sig] = parts;
  const element = el === "-" ? null : parseOwnerElement(el);
  if (!isValidOrg(org) || (el !== "-" && !element) || !/^\d{1,15}$/.test(exp) || Number(exp) <= now) return null;
  const expected = Buffer.from(mac(kind, `${org}.${el}.${exp}`, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return { org, element };
}

/**
 * Where the email → org lookup for login lives. Keyed by an HMAC of the email,
 * so the public bucket never shows the address and nobody can guess the key.
 */
export function ownerEmailIndexKey(email: string, secret = linkSecret()): string {
  if (!secret) throw new Error("Missing ELEMENTAL_OWNER_LINK_SECRET or B2_APPLICATION_KEY");
  const id = createHmac("sha256", secret).update(`elemental-owner-email:v1:${email}`).digest("hex").slice(0, 32);
  return `elemental-owners/_emails/${id}.json`;
}

/**
 * The link in a registration email: "<pending id>.<expiry ms>.<hmac>". The id
 * points at the waiting registration (owner-register.ts, pendingKey).
 */
export function signRegisterToken(pendingId: string, expiresAt: number, secret = linkSecret()): string {
  if (!secret) throw new Error("Missing ELEMENTAL_OWNER_LINK_SECRET or B2_APPLICATION_KEY");
  if (!/^[a-f0-9]{32}$/.test(pendingId)) throw new Error("Bad pending id");
  const body = `${pendingId}.${Math.floor(expiresAt)}`;
  return `${body}.${mac("register", body, secret)}`;
}

/** The pending registration id, or null if the token is forged, cut short or expired. */
export function readRegisterToken(token: unknown, now = Date.now(), secret = linkSecret()): string | null {
  if (!secret || typeof token !== "string" || token.length > 120) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [id, exp, sig] = parts;
  if (!/^[a-f0-9]{32}$/.test(id) || !/^\d{1,15}$/.test(exp) || Number(exp) <= now) return null;
  const expected = Buffer.from(mac("register", `${id}.${exp}`, secret));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return id;
}
