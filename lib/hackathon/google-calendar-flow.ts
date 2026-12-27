import type { NextRequest } from "next/server";

/** Small shared pieces of the mentor's Google sign-in round trip. */

export const CALENDAR_STATE_COOKIE = "hackathon_mentor_gcal_state";

/** Must be listed, exactly, as an authorised redirect URI on the Google sign-in app. */
export function callbackUrl(req: NextRequest): string {
  return `${req.nextUrl.origin}/api/hackathon/mentor/google/callback`;
}

/** The dashboard, with the outcome it should tell the mentor about. */
export function dashboardUrl(req: NextRequest, calendar: "connected" | "denied" | "failed"): URL {
  const url = new URL("/hackathon/mentor/dashboard", req.nextUrl.origin);
  url.searchParams.set("calendar", calendar);
  return url;
}
