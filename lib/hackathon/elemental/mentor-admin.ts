import { MENTOR_DAYS } from "@/lib/elemental/core/mentor";

/**
 * The staff view of the Elemental mentor list (/admin/hackathon/elemental/mentors):
 * who is waiting for approval, and why an approved mentor still shows no
 * times to teams. Pure: shared by the page, the list and the tests.
 */

export type AdminMentor = {
  id: string;
  name: string;
  email: string;
  specialty: string;
  org: string;
  bio: string;
  photoUrl: string | null;
  /** The problem's element for a problem owner; null for a mentor with no problem. */
  element: string | null;
  approved: boolean;
  acceptingBookings: boolean;
  lineConnected: boolean;
  /** Weekly open half-hours that fall on a mentor day (6 to 9 Dec). */
  eventSlots: number;
  createdAt: string;
};

/** mentor_availability.day_of_week (0 = Monday) for each mentor day. 2026-12-06 is a Sunday, so 6. */
export const EVENT_WEEKDAYS: readonly number[] = MENTOR_DAYS.map((day) => (new Date(`${day}T12:00:00+07:00`).getUTCDay() + 6) % 7);

/** How many of a mentor's weekly rows land on a mentor day. */
export function eventSlotCount(rows: readonly { day_of_week: number }[]): number {
  return rows.filter((r) => EVENT_WEEKDAYS.includes(r.day_of_week)).length;
}

export type MentorVisibility = "visible" | "not_approved" | "paused" | "no_hours";

/** Whether teams can see this mentor's times, or the first thing in the way. */
export function mentorVisibility(m: Pick<AdminMentor, "approved" | "acceptingBookings" | "eventSlots">): MentorVisibility {
  if (!m.approved) return "not_approved";
  if (!m.acceptingBookings) return "paused";
  if (m.eventSlots === 0) return "no_hours";
  return "visible";
}

export const VISIBILITY_LABEL: Record<MentorVisibility, string> = {
  visible: "Teams can book",
  not_approved: "Waiting for approval",
  paused: "Approved, bookings paused by the mentor",
  no_hours: "Approved, no open hours on 6 to 9 Dec",
};

/** Waiting first (oldest sign-up first, so nobody waits longest unseen), then the rest by name. */
export function sortForAdmin(mentors: readonly AdminMentor[]): AdminMentor[] {
  return [...mentors].sort((a, b) => {
    if (a.approved !== b.approved) return a.approved ? 1 : -1;
    if (!a.approved) return a.createdAt.localeCompare(b.createdAt);
    return a.name.localeCompare(b.name);
  });
}
