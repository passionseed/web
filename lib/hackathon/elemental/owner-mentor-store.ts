import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { b2 } from "@/lib/backblaze";
import {
  createOwnerMentorProfile,
  findMentorByEmail,
  findMentorById,
  replaceMentorAvailability,
  setMentorAcceptingBookings,
} from "@/lib/hackathon/mentor-db";
import { ownerMentorMarkKey } from "@/lib/hackathon/mentor-slots-server";
import type { MentorProfile } from "@/types/mentor";

import type { OwnerConfirmRecord } from "./owner-confirm";
import type { OwnerElement } from "./owner-link";
import { MENTOR_DATES, cellsToAvailability, qaSessionCell, type MentorCell } from "./owner-mentor";
import { deleteOwnerQa, loadOwnerQa } from "./owner-qa-store";
import { ownerUploadsAllowed } from "./owner-register-store";

/**
 * Owners no longer get a mentor profile (2026-12-01: one group Q&A each,
 * owner-qa.ts). The profile code below stays for its tests and in case an
 * old link exists; nothing on the owner page calls ensureOwnerMentor or
 * saveOwnerMentorCells any more.
 *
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

/**
 * Best effort: when an owner turns mentor off, their group Q&A session (and
 * its staff fields) is deleted, so students and the bot stop seeing it.
 * Owners have had no bookable hours since 2026-12-01 (owner-qa.ts).
 */
export async function closeOwnerMentor(org: string): Promise<void> {
  try {
    await deleteOwnerQa(org);
  } catch (error) {
    console.error("[elemental owner] couldn't delete the Q&A session", { org, error: error instanceof Error ? error.message : error });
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

/**
 * The owner's mentor item for their page, now their group Q&A (owner-qa.ts).
 * The shape is the one OwnerHome and the owner kit already read, so they
 * keep working unchanged:
 * - cells: the picked session as one qaSessionCell ("2026-12-06T14:30/60"),
 *   or empty; mentorCellsSummary turns it into "Q&A อา. 6 ธ.ค. 14:30 ถึง 15:30";
 * - mentorId: the org when it has a session (there is no mentor profile any
 *   more), so "waiting for staff" follows `approved`;
 * - approved: false only for a self-registered org staff haven't approved
 *   (students don't see its session until then);
 * - bookings: always empty, nobody books an owner.
 * Empty (not an error) when the bucket can't be read.
 */
export async function loadOwnerMentorView(org: string): Promise<OwnerMentorView> {
  try {
    const [qa, approved] = await Promise.all([loadOwnerQa(org), ownerUploadsAllowed(org).catch(() => false)]);
    if (!qa) return { mentorId: null, approved, cells: [], bookings: [] };
    return { mentorId: org, approved, cells: [qaSessionCell(qa)], bookings: [] };
  } catch (error) {
    console.error("[elemental owner] couldn't load the Q&A session", { org, error: error instanceof Error ? error.message : error });
    return { mentorId: null, approved: false, cells: [], bookings: [] };
  }
}
