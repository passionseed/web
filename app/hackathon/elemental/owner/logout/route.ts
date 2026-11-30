import { NextRequest, NextResponse } from "next/server";

import { OWNER_SESSION_COOKIE } from "@/lib/hackathon/elemental/owner-session";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";

/** POST /hackathon/elemental/owner/logout: clears the owner's session cookie. */
export function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const response = NextResponse.redirect(new URL("/hackathon/elemental/owner", request.url), 303);
  response.cookies.delete(OWNER_SESSION_COOKIE);
  return response;
}
