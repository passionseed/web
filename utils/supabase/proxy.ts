import { createServerClient, type CookieOptions } from '@supabase/ssr'
import type { User } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { routingPathname } from '@/lib/routing/routing-path'
import { isPublicRoute } from './public-routes'

export { routingPathname }

function copySessionCookies(
  from: NextResponse,
  to: NextResponse
): NextResponse {
  from.cookies.getAll().forEach((cookie) => {
    to.cookies.set(cookie)
  })
  return to
}

/** The path escaped so it can travel in a header; "/" if it cannot be escaped at all. */
export function headerSafePath(path: string): string {
  try {
    return encodeURI(path);
  } catch {
    return "/";
  }
}

/**
 * /admin and everything under it, but not look-alikes such as /administrator.
 * Also /admin.rsc and similar suffixes, which Next's router can map back to
 * /admin. Matches the decoded routing path (see routingPathname).
 */
export function isAdminPagePath(pathname: string): boolean {
  const path = routingPathname(pathname)
  return /^\/admin(?:$|[/.])/.test(path) || /^\/studio\/radar-voice(?:$|[/.])/.test(path)
}

/**
 * Whether the signed-in user holds the web admin role. Uses the request's own
 * client, so RLS (users_read_own_roles) applies. Any error counts as "no":
 * the admin gate fails closed.
 */
async function hasAdminRole(
  supabase: ReturnType<typeof createServerClient>,
  userId: string
): Promise<boolean> {
  try {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'admin')
      .limit(1)
    return !error && Array.isArray(data) && data.length > 0
  } catch {
    return false
  }
}

function isDeadRefreshToken(error: { code?: string }): boolean {
  return error.code === 'refresh_token_not_found'
}

// Delete every Supabase auth cookie (base name and chunked `.0`, `.1`, ...
// variants) on the response, so a browser holding a dead refresh token comes
// back clean instead of re-triggering a failed refresh on every request.
function clearSupabaseAuthCookies(
  request: NextRequest,
  response: NextResponse
): NextResponse {
  request.cookies.getAll().forEach(({ name }) => {
    if (/^sb-.+-auth-token/.test(name)) {
      response.cookies.set(name, '', { maxAge: 0, path: '/' })
    }
  })
  return response
}

// Fail fast when Supabase is unreachable in local dev (Docker not running)
const isLocal = process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('127.0.0.1') ||
  process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('localhost')

const fetchWithLocalTimeout = (url: RequestInfo | URL, options?: RequestInit) => {
  const controller = new AbortController()
  const timer = setTimeout(
    () => controller.abort(new Error("Local Supabase request timed out after 3000ms")),
    3000
  )
  return fetch(url, { ...options, signal: controller.signal })
    .finally(() => clearTimeout(timer))
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  // With Fluid compute, don't put this client in a global environment
  // variable. Always create a new one on each request.
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: { fetch: isLocal ? fetchWithLocalTimeout : fetch },
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) => supabaseResponse.cookies.set(name, value, options))
        },
      },
    }
  )

  // Do not run code between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // IMPORTANT: If you remove getUser() and you use server-side rendering
  // with the Supabase client, your users may be randomly logged out.
  let user: User | null = null
  try {
    const { data, error } = await supabase.auth.getUser()
    if (error && isDeadRefreshToken(error)) {
      // The browser holds a refresh token the auth server no longer knows
      // (revoked or already rotated). auth-js drops the session server-side,
      // but the stale cookie otherwise keeps coming back with every request,
      // resurfacing as error noise downstream. Treat as signed out.
      supabaseResponse = clearSupabaseAuthCookies(request, supabaseResponse)
    }
    user = error ? null : data.user
  } catch {
    // Public pages remain available during an auth outage. Protected pages
    // must not render when the identity check cannot complete.
    if (!isAdminPagePath(request.nextUrl.pathname) && isPublicRoute(request.nextUrl.pathname)) return supabaseResponse
    return copySessionCookies(supabaseResponse, new NextResponse(
      'Authentication temporarily unavailable',
      { status: 503, headers: { 'Cache-Control': 'no-store', 'Retry-After': '30' } }
    ))
  }

  const pathname = request.nextUrl.pathname

  // Admin pages are never public, even when a public rule (such as the .md
  // suffix) would otherwise match the path.
  if (!user && (isAdminPagePath(pathname) || !isPublicRoute(pathname))) {
    // no user, potentially respond by redirecting the user to the login page
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    // Whiteboards, the calendar, and the voice studio: come back after signing in.
    if (/^\/(whiteboard|calendar|studio\/radar-voice)(\/|$)/.test(pathname)) {
      url.search = `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`
    }
    return copySessionCookies(supabaseResponse, NextResponse.redirect(url))
  }

  // Admin pages are checked here as well as in app/admin/layout.tsx. An RSC
  // request carrying a forged Next-Router-State-Tree header can make Next
  // render an admin page without its layout, so the layout alone is not a
  // boundary (docs/features/admin-console.md, S1). Non-admins go to /me, like
  // lib/admin/requireAdmin.ts. Link-preview bots never reach this: proxy.ts
  // rewrites them to /link-preview first.
  if (user && isAdminPagePath(pathname) && !(await hasAdminRole(supabase, user.id))) {
    const url = request.nextUrl.clone()
    url.pathname = '/me'
    url.search = ''
    return copySessionCookies(supabaseResponse, NextResponse.redirect(url))
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is. If you're
  // creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  return supabaseResponse
}
