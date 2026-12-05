import type { SupabaseClient } from "@supabase/supabase-js";

import { b2 } from "@/lib/backblaze";
import { MENTOR_DATES } from "@/lib/hackathon/elemental/owner-mentor";

import { nextBangkokDates, openMentorSlots } from "./mentor-slots";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Marks a mentor profile as an Elemental problem owner's. Its body says which org. */
export const ownerMentorMarkKey = (mentorId: string) => {
  if (!UUID.test(mentorId)) throw new Error("Bad mentor id");
  return `elemental-owners/_mentors/${mentorId}.json`;
};

/**
 * The only dates students may book this mentor on, or null for an ordinary
 * mentor (next 14 days, as before). Problem owners picked hours on 6 to 9 Dec
 * only. If the bucket can't be read we can't tell, so we answer with the
 * owner dates: an ordinary mentor briefly offers fewer days, but an owner's
 * weekly hours never leak into later weeks.
 */
export async function ownerMentorDates(mentorId: string): Promise<readonly string[] | null> {
  if (!UUID.test(mentorId)) return null;
  try {
    const res = await fetch(b2.publicUrl(ownerMentorMarkKey(mentorId)), { cache: "no-store" });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Owner mentor lookup failed: ${res.status}`);
    return MENTOR_DATES;
  } catch (error) {
    console.error("[mentor slots] owner check failed; using owner dates", error instanceof Error ? error.message : error);
    return MENTOR_DATES;
  }
}

/** The day after the last date, Bangkok midnight, for the bookings query. */
function endOf(dates: readonly string[]): Date {
  const last = dates[dates.length - 1];
  const [y, m, d] = last.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1) - 7 * 60 * 60 * 1000);
}

/**
 * A mentor's open 30-minute starts: their weekly hours on the given dates
 * (default: the next 14 days), minus pending and confirmed bookings.
 */
export async function loadOpenSlots(
  client: SupabaseClient,
  mentorId: string,
  now: Date,
  dates: readonly string[] = nextBangkokDates(now, 14)
): Promise<string[]> {
  const { data: availability, error: availError } = await client
    .from("mentor_availability")
    .select("day_of_week, hour, minute")
    .eq("mentor_id", mentorId);
  if (availError) throw availError;
  if (!availability || availability.length === 0 || dates.length === 0) return [];

  const { data: bookings, error: bookingError } = await client
    .from("mentor_bookings")
    .select("slot_datetime")
    .eq("mentor_id", mentorId)
    .in("status", ["pending", "confirmed"])
    .gte("slot_datetime", now.toISOString())
    .lte("slot_datetime", endOf(dates).toISOString());
  if (bookingError) throw bookingError;

  return openMentorSlots({
    availability,
    booked: (bookings ?? []).map((b: { slot_datetime: string }) => b.slot_datetime),
    now,
    dates,
  });
}
