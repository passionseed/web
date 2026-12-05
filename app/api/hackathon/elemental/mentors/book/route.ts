import { NextRequest, NextResponse, after } from "next/server";

import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { isMentorBookError, parseSlotKey } from "@/lib/elemental/core/mentor";
import { DOOR_COPY, cleanTopic } from "@/lib/hackathon/elemental/mentor-door";
import { sendMentorNotifications } from "@/lib/hackathon/elemental/mentor-notify";
import { isTrustedAdminRequest } from "@/lib/security/request-origin";
import { MentorBookError, bookMentorTalk, saveBookingTopic } from "@/lib/supabase/elemental-mentor-door";
import { createClient } from "@/utils/supabase/server";

const BOOKINGS_PER_USER_PER_HOUR = 30;

const CONFLICT = new Set(["slot_taken", "mentor_limit", "team_limit", "team_busy"]);

/**
 * POST /api/hackathon/elemental/mentors/book
 * Body: { slot: "<mentor id>|<ISO start>", topic: "<what the team wants to talk about>" }
 *
 * A signed-in paid student books an open mentor time for their island team
 * (the web side of /mentor; HAC-104). The team comes from the account
 * (elemental_web_mentor_book), never from the request. The mentor hears about
 * it through the existing calendar invite and LINE message, after the answer.
 * The topic is required and is saved on the booking for the mentor to read.
 */
export async function POST(request: NextRequest) {
  if (!isTrustedAdminRequest(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: DOOR_COPY.signedOut }, { status: 401 });

  const body = (await request.json().catch(() => null)) as { slot?: unknown; topic?: unknown } | null;
  const picked = parseSlotKey(body?.slot);
  if (!picked) return NextResponse.json({ error: DOOR_COPY.errors.bad_slot }, { status: 400 });
  const topic = cleanTopic(body?.topic);
  if (!topic) return NextResponse.json({ error: DOOR_COPY.topicMissing, code: "topic_missing" }, { status: 400 });

  if (!(await checkRateLimit(`elemental-mentor-book:${user.id}`, BOOKINGS_PER_USER_PER_HOUR)).allowed) {
    return NextResponse.json({ error: DOOR_COPY.failed }, { status: 429 });
  }

  try {
    const booked = await bookMentorTalk(user.id, picked.mentorId, picked.slot);
    if (!booked.already) {
      await saveBookingTopic(booked.bookingId, topic);
      after(async () => {
        try {
          await sendMentorNotifications("mentor_invite", { bookingId: booked.bookingId, limit: 1 });
        } catch (error) {
          // The cron picks it up again.
          console.error(`[mentor door] invite not sent now: ${error instanceof Error ? error.name : "error"}`);
        }
      });
    }
    return NextResponse.json({
      bookingId: booked.bookingId,
      mentorName: booked.mentorName,
      slot: booked.slot,
      already: booked.already,
    });
  } catch (error) {
    if (error instanceof MentorBookError && isMentorBookError(error.code)) {
      return NextResponse.json(
        { error: DOOR_COPY.errors[error.code], code: error.code },
        { status: CONFLICT.has(error.code) ? 409 : 400 }
      );
    }
    console.error(`[mentor door] book failed: ${error instanceof Error ? error.name : "error"}`);
    return NextResponse.json({ error: DOOR_COPY.failed }, { status: 500 });
  }
}
