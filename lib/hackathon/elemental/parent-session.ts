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
