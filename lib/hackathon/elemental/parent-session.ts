import { createHash, timingSafeEqual } from "node:crypto";

/**
 * The parent's emailed link holds their credential (/hackathon/elemental/parent/<token>).
 * So it never sits in the address bar, history, analytics or a referrer, the
 * first open trades it for a short-lived httpOnly cookie and redirects to the
 * clean page, /hackathon/elemental/parent (security review of #451). The page
 * and its actions read the cookie; the link itself keeps working until it
 * expires, so opening it again starts a fresh cookie.
 */

export const PARENT_PAGE_PATH = "/hackathon/elemental/parent";
export const PARENT_COOKIE = "el_parent";
/** Long enough to read the notice and sign; then they open the email link again. */
export const PARENT_COOKIE_MAX_AGE_SECONDS = 60 * 60;

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{32,100}$/;

export function plausibleParentToken(raw: unknown): raw is string {
  return typeof raw === "string" && TOKEN_SHAPE.test(raw);
}

export function parentCookieOptions(maxAge = PARENT_COOKIE_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    // Only the page and its server actions (which post to the same path) see it.
    path: PARENT_PAGE_PATH,
    maxAge,
  };
}

/** The token from the cookie, or null. */
export function parentTokenFrom(cookies: { name: string; value: string }[]): string | null {
  const value = cookies.find((c) => c.name === PARENT_COOKIE)?.value;
  return plausibleParentToken(value) ? value : null;
}

/**
 * Binds a page to the link it was opened from (security review of #451). A
 * browser keeps one parent cookie, so a parent with two children who opens
 * child A's link, then child B's, has B's token in the cookie while A's page
 * may still be open. Each page carries this id, made from its own token, and
 * the actions refuse when it isn't the cookie's: A's form never answers for B.
 * A one-way hash with its own prefix, so it reveals nothing about the token
 * and isn't the token hash the database keeps.
 */
export function parentFormId(token: string): string {
  return createHash("sha256").update(`elemental-parent-form:${token}`).digest("base64url");
}

/**
 * What a page bound to another link hears (another child's, or a newer link
 * for the same child). Neutral on purpose: it names nobody.
 */
export const OTHER_LINK_OPENED =
  "ยังไม่ได้บันทึกค่ะ มีการเปิดลิงก์อื่นหลังจากเปิดหน้านี้ กดลิงก์ในอีเมลที่ใช้เปิดหน้านี้อีกครั้ง แล้วลองใหม่นะคะ";

/** The page's id was made from this token. */
export function parentFormMatches(token: string, formId: unknown): boolean {
  if (typeof formId !== "string" || formId.length === 0 || formId.length > 100) return false;
  const expected = Buffer.from(parentFormId(token));
  const given = Buffer.from(formId);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
