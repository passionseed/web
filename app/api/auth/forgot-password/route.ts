import { after, NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";

import { DEFAULT_NEXT } from "@/lib/auth/loginPath";
import { RESET_NEXT_COOKIE } from "@/lib/auth/recoveryProof";
import { resetRequestOutcome } from "@/lib/auth/requestPasswordReset";
import { safeRedirectPath } from "@/lib/security/redirects";
import { createClient } from "@/utils/supabase/server";

const STATUS = { sent: 200, busy: 429, offline: 503 } as const;

/**
 * The link must open on the host that asked, because the code it carries only
 * works with a cookie from that host. So staging and previews get their own
 * address. The live site keeps the configured one, which redirects to www with
 * the code intact. Any other host gets it too, so a forged Host header cannot
 * aim the email elsewhere.
 */
function linkOrigin(request: NextRequest): string {
  const named = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  const host = named.split(",")[0].trim().toLowerCase();
  const preview = /^([a-z0-9-]+)\.passionseed\.org$/.exec(host);
  if (preview && preview[1] !== "www") return `https://${host}`;
  if (process.env.NODE_ENV !== "production" && /^localhost(:\d+)?$/.test(host)) return `http://${host}`;
  return process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://passionseed.org";
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as { email?: unknown; next?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "email" }, { status: 400 });
  }

  const supabase = await createClient();
  const sending = supabase.auth.resetPasswordForEmail(email, { redirectTo: `${linkOrigin(request)}/reset-password` });
  // Slow mail may outlast the answer: let it finish.
  after(() => sending.then(() => undefined, () => undefined));

  const outcome = await resetRequestOutcome(sending);
  (await cookies()).set(RESET_NEXT_COOKIE, safeRedirectPath(body?.next, DEFAULT_NEXT), {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24,
  });
  return NextResponse.json(outcome === "sent" ? { ok: true } : { error: outcome }, { status: STATUS[outcome] });
}
