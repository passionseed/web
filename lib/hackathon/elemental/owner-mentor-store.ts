import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { b2 } from "@/lib/backblaze";
import {
  createOwnerMentorProfile,
  findMentorByEmail,
  findMentorById,
  getMentorAvailability,
  getMentorBookings,
  replaceMentorAvailability,
  setMentorAcceptingBookings,
} from "@/lib/hackathon/mentor-db";
import { ownerMentorMarkKey } from "@/lib/hackathon/mentor-slots-server";
import { loadBookingTeams } from "@/lib/supabase/elemental-mentor-door";
import type { MentorProfile } from "@/types/mentor";

import type { OwnerConfirmRecord } from "./owner-confirm";
import type { OwnerElement } from "./owner-link";
import { bookingTeamLabel } from "./mentor-door";
import { MENTOR_DATES, availabilityToCells, cellsToAvailability, type MentorCell } from "./owner-mentor";

/**
 * Links a problem owner's org to the mentor profile students book
 * (mentor_profiles). Two small files in the bucket, no database change:
 *   elemental-owners/<org>/_mentor.json        { mentorId }  org → profile
 *   elemental-owners/_mentors/<mentorId>.json  { org }       marks the profile as an owner's,
 *                                                            so its hours stay on 6 to 9 Dec
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const linkKey = (org: string) => `elemental-owners/${org}/_mentor.json`;

async function readJson(key: string): Promise<Record<string, unknown> | null> {
  const res = await fetch(b2.publicUrl(key), { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Bucket read failed: ${res.status}`);
  const data = await res.json().catch(() => null);
  return typeof data === "object" && data !== null ? (data as Record<string, unknown>) : null;
}

/** The org's mentor profile id, or null if it hasn't got one yet. */
export async function loadOwnerMentorId(org: string): Promise<string | null> {
  const data = await readJson(linkKey(org));
  return typeof data?.mentorId === "string" && UUID.test(data.mentorId) ? data.mentorId : null;
}

/** What students read under the owner's name in the booking app. */
function mentorBio(element: OwnerElement | null): string {
  const th = element ? ELEMENTAL.elements.find((e) => e.key === element)?.th : null;
  return th ? `เจ้าของโจทย์ธาตุ${th} ใน ${ELEMENTAL.edition} Hackathon` : `Mentor ใน ${ELEMENTAL.edition} Hackathon`;
}

/**
 * The email on an owner's confirmation already belongs to a mentor profile,
 * and nothing proved the owner holds that email. The team links it by hand.
 */
export class MentorEmailInUseError extends Error {
  constructor() {
    super("This email already has a mentor profile and isn't verified for this org");
    this.name = "MentorEmailInUseError";
  }
}

/**
 * The org's mentor profile, made the first time it's needed (first saved
 * mentor times, or registration as a mentor). A new one is approved straight
 * away for an org the team invited (signed owner-kit link) and waits for an
 * admin for a self-registered org.
 *
 * An existing mentor profile with the owner's email (a 1st-edition mentor) is
 * reused, approval and all, only when `emailVerified`: the owner opened a
 * link we sent to that email (registration). The confirmation form saves
 * whatever email is typed, so reusing on it alone would let anyone with an
 * owner page take over another mentor's hours and see their bookings. Then
 * it throws MentorEmailInUseError instead.
 */
export async function ensureOwnerMentor(
  org: string,
  record: OwnerConfirmRecord,
  { selfRegistered, emailVerified }: { selfRegistered: boolean; emailVerified: boolean }
): Promise<MentorProfile> {
  const linked = await loadOwnerMentorId(org);
  if (linked) {
    const profile = await findMentorById(linked);
    if (profile) return profile;
  }
  if (!record.email) throw new Error("The confirmation has no email");

  const byEmail = await findMentorByEmail(record.email);
  if (byEmail && !emailVerified) throw new MentorEmailInUseError();
  const profile =
    (byEmail ? await findMentorById(byEmail.id) : null) ??
    (await createOwnerMentorProfile({
      full_name: record.name,
      email: record.email,
      profession: record.title || "เจ้าของโจทย์",
      institution: record.credit,
      bio: mentorBio(record.element as OwnerElement | null),
      is_approved: !selfRegistered,
      org,
    }));

  // Mark first, then link: a profile is never linked without its date limit.
  await b2.putText(ownerMentorMarkKey(profile.id), JSON.stringify({ org, dates: MENTOR_DATES }));
  await b2.putText(linkKey(org), JSON.stringify({ mentorId: profile.id }));
  return profile;
}

/** Replaces the owner's open hours. Empty cells close them. */
export async function saveOwnerMentorCells(mentorId: string, cells: readonly MentorCell[]): Promise<void> {
  await replaceMentorAvailability(mentorId, cellsToAvailability(cells));
  if (cells.length > 0) await setMentorAcceptingBookings(mentorId, true);
}

/** Best effort: when an owner turns mentor off, students stop seeing their hours. */
export async function closeOwnerMentor(org: string): Promise<void> {
  try {
    const id = await loadOwnerMentorId(org);
    if (id) await replaceMentorAvailability(id, []);
  } catch (error) {
    console.error("[elemental owner] couldn't close mentor hours", { org, error: error instanceof Error ? error.message : error });
  }
}

/** A booking as the owner sees it: no student names, the team name and their note. */
export type OwnerBookingView = {
  id: string;
  slot: string;
  status: "pending" | "confirmed";
  team: string | null;
  notes: string | null;
  room: number | null;
};

export type OwnerMentorView = { mentorId: string | null; approved: boolean; cells: MentorCell[]; bookings: OwnerBookingView[] };

/** The owner's mentor state for their page. Empty (not an error) when they have no profile yet or the DB can't be read. */
export async function loadOwnerMentorView(org: string): Promise<OwnerMentorView> {
  const empty: OwnerMentorView = { mentorId: null, approved: false, cells: [], bookings: [] };
  try {
    const mentorId = await loadOwnerMentorId(org);
    if (!mentorId) return empty;
    const [profile, availability, bookings] = await Promise.all([
      findMentorById(mentorId),
      getMentorAvailability(mentorId),
      getMentorBookings(mentorId, "all"),
    ]);
    if (!profile) return empty;
    const open = bookings.filter((b) => b.status === "pending" || b.status === "confirmed");
    // Elemental teams book as a team (mentor_bookings.elemental_team_id): the owner sees the island team.
    const islandTeams = await loadBookingTeams(open.map((b) => b.id)).catch(() => new Map());
    return {
      mentorId,
      approved: profile.is_approved,
      cells: availabilityToCells(availability),
      bookings: open
        .sort((a, b) => a.slot_datetime.localeCompare(b.slot_datetime))
        .map((b) => {
          const island = islandTeams.get(b.id);
          return {
            id: b.id,
            slot: b.slot_datetime,
            status: b.status as "pending" | "confirmed",
            team: island ? bookingTeamLabel(island) : (b.group_name ?? null),
            notes: b.notes,
            room: b.discord_room,
          };
        }),
    };
  } catch (error) {
    console.error("[elemental owner] couldn't load mentor state", { org, error: error instanceof Error ? error.message : error });
    return empty;
  }
}
