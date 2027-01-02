import { NextResponse, type NextRequest } from "next/server";
import { headerSafePath, routingPathname, updateSession } from "@/utils/supabase/proxy";
import { adminPreviewPath } from "@/lib/og/linkPreviewBots";
import { pageBeforeThai } from "@/lib/routing/pasted-thai";
import { LOGIN_NEXT_COOKIE } from "@/lib/auth/loginNextCookie";
import { DEFAULT_NEXT } from "@/lib/auth/loginPath";
import { safeRedirectPath } from "@/lib/security/redirects";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import {
  AB_COOKIE,
  AB_COOKIE_MAX_AGE,
  AB_PAGE_PATH,
  AB_TEST_ON,
  isAbPreview,
  pickAbCookie,
} from "@/lib/hackathon/elemental/ab";

/**
 * Supabase Auth reports OAuth failures by redirecting to the project's Site URL
 * with `error`, `error_code`, and `error_description` attached — not to the
 * `redirectTo` we asked for. That drops the user on the homepage with the
 * failure sitting invisibly in the query string, which reads as "the button did
 * nothing".
 *
 * Catch it anywhere it lands and hand it to /auth/callback, which already
 * knows where each kind of failure goes (SHIFT, Elemental, /login with a
 * reason). Keyed on `error_code` because that parameter is GoTrue's and is not
 * used anywhere else in the app. /reset-password explains its own dead links.
 */
function authErrorRedirect(request: NextRequest): NextResponse | null {
  const { searchParams, pathname } = request.nextUrl;

  if (!searchParams.get("error_code")) return null;
  if (pathname.startsWith("/auth/") || pathname === "/reset-password") return null;

  const target = request.nextUrl.clone();
  target.pathname = "/auth/callback";
  target.search = "";
  for (const key of AUTH_ERROR_PARAMS) {
    const value = searchParams.get(key);
    if (value) target.searchParams.set(key, value);
  }
  target.searchParams.set("next", failedLoginNext(request));

  const response = NextResponse.redirect(target);
  response.cookies.delete(LOGIN_NEXT_COOKIE);
  return response;
}

const AUTH_ERROR_PARAMS = ["error", "error_code", "error_description"];

/**
 * The page a failed login was for: named in the address, else the page the
 * failure landed on, else the one the login buttons remembered (the home page
 * is only where Supabase drops people, never what they asked for).
 */
function failedLoginNext({ nextUrl, cookies }: NextRequest): string {
  const named = nextUrl.searchParams.get("next");
  if (named) return safeRedirectPath(named, DEFAULT_NEXT);
  if (nextUrl.pathname !== "/" && nextUrl.pathname !== "/login") {
    const page = nextUrl.clone();
    AUTH_ERROR_PARAMS.forEach((key) => page.searchParams.delete(key));
    return safeRedirectPath(page.pathname + page.search, DEFAULT_NEXT);
  }
  return safeRedirectPath(cookies.get(LOGIN_NEXT_COOKIE)?.value, DEFAULT_NEXT);
}

/**
 * A password reset link lands on /reset-password with a one-time code. Send it
 * to the route that opens the session before any page loads: on the page, the
 * browser's Supabase client would spend the code first.
 */
function resetLinkRedirect({ nextUrl }: NextRequest): NextResponse | null {
  const code = nextUrl.searchParams.get("code");
  if (nextUrl.pathname !== "/reset-password" || !code) return null;
  const target = nextUrl.clone();
  target.pathname = "/auth/recovery";
  target.search = `?${new URLSearchParams({ code })}`;
  return NextResponse.redirect(target);
}

/**
 * Public music-catalogue searches. Listed by name: a suffix rule such as
 * "ends in /search" would also hand a public cache header to any new or
 * percent-encoded route that happens to end the same way.
 */
const PUBLIC_SEARCH_ROUTES = new Set([
  '/api/apple-music/search',
  '/api/deezer/search',
  '/api/soundcloud/search',
  '/api/spotify/search',
])

/**
 * Cache-Control for GET /api/* responses, or null to leave the route's own.
 * `pathname` is the decoded routing path (routingPathname), so an encoded
 * admin URL such as /api/%61dmin/search is still recognised as admin.
 *
 * Admin APIs answer per signed-in admin and carry student data, so they are
 * never cached by the CDN, whatever their path ends in. A public s-maxage on
 * an admin path (e.g. /api/admin/search) would let a CDN serve one admin's
 * results to anyone requesting the same URL, because the cache key ignores
 * cookies. Checked before the public rules below.
 *
 * Never publicly cache a path whose response depends on the signed-in user
 * (maps progress, assignments): the CDN would serve one user's data to the next.
 */
function apiCacheControl(pathname: string): string | null {
  if (
    pathname === '/api/admin' ||
    pathname.startsWith('/api/admin/') ||
    pathname === '/api/studio/radar-voice' ||
    pathname.startsWith('/api/studio/radar-voice/')
  ) return 'private, no-store'
  if (pathname.startsWith('/api/hero-galaxy')) return 'public, s-maxage=300, stale-while-revalidate=600'
  if (pathname.startsWith('/api/tcas')) return 'public, s-maxage=300, stale-while-revalidate=600'
  if (PUBLIC_SEARCH_ROUTES.has(pathname)) return 'public, s-maxage=300, stale-while-revalidate=600'
  return null
}

/** A random number in [0, 1) from the platform's secure generator. */
function secureRandomUnit(): number {
  const word = new Uint32Array(1);
  crypto.getRandomValues(word);
  return word[0] / 2 ** 32;
}

/**
 * The Elemental landing A/B test cookie to set on this request, or null to
 * leave it (lib/hackathon/elemental/ab.ts). Only page loads of exactly
 * /hackathon/elemental get one, so other pages, assets and APIs never do.
 */
function elementalAbCookie(request: NextRequest, routePath: string): string | null {
  if (!AB_TEST_ON) return null;
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  if (routePath !== AB_PAGE_PATH) return null;
  return pickAbCookie(
    request.cookies.get(AB_COOKIE)?.value,
    request.nextUrl.searchParams.get("ab"),
    secureRandomUnit()
  );
}

/** Set the el_ab cookie: 30 days for a real assignment, the browser session for a ?ab= preview. */
function setElementalAbCookie(response: NextResponse, value: string): void {
  response.cookies.set(AB_COOKIE, value, {
    path: "/",
    ...(isAbPreview(value) ? {} : { maxAge: AB_COOKIE_MAX_AGE }),
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}

export default async function proxy(request: NextRequest) {
  // Route checks below use the decoded path, the one Next's router matches.
  const routePath = routingPathname(request.nextUrl.pathname);

  // Cookie-authenticated admin mutations must reject cross-origin requests.
  if (
    (routePath.startsWith("/api/admin/") ||
      routePath === "/api/studio/radar-voice" ||
      routePath.startsWith("/api/studio/radar-voice/")) &&
    !isTrustedAdminRequest(request)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const authError = authErrorRedirect(request);
  if (authError) return authError;

  const resetLink = resetLinkRedirect(request);
  if (resetLink) return resetLink;

  // Chat apps fetch admin links signed out; show them a preview, not /login.
  const previewPath = adminPreviewPath(request.method, request.nextUrl.pathname, request.headers.get("user-agent"));
  if (previewPath) return NextResponse.rewrite(new URL(previewPath, request.url));

  // Campaign redirects (/go/ for SHIFT, /r/ for Radar short links) must work
  // before sign-in and profile onboarding.
  if (request.nextUrl.pathname.startsWith('/go/') || request.nextUrl.pathname.startsWith('/r/')) {
    return NextResponse.next({ request });
  }

  // Add caching headers for GET API requests
  if (request.method === 'GET' && routePath.startsWith('/api/')) {
    const response = NextResponse.next({ request })
    const cacheControl = apiCacheControl(routePath)
    if (cacheControl) response.headers.set('Cache-Control', cacheControl)
    return response
  }

  // Skip session refresh for API routes — they handle auth themselves
  if (routePath.startsWith('/api/')) {
    return NextResponse.next({ request });
  }

  // A shared link with Thai text stuck to its end (/hackathon/join จบวัน...) goes to
  // the page itself, query string included. Temporary, so no browser remembers it.
  const sharedPage = request.method === "GET" || request.method === "HEAD" ? pageBeforeThai(routePath) : null;
  if (sharedPage) {
    const target = request.nextUrl.clone();
    target.pathname = sharedPage;
    return NextResponse.redirect(target);
  }

  // The root layout reads this to set <html lang> (lib/i18n/page-language.ts).
  // Header values must be Latin-1, so any other Thai path travels escaped.
  request.headers.set("x-page-path", headerSafePath(routePath));

  const abCookie = elementalAbCookie(request, routePath);

  // Elemental A/B preview (?ab=a or ?ab=b): set the preview cookie and
  // redirect to the same address without ?ab=, so a link copied from the
  // address bar never forces a variant on whoever opens it.
  if (abCookie && isAbPreview(abCookie)) {
    const clean = request.nextUrl.clone();
    clean.searchParams.delete("ab");
    const redirect = NextResponse.redirect(clean);
    redirect.headers.set("Cache-Control", "private, no-store");
    setElementalAbCookie(redirect, abCookie);
    return redirect;
  }

  // Elemental A/B test: set on the request too, so the page renders the
  // visitor's variant on their very first visit. updateSession forwards the
  // request's headers, cookie header included.
  if (abCookie) request.cookies.set(AB_COOKIE, abCookie);

  // Handle Supabase session updates for page navigations only
  const response = await updateSession(request);

  if (abCookie) setElementalAbCookie(response, abCookie);
  return response;
}

export const config = {
  matcher: [
    // API security checks must also cover dynamic IDs ending in an asset suffix.
    // Whiteboard and hackathon APIs are left out: the proxy does nothing for
    // them, and each run is billed, its request body included. Exclude by name,
    // never list the routes to include: an escaped admin URL must still match.
    "/api/((?!whiteboards/|hackathon/).*)",
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - manifest.json (web app manifest)
     * - api/ (matched above)
     * Feel free to modify this pattern to include more paths.
     */
    "/((?!api/|_next/static|_next/image|favicon.ico|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif)$).*)",
  ],
};
