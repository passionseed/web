import { timingSafeEqual } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";

import { exchangeCode, googleConfig } from "@/lib/hackathon/google-calendar-api";
import { CALENDAR_STATE_COOKIE, callbackUrl, dashboardUrl } from "@/lib/hackathon/google-calendar-flow";
import { getMentorBySessionToken, MENTOR_SESSION_COOKIE } from "@/lib/hackathon/mentor-db";
import { saveConnection, syncMentorCalendar } from "@/lib/supabase/mentor-google-calendar";

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Where Google sends the mentor back: store the connection, run the first sync, return to the dashboard. */
export async function GET(req: NextRequest) {
  const done = (result: "connected" | "denied" | "failed") => {
    const res = NextResponse.redirect(dashboardUrl(req, result));
    res.cookies.set(CALENDAR_STATE_COOKIE, "", { httpOnly: true, path: "/api/hackathon/mentor/google", maxAge: 0 });
    return res;
  };

  const token = req.cookies.get(MENTOR_SESSION_COOKIE)?.value;
  const mentor = token ? await getMentorBySessionToken(token) : null;
  if (!mentor) return NextResponse.redirect(new URL("/hackathon/mentor/login", req.nextUrl.origin));

  const config = googleConfig();
  const expected = req.cookies.get(CALENDAR_STATE_COOKIE)?.value;
  const state = req.nextUrl.searchParams.get("state");
  if (!config || !expected || !state || !same(expected, state)) return done("failed");

  const code = req.nextUrl.searchParams.get("code");
  if (!code) return done(req.nextUrl.searchParams.get("error") === "access_denied" ? "denied" : "failed");

  const tokens = await exchangeCode(config, code, callbackUrl(req));
  // No tokens also covers a mentor who unticked the calendar permission.
  if (!tokens) return done("denied");
  if (!(await saveConnection(config, mentor.id, tokens.refreshToken))) return done("failed");

  // A first sync that falls short is not a failed connection: the dashboard shows what is still out.
  await syncMentorCalendar(mentor.id).catch(() => undefined);
  return done("connected");
}
