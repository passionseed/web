import { createHash, timingSafeEqual } from "node:crypto";

/**
 * The Demo Day parent link (/hackathon/elemental/demo-day/parent/<token>) works
 * like the hackathon consent link (parent-session.ts): the first open trades the
 * token for a short-lived httpOnly cookie and redirects to the clean page, so the
 * token never sits in the address bar. Its own cookie and path, so the two links
 * never mix.
 */

export const DD_PARENT_PAGE_PATH = "/hackathon/elemental/demo-day/parent";
export const DD_PARENT_COOKIE = "el_dd_parent";
export const DD_PARENT_COOKIE_MAX_AGE_SECONDS = 60 * 60;

const TOKEN_SHAPE = /^[A-Za-z0-9_-]{32,100}$/;

export function plausibleDdParentToken(raw: unknown): raw is string {
  return typeof raw === "string" && TOKEN_SHAPE.test(raw);
}

export function ddParentCookieOptions(maxAge = DD_PARENT_COOKIE_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: DD_PARENT_PAGE_PATH,
    maxAge,
  };
}

export function ddParentTokenFrom(cookies: { name: string; value: string }[]): string | null {
  const value = cookies.find((c) => c.name === DD_PARENT_COOKIE)?.value;
  return plausibleDdParentToken(value) ? value : null;
}

/** Binds a page to the link it was opened from, so child A's page never signs for child B. */
export function ddParentFormId(token: string): string {
  return createHash("sha256").update(`elemental-demo-day-parent-form:${token}`).digest("base64url");
}

export function ddParentFormMatches(token: string, formId: unknown): boolean {
  if (typeof formId !== "string" || formId.length === 0 || formId.length > 100) return false;
  const expected = Buffer.from(ddParentFormId(token));
  const given = Buffer.from(formId);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
