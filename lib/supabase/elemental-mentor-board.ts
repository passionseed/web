import "server-only";

import { createAdminClient } from "@/utils/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The island team behind one of this mentor's bookings, or null. A web mentor
 * may read a team's board only through a booking that team made with them and
 * that is not cancelled: never by team id, and never another mentor's booking.
 */
export async function bookedTeamId(mentorId: string, bookingId: string): Promise<string | null> {
  if (!UUID.test(bookingId)) return null;
  const { data, error } = await createAdminClient()
    .from("mentor_bookings")
    .select("elemental_team_id")
    .eq("id", bookingId)
    .eq("mentor_id", mentorId)
    .in("status", ["pending", "confirmed"])
    .maybeSingle();
  if (error) {
    console.error(`[mentor board] booking lookup failed: ${error.code ?? "error"}`);
    return null;
  }
  const teamId = (data as { elemental_team_id: string | null } | null)?.elemental_team_id;
  return typeof teamId === "string" ? teamId : null;
}
