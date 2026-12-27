import { NextRequest, NextResponse } from "next/server";

import { getMentorBySessionToken, MENTOR_SESSION_COOKIE } from "@/lib/hackathon/mentor-db";
import { calendarState, disconnectCalendar, syncMentorCalendar } from "@/lib/supabase/mentor-google-calendar";

/**
 * The signed-in mentor's Google Calendar connection.
 * GET: connected or not, and what a sync would change. POST: sync now.
 * DELETE: disconnect. A token never leaves the server.
 */

async function mentorOf(req: NextRequest) {
  const token = req.cookies.get(MENTOR_SESSION_COOKIE)?.value;
  return token ? getMentorBySessionToken(token) : null;
}

const unauthorized = () => NextResponse.json({ error: "Unauthorized" }, { status: 401 });

export async function GET(req: NextRequest) {
  const mentor = await mentorOf(req);
  if (!mentor) return unauthorized();
  return NextResponse.json({ state: await calendarState(mentor.id) });
}

export async function POST(req: NextRequest) {
  const mentor = await mentorOf(req);
  if (!mentor) return unauthorized();
  const outcome = await syncMentorCalendar(mentor.id);
  return NextResponse.json(outcome, { status: outcome.status === "failed" ? 502 : 200 });
}

export async function DELETE(req: NextRequest) {
  const mentor = await mentorOf(req);
  if (!mentor) return unauthorized();
  await disconnectCalendar(mentor.id);
  return NextResponse.json({ state: await calendarState(mentor.id) });
}
