import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { sendMentorBookingCalendarInvite } from "@/lib/hackathon/calendar";
import { sendMentorBookingNotification, sendMentorTalkReminder } from "@/lib/hackathon/line";
import { findMentorById } from "@/lib/hackathon/mentor-db";
import type { MentorBooking, MentorProfile } from "@/types/mentor";
import { createAdminClient } from "@/utils/supabase/admin";

import { bookingTeamLabel } from "./mentor-door";

/**
 * Tells mentors about Elemental team talks through the paths mentors already
 * have (no new sender): the booking calendar invite email (with its reminder
 * set to 1 hour before the talk) and, for a mentor who connected LINE, the
 * booking message and a LINE reminder 1 hour before an accepted talk.
 *
 * Each notification is claimed once in the database
 * (elemental_web_mentor_notify_claim) and marked sent or failed, so a booking
 * made in Discord (which can't send email) is picked up by the cron
 * (/api/cron/elemental-mentor-notify), and one made on the web is sent right
 * away and never twice. Logs carry ids and codes only.
 */

export type NotifyKind = "mentor_invite" | "mentor_remind";

type Claimed = {
  booking_id: string;
  mentor_id: string;
  slot: string;
  status: string;
  room: number | null;
  team_slot: number | null;
  element: string | null;
  project_name: string;
};

export type NotifyDeps = {
  claim: (kind: NotifyKind, limit: number, bookingId: string | null) => Promise<Claimed[]>;
  mark: (kind: NotifyKind, bookingId: string, sent: boolean) => Promise<void>;
  mentor: (id: string) => Promise<MentorProfile | null>;
  invite: (mentor: MentorProfile, booking: MentorBooking, team: string) => Promise<boolean>;
  line: (mentor: MentorProfile, booking: MentorBooking, team: string) => Promise<void>;
  remind: (mentor: MentorProfile, talk: { slot_datetime: string; discord_room: number | null; team: string }) => Promise<boolean>;
};

const db = () => createAdminClient();

export const notifyDeps: NotifyDeps = {
  async claim(kind, limit, bookingId) {
    const { data, error } = await db().rpc("elemental_web_mentor_notify_claim", {
      p_kind: kind,
      p_limit: limit,
      p_booking_id: bookingId,
    });
    if (error) throw new Error(`elemental_web_mentor_notify_claim: ${error.code ?? "error"}`);
    return (data ?? []) as Claimed[];
  },
  async mark(kind, bookingId, sent) {
    const { error } = await db().rpc("elemental_web_mentor_notify_mark", { p_kind: kind, p_booking_id: bookingId, p_sent: sent });
    if (error) console.error(`[mentor notify] not marked: ${error.code ?? "error"}`);
  },
  mentor: findMentorById,
  invite: (mentor, booking, team) =>
    sendMentorBookingCalendarInvite(mentor, booking, team, undefined, { name: `${ELEMENTAL.edition} Hackathon`, alarmMinutes: 60 }),
  line: (mentor, booking, team) => sendMentorBookingNotification(mentor, booking, team),
  remind: (mentor, talk) => sendMentorTalkReminder(mentor, talk),
};

/** A MentorBooking for the senders, from a claimed row. No student, no notes. */
function asBooking(row: Claimed): MentorBooking {
  return {
    id: row.booking_id,
    mentor_id: row.mentor_id,
    student_id: null,
    slot_datetime: new Date(row.slot).toISOString(),
    duration_minutes: 30,
    status: row.status === "confirmed" ? "confirmed" : "pending",
    notes: null,
    discord_room: row.room,
    created_at: new Date().toISOString(),
    cancellation_reason: null,
  };
}

const teamOf = (row: Claimed) => bookingTeamLabel({ slot: row.team_slot, element: row.element, projectName: row.project_name ?? "" });

/**
 * Sends due notifications of one kind (or only bookingId's). A mentor with
 * no way to be reached by this kind is marked sent (nothing to retry); a send
 * that throws or that the email service refused is marked failed and retried
 * by the next run. Returns how many went out.
 */
export async function sendMentorNotifications(
  kind: NotifyKind,
  { bookingId = null, limit = 20 }: { bookingId?: string | null; limit?: number } = {},
  deps: NotifyDeps = notifyDeps
): Promise<{ claimed: number; sent: number; failed: number }> {
  const rows = await deps.claim(kind, limit, bookingId);
  let sent = 0;
  let failed = 0;
  for (const row of rows) {
    let ok = false;
    try {
      const mentor = await deps.mentor(row.mentor_id);
      if (!mentor) {
        ok = true; // the profile is gone: nothing to send
      } else if (kind === "mentor_invite") {
        const booking = asBooking(row);
        const team = teamOf(row);
        // LINE first (best effort, only if connected), then the invite the mentor's calendar reminds them with.
        await deps.line(mentor, booking, team).catch((error) =>
          console.error(`[mentor notify] LINE failed: ${error instanceof Error ? error.name : "error"}`)
        );
        ok = await deps.invite(mentor, booking, team);
        if (!ok && (!mentor.email || !mentor.email.includes("@"))) ok = true; // no email to send to: not retried
      } else {
        await deps.remind(mentor, { slot_datetime: new Date(row.slot).toISOString(), discord_room: row.room, team: teamOf(row) });
        ok = true;
      }
    } catch (error) {
      console.error(`[mentor notify] ${kind} failed for ${row.booking_id}: ${error instanceof Error ? error.name : "error"}`);
      ok = false;
    }
    await deps.mark(kind, row.booking_id, ok);
    if (ok) sent += 1;
    else failed += 1;
  }
  return { claimed: rows.length, sent, failed };
}
