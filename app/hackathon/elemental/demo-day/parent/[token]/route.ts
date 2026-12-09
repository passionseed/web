import { NextResponse, type NextRequest } from "next/server";

import {
  DD_PARENT_COOKIE,
  DD_PARENT_PAGE_PATH,
  ddParentCookieOptions,
  plausibleDdParentToken,
} from "@/lib/hackathon/elemental/demo-day-parent-session";

/**
 * The link a student shares with a parent. Trades the token for a short-lived
 * httpOnly cookie and redirects to the page without it (demo-day-parent-session.ts).
 * Nothing is looked up here: the page checks the token.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: DD_PARENT_PAGE_PATH, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
  if (plausibleDdParentToken(token)) response.cookies.set(DD_PARENT_COOKIE, token, ddParentCookieOptions());
  else response.cookies.set(DD_PARENT_COOKIE, "", ddParentCookieOptions(0));
  return response;
}
