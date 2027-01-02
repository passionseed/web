/**
 * Supabase sends some failures (a lost or expired OAuth state) to the site's
 * home page, without our `next`. The login buttons leave it here for ten
 * minutes so proxy.ts can still bring the person back to the page they came for.
 */
export const LOGIN_NEXT_COOKIE = "ps_login_next";
export const LOGIN_NEXT_SECONDS = 600;

export function rememberLoginNext(next: string): void {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${LOGIN_NEXT_COOKIE}=${encodeURIComponent(next)}; Path=/; Max-Age=${LOGIN_NEXT_SECONDS}; SameSite=Lax${secure}`;
}
