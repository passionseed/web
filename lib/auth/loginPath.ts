import { safeRedirectPath } from "@/lib/security/redirects";

/** Where someone goes after signing in when no page was asked for. */
export const DEFAULT_NEXT = "/me";

/**
 * An address on the way in (/login, /forgot-password, ...) that keeps the page
 * the person came for. `next` is checked here, so no caller can forget to.
 */
export function withNext(path: string, next: unknown, extra: Record<string, string> = {}): string {
  const params = new URLSearchParams(extra);
  params.set("next", safeRedirectPath(next, DEFAULT_NEXT));
  return `${path}?${params}`;
}

/**
 * /login with `next`. For someone signed in, /login applies the one rule for
 * where they go, so email sign-in and password reset finish by coming here.
 */
export function loginPath(next: unknown, extra?: Record<string, string>): string {
  return withNext("/login", next, extra);
}
