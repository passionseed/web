/**
 * A Demo Day test link (/hackathon/elemental/demo-day/test/<token>) trades its token
 * for a short-lived httpOnly cookie on the form's path, so the form and its actions
 * treat this browser as the test student (lib/supabase/elemental-demo-day-testers.ts).
 */
export const DD_TEST_COOKIE = "el_dd_test";
export const DD_FORM_PATH = "/hackathon/elemental/demo-day";
const TOKEN_SHAPE = /^[A-Za-z0-9_-]{32,100}$/;

export function plausibleTestToken(raw: unknown): raw is string {
  return typeof raw === "string" && TOKEN_SHAPE.test(raw);
}

export function testCookieOptions(maxAge = 24 * 60 * 60) {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: DD_FORM_PATH, maxAge };
}

export function testTokenFrom(cookies: { name: string; value: string }[]): string | null {
  const v = cookies.find((c) => c.name === DD_TEST_COOKIE)?.value;
  return plausibleTestToken(v) ? v : null;
}
