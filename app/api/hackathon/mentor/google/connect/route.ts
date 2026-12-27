import { randomBytes } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { consentUrl, googleConfig } from "@/lib/hackathon/google-calendar-api";
import { CALENDAR_STATE_COOKIE, callbackUrl, dashboardUrl } from "@/lib/hackathon/google-calendar-flow";
import { getMentorBySessionToken, MENTOR_SESSION_COOKIE } from "@/lib/hackathon/mentor-db";

/** Sends the signed-in mentor to Google's permission page. */
export async function GET(req: NextRequest) {
  const token = req.cookies.get(MENTOR_SESSION_COOKIE)?.value;
  const mentor = token ? await getMentorBySessionToken(token) : null;
  if (!mentor) return NextResponse.redirect(new URL("/hackathon/mentor/login", req.nextUrl.origin));

  const config = googleConfig();
  if (!config) return NextResponse.redirect(dashboardUrl(req, "failed"));

  // The random state comes back from Google and must match this cookie, so a
  // link made by someone else cannot attach their Google account to this mentor.
  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(consentUrl(config, callbackUrl(req), state));
  res.cookies.set(CALENDAR_STATE_COOKIE, state, { httpOnly: true, secure: req.nextUrl.protocol === "https:", sameSite: "lax", path: "/api/hackathon/mentor/google", maxAge: 600 });
  return res;
}
