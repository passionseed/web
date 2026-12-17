import { NextRequest, NextResponse } from "next/server";

import { sendMentorNotifications } from "@/lib/hackathon/elemental/mentor-notify";
import { expireUnansweredTalks } from "@/lib/supabase/elemental-mentor-door";

export const maxDuration = 60;

/**
 * Every 10 minutes (vercel.json): tells mentors about Elemental team talks
 * (HAC-104) through the paths they already have. Bookings made in a team's
 * Discord channel get the calendar invite (its reminder is 1 hour before the
 * talk) and the LINE booking message; accepted talks starting within the hour
 * get a LINE reminder for mentors who connected LINE. Each one is claimed in
 * the database, so it goes out once however often this runs. Logs counts only.
 *
 * First it cancels talks a mentor has still not answered 20 minutes before
 * the start (expireUnansweredTalks), so no reminder goes out for one.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || request.headers.get("authorization") !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const expired = await expireUnansweredTalks();
    const invites = await sendMentorNotifications("mentor_invite", { limit: 20 });
    const reminders = await sendMentorNotifications("mentor_remind", { limit: 50 });
    if (invites.failed + reminders.failed > 0) {
      console.error(`[elemental-mentor-notify] ${invites.failed + reminders.failed} not sent; retried next run`);
    }
    return NextResponse.json({ ok: true, expired, invites, reminders });
  } catch (error) {
    console.error(`[elemental-mentor-notify] failed (${error instanceof Error ? error.message.split(":")[0] : "unknown"})`);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
