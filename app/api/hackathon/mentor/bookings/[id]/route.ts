import { NextRequest, NextResponse } from "next/server";
import {
  getMentorBySessionToken,
  MENTOR_SESSION_COOKIE,
} from "@/lib/hackathon/mentor-db";
import { updateMentorBookingStatus } from "@/lib/hackathon/mentor-booking-actions";
import { expireUnansweredTalks } from "@/lib/supabase/elemental-mentor-door";
import { syncMentorCalendarQuietly } from "@/lib/supabase/mentor-google-calendar";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const token = req.cookies.get(MENTOR_SESSION_COOKIE)?.value;
    if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const mentor = await getMentorBySessionToken(token);
    if (!mentor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const { status, reason } = await req.json();

    if (!["confirmed", "cancelled"].includes(status)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }

    // Too late to accept: the request is cancelled first, and the answer below says so.
    await expireUnansweredTalks();
    const result = await updateMentorBookingStatus(mentor, id, status, reason);
    if (!result.booking) {
      return NextResponse.json(
        // The mentor's dashboard is Thai; the shared action's own messages are not.
        { error: result.error === "Booking already cancelled" ? "นัดนี้ถูกยกเลิกไปแล้ว รีเฟรชหน้านี้เพื่อดูตารางล่าสุด" : (result.error ?? "Failed to update booking") },
        { status: result.code ?? 500 }
      );
    }

    // A mentor who connected Google Calendar gets the change there too, before
    // the dashboard asks what is still out of date.
    await syncMentorCalendarQuietly(mentor.id);

    return NextResponse.json({ booking: result.booking });
  } catch (err) {
    console.error("Booking PATCH unhandled error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
