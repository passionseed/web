import { NextRequest, NextResponse } from "next/server";

import { readOwnerToken } from "@/lib/hackathon/elemental/owner-session";
import { setOwnerSessionCookie } from "@/lib/hackathon/elemental/owner-session-cookie";

/**
 * GET /hackathon/elemental/owner/login?t=<login token>
 * The link in the login email. A good token sets the session cookie; either
 * way it lands on the owner page, which asks for the email again if the link
 * had expired.
 */
export function GET(request: NextRequest) {
  const owner = readOwnerToken("login", request.nextUrl.searchParams.get("t"));
  const target = new URL("/hackathon/elemental/owner", request.url);
  if (!owner) {
    target.searchParams.set("expired", "1");
    return NextResponse.redirect(target, 303);
  }
  return setOwnerSessionCookie(NextResponse.redirect(target, 303), owner);
}
