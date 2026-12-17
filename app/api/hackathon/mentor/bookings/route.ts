import { NextRequest, NextResponse } from "next/server";
import {
  getMentorBySessionToken,
  getMentorBookings,
  MENTOR_SESSION_COOKIE,
} from "@/lib/hackathon/mentor-db";
import { expireUnansweredTalks } from "@/lib/supabase/elemental-mentor-door";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(MENTOR_SESSION_COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const mentor = await getMentorBySessionToken(token);
  if (!mentor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const filterParam = req.nextUrl.searchParams.get("filter");
  const filter =
    filterParam === "upcoming" || filterParam === "past" ? filterParam : "all";

  // Requests left unanswered too close to their start are cancelled before the mentor sees the list.
  await expireUnansweredTalks();
  const bookings = await getMentorBookings(mentor.id, filter);
  return NextResponse.json({ bookings });
}
