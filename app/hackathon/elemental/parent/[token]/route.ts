import { NextResponse, type NextRequest } from "next/server";

import {
  PARENT_COOKIE,
  PARENT_PAGE_PATH,
  parentCookieOptions,
  plausibleParentToken,
} from "@/lib/hackathon/elemental/parent-session";

/**
 * The link in the parent's email. Trades the token for a short-lived
 * httpOnly cookie and redirects to the page without it, so the token never
 * reaches the page's address bar, history, analytics or a referrer
 * (lib/hackathon/elemental/parent-session.ts). Nothing is looked up here:
 * the page checks the token, and says when the link is dead.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // A relative Location, so the redirect stays on whichever host the parent opened.
  const response = new NextResponse(null, {
    status: 303,
    headers: { Location: PARENT_PAGE_PATH, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
  });
  if (plausibleParentToken(token)) response.cookies.set(PARENT_COOKIE, token, parentCookieOptions());
  // A malformed link clears an older one, so the page doesn't show someone else's child.
  else response.cookies.set(PARENT_COOKIE, "", parentCookieOptions(0));
  return response;
}
