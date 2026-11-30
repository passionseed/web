import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

import { loadOpenSlots, ownerMentorDates } from "@/lib/hackathon/mentor-slots-server";

function getClient() {
  return createClient(
    process.env.HACKATHON_SUPABASE_URL!,
    process.env.HACKATHON_SUPABASE_SERVICE_ROLE_KEY!
  );
}

// Returns available (free) 30-minute slots for a mentor: their weekly
// availability (Bangkok time) turned into concrete starts, minus pending and
// confirmed bookings. Ordinary mentors get the next 14 days. Elemental
// problem owners only get the days they picked hours on (6 to 9 Dec 2026),
// and only once an admin has approved them.
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mentorId = searchParams.get("mentor_id");

  if (!mentorId) {
    return NextResponse.json({ error: "mentor_id is required" }, { status: 400 });
  }

  const client = getClient();
  const now = new Date();

  try {
    const ownerDates = await ownerMentorDates(mentorId);
    if (ownerDates) {
      const { data: profile } = await client.from("mentor_profiles").select("is_approved").eq("id", mentorId).maybeSingle();
      if (!profile?.is_approved) return NextResponse.json({ slots: [] });
    }
    const slots = await loadOpenSlots(client, mentorId, now, ownerDates ?? undefined);
    return NextResponse.json({ slots });
  } catch (error) {
    console.error("Mentor slots failed:", error);
    return NextResponse.json({ error: "Failed to fetch availability" }, { status: 500 });
  }
}
