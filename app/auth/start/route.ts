import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { LOGIN_NEXT_COOKIE, LOGIN_NEXT_SECONDS } from "@/lib/auth/loginNextCookie";
import { DEFAULT_NEXT, loginPath, withNext } from "@/lib/auth/loginPath";
import { isOwnHost, requestedHost } from "@/lib/auth/ownHosts";
import { asProvider, CHOOSE_ACCOUNT } from "@/lib/auth/providers";
import { safeRedirectPath } from "@/lib/security/redirects";
import { createClient } from "@/utils/supabase/server";

/** 303, so the browser follows with a GET. A path on its own stays on the host the person is on. */
function seeOther(location: string): Response {
  return new Response(null, { status: 303, headers: { Location: location, "Cache-Control": "no-store" } });
}

/** The address the browser is on, if it is one of ours and this form came from it; otherwise null. */
function ownOrigin(request: Request): string | null {
  const origin = request.headers.get("origin");
  const host = requestedHost(request.headers);
  if (!origin || !isOwnHost(host) || !URL.canParse(origin)) return null;
  return new URL(origin).host === host ? origin : null;
}

/**
 * The Google and Discord buttons for a tap that comes before React is running:
 * the form on /login posts here. Same sign-in as components/login-form.tsx,
 * with the PKCE verifier put in the same cookie from the server.
 */
export async function POST(request: Request): Promise<Response> {
  const form = await request.formData().catch(() => null);
  const provider = asProvider(form?.get("provider"));
  const next = safeRedirectPath(form?.get("next"), DEFAULT_NEXT);
  const origin = ownOrigin(request);
  if (!provider || !origin) return seeOther(loginPath(next, { reason: "failed" }));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: new URL(withNext("/auth/callback", next), origin).toString(),
      skipBrowserRedirect: true,
      ...(form?.get("choose") ? { queryParams: CHOOSE_ACCOUNT[provider] } : {}),
    },
  });
  if (error || !data.url) return seeOther(loginPath(next, { reason: "failed" }));

  (await cookies()).set(LOGIN_NEXT_COOKIE, next, { path: "/", sameSite: "lax", maxAge: LOGIN_NEXT_SECONDS });
  return NextResponse.redirect(data.url, 303);
}
