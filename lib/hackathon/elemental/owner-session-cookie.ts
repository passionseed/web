import type { NextResponse } from "next/server";

import { OWNER_SESSION_COOKIE, SESSION_TTL_MS, signOwnerToken, type OwnerIdentity } from "./owner-session";

/** Logs the owner in for SESSION_TTL_MS on this response (login link and registration link). */
export function setOwnerSessionCookie(response: NextResponse, who: OwnerIdentity, now = Date.now()): NextResponse {
  const expiresAt = now + SESSION_TTL_MS;
  response.cookies.set(OWNER_SESSION_COOKIE, signOwnerToken("session", who, expiresAt), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expiresAt),
  });
  return response;
}
