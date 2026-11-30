import { NextRequest, NextResponse } from "next/server";

import {
  OWNER_SESSION_COOKIE,
  SESSION_TTL_MS,
  readOwnerToken,
  signOwnerToken,
} from "@/lib/hackathon/elemental/owner-session";

/**
 * GET /hackathon/elemental/owner/login?t=<login token>
 * The link in the login email. A good token sets the session cookie; either
 * way it lands on the dashboard, which asks for the email again if the link
 * had expired.
 */
export function GET(request: NextRequest) {
  const owner = readOwnerToken("login", request.nextUrl.searchParams.get("t"));
  const target = new URL("/hackathon/elemental/owner", request.url);
  if (!owner) {
    target.searchParams.set("expired", "1");
    return NextResponse.redirect(target, 303);
  }
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const response = NextResponse.redirect(target, 303);
  response.cookies.set(OWNER_SESSION_COOKIE, signOwnerToken("session", owner, expiresAt), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
  return response;
}
