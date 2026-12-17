import { parseMentorDoor, type MentorDoor } from "@/lib/elemental/core/mentor";
import { AUTO_CANCEL_REASON, UNANSWERED_CUTOFF_MINUTES, mentorLinks, type MentorLink } from "@/lib/hackathon/elemental/mentor-door";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * The web side of the Elemental mentor door
 * (supabase/migrations/20261201233000_elemental_mentor_door.sql). Server
 * only: every function here is service_role only, and each takes the
 * signed-in account's id, never a team id from the browser, so a student can
 * only see and book for their own team.
 */

/** Who is asking: ok, or why there's no door (no sign-up on this account, not paid, no island team yet). */
export type MentorDoorState = "ok" | "no_signup" | "not_paid" | "no_team";

export type MentorDoorResult = { state: Exclude<MentorDoorState, "ok"> } | { state: "ok"; door: MentorDoor };

const STATES: readonly string[] = ["no_signup", "not_paid", "no_team"];

/** The door for a signed-in account. Throws on a database error, including before the migration is applied. */
export async function loadMentorDoor(userId: string): Promise<MentorDoorResult> {
  const { data, error } = await createAdminClient().rpc("elemental_web_mentor_door", { p_user_id: userId });
  if (error) throw new Error(`elemental_web_mentor_door: ${error.code ?? "error"}`);
  const raw = (data ?? {}) as { state?: unknown };
  if (raw.state !== "ok") {
    return { state: (STATES.includes(String(raw.state)) ? raw.state : "no_team") as Exclude<MentorDoorState, "ok"> };
  }
  const door = parseMentorDoor(raw);
  return door ? { state: "ok", door } : { state: "no_team" };
}

/**
 * The account's paid sign-up, for naming the missing step when the door says
 * no_team (noTeamStep): whether Discord is connected and whether it is on a
 * web team. null when it can't be read; never throws, the page then keeps the
 * general line.
 */
export async function loadNoTeamSignup(userId: string, eventSlug: string): Promise<{ discordConnected: boolean; onWebTeam: boolean } | null> {
  try {
    const { data, error } = await createAdminClient()
      .from("hackathon_event_registrations")
      .select("discord_user_id, team_id")
      .eq("user_id", userId)
      .eq("event_slug", eventSlug)
      .eq("status", "paid")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    return { discordConnected: Boolean(data.discord_user_id), onWebTeam: Boolean(data.team_id) };
  } catch {
    return null;
  }
}

export type BookedTalk = { bookingId: string; mentorId: string; mentorName: string; slot: string; already: boolean };

/** A refusal the SQL raised on purpose ('el:<code>'), or a database failure. */
export class MentorBookError extends Error {
  constructor(public readonly code: string) {
    super(`mentor book: ${code}`);
    this.name = "MentorBookError";
  }
}

const RAISED = /^el:([a-z_]+)$/;

/** Books a slot for the account's team. Throws MentorBookError with the SQL's code, or "failed". */
export async function bookMentorTalk(userId: string, mentorId: string, slot: string): Promise<BookedTalk> {
  const { data, error } = await createAdminClient().rpc("elemental_web_mentor_book", {
    p_user_id: userId,
    p_mentor_id: mentorId,
    p_slot: slot,
  });
  if (error) {
    const code = RAISED.exec(error.message ?? "")?.[1];
    if (!code) console.error(`[mentor door] book failed: ${error.code ?? "error"}`);
    throw new MentorBookError(code ?? "failed");
  }
  const row = (data ?? {}) as Record<string, unknown>;
  if (typeof row.booking_id !== "string") throw new MentorBookError("failed");
  return {
    bookingId: row.booking_id,
    mentorId: String(row.mentor_id ?? mentorId),
    mentorName: String(row.mentor_name ?? ""),
    slot: typeof row.slot === "string" ? new Date(row.slot).toISOString() : slot,
    already: row.already === true,
  };
}

/**
 * Cancels every island team's talk the mentor has still not answered
 * UNANSWERED_CUTOFF_MINUTES before it starts (and any older one left
 * unanswered). The slot reopens and the team may book again; the bot tells the
 * team in its channel that the mentor could not make that time
 * (elemental__mentor_updates, kind 'no'), which is true here.
 *
 * Runs from the 10-minute cron, and again wherever a team or a mentor is about
 * to read or answer bookings, so nobody acts on a talk that is already too
 * late. Returns how many were cancelled; never throws.
 */
export async function expireUnansweredTalks(now = new Date()): Promise<number> {
  try {
    const cutoff = new Date(now.getTime() + UNANSWERED_CUTOFF_MINUTES * 60_000).toISOString();
    const { data, error } = await createAdminClient()
      .from("mentor_bookings")
      .update({ status: "cancelled", discord_room: null, cancellation_reason: AUTO_CANCEL_REASON })
      .eq("status", "pending")
      .not("elemental_team_id", "is", null)
      .lte("slot_datetime", cutoff)
      .select("id");
    if (error) {
      console.error(`[mentor door] unanswered talks not cancelled: ${error.code ?? "error"}`);
      return 0;
    }
    return (data ?? []).length;
  } catch {
    console.error("[mentor door] unanswered talks not cancelled: error");
    return 0;
  }
}

/** What the mentor reads as the reason when a team cancels its own talk. */
export const TEAM_CANCEL_REASON = "ทีมยกเลิกนัดนี้เอง";

export type CancelledTalk =
  | { status: "cancelled"; mentorId: string; mentorName: string; slot: string; wasConfirmed: boolean; teamLabel: string }
  /** Not one of this account's team's talks that are still coming (or already cancelled). */
  | { status: "not_found" }
  /** The talk's start time has passed: too late to cancel. */
  | { status: "started" }
  | { status: "failed" };

/**
 * A team cancels one of its own talks before it starts. The team comes from
 * the signed-in account (the door), never from the request, and the booking
 * must be on that door: a student can't cancel another team's talk. The slot
 * goes back to the mentor's open times.
 *
 * The bot posts "the mentor can't make it" for any cancelled talk
 * (elemental__mentor_updates, kind 'no'). That would be untrue here, so the
 * post is recorded as already sent before the booking is cancelled.
 */
export async function cancelTeamTalk(userId: string, bookingId: string, teamLabel: (team: MentorDoor["team"]) => string, now = new Date()): Promise<CancelledTalk> {
  let door: MentorDoorResult;
  try {
    door = await loadMentorDoor(userId);
  } catch {
    return { status: "failed" };
  }
  if (door.state !== "ok") return { status: "not_found" };
  const talk = door.door.bookings.find((b) => b.bookingId === bookingId);
  if (!talk) return { status: "not_found" };
  if (new Date(talk.slot).getTime() <= now.getTime()) return { status: "started" };

  const db = createAdminClient();
  const teamId = door.door.team.teamId;
  const { data: team } = await db.from("elemental_teams").select("edition").eq("id", teamId).maybeSingle();
  const edition = (team as { edition?: string } | null)?.edition ?? null;
  const post = { edition, kind: "mentor_no", key: bookingId };
  if (edition) {
    const { error } = await db.from("elemental_posts").upsert({ ...post, status: "sent", sent_at: now.toISOString() }, { onConflict: "edition,kind,key", ignoreDuplicates: true });
    if (error) console.error(`[mentor door] cancel post not muted: ${error.code ?? "error"}`);
  }

  const { data, error } = await db
    .from("mentor_bookings")
    .update({ status: "cancelled", discord_room: null, cancellation_reason: TEAM_CANCEL_REASON })
    .eq("id", bookingId)
    .eq("elemental_team_id", teamId)
    .in("status", ["pending", "confirmed"])
    .select("id");
  if (error || (data ?? []).length === 0) {
    // Nothing was cancelled: take the mute back, so a later decline by the mentor is still announced.
    if (edition) await db.from("elemental_posts").delete().eq("edition", edition).eq("kind", post.kind).eq("key", bookingId);
    if (error) console.error(`[mentor door] team cancel failed: ${error.code ?? "error"}`);
    return { status: error ? "failed" : "not_found" };
  }
  return { status: "cancelled", mentorId: talk.mentorId, mentorName: talk.mentorName, slot: talk.slot, wasConfirmed: talk.status === "confirmed", teamLabel: teamLabel(door.door.team) };
}

/** The LINE id of a mentor who connected LINE, to tell them a team cancelled. null when they did not, or on any error. */
export async function mentorLineId(mentorId: string): Promise<string | null> {
  try {
    const { data } = await createAdminClient().from("mentor_profiles").select("line_user_id").eq("id", mentorId).maybeSingle();
    const id = (data as { line_user_id?: string | null } | null)?.line_user_id;
    return typeof id === "string" && id ? id : null;
  } catch {
    return null;
  }
}

/**
 * Puts a mentor profile on the edition's mentor list with their problem's
 * element (NULL for a mentor with no problem). Called when an owner saves
 * mentor times, so the list follows the owner page. Best effort: logs and
 * returns false (for example before the migration is applied).
 */
export async function listElementalMentor(mentorId: string, element: string | null, edition = "elemental-2026"): Promise<boolean> {
  try {
    const { error } = await createAdminClient()
      .from("elemental_mentors")
      .upsert({ edition, mentor_id: mentorId, element, updated_at: new Date().toISOString() }, { onConflict: "edition,mentor_id" });
    if (error) throw new Error(error.code ?? "error");
    return true;
  } catch (error) {
    console.error(`[mentor door] mentor list not updated: ${error instanceof Error ? error.message : "error"}`);
    return false;
  }
}

/**
 * Puts a university-level mentor (no problem, no element) on the edition's
 * mentor list, leaving a row that's already there alone, so an owner keeps
 * their element. Called when a mentor signs up, saves open hours, or is
 * approved. Best effort like listElementalMentor.
 */
export async function ensureElementalMentor(mentorId: string, edition = "elemental-2026"): Promise<boolean> {
  try {
    const { error } = await createAdminClient()
      .from("elemental_mentors")
      .upsert({ edition, mentor_id: mentorId, element: null }, { onConflict: "edition,mentor_id", ignoreDuplicates: true });
    if (error) throw new Error(error.code ?? "error");
    return true;
  } catch (error) {
    console.error(`[mentor door] mentor not listed: ${error instanceof Error ? error.message : "error"}`);
    return false;
  }
}

/**
 * Saves what the team wants to talk about on a booking just made (the mentor
 * reads it on their bookings). Only fills an empty note, so a repeat never
 * overwrites one. Never throws: the booking stands without it.
 */
export async function saveBookingTopic(bookingId: string, topic: string): Promise<boolean> {
  try {
    const { error } = await createAdminClient().from("mentor_bookings").update({ notes: topic }).eq("id", bookingId).is("notes", null);
    if (error) console.error(`[mentor door] topic not saved: ${error.code ?? "error"}`);
    return !error;
  } catch {
    console.error("[mentor door] topic not saved: error");
    return false;
  }
}

/** What a team sees about a mentor beyond name, specialty and university: photo, short bio, profile links, and how booked they are. */
export type MentorCard = { nickname: string; photoUrl: string | null; bio: string; links: MentorLink[]; booked: number };

/**
 * Photos, bios, links and booked counts for the mentors on the door, approved
 * ones only. The booked count is every team's upcoming pending or confirmed
 * talk with the mentor: a number, never which team. Empty on any error: the
 * list still works without them.
 */
export async function loadMentorCards(mentorIds: string[], now = new Date()): Promise<Map<string, MentorCard>> {
  const out = new Map<string, MentorCard>();
  if (mentorIds.length === 0) return out;
  const db = createAdminClient();
  const [profiles, bookings] = await Promise.all([
    db.from("mentor_profiles").select("id, nickname, photo_url, bio, instagram_url, linkedin_url, website_url").in("id", mentorIds).eq("is_approved", true),
    db
      .from("mentor_bookings")
      .select("mentor_id")
      .in("mentor_id", mentorIds)
      .in("status", ["pending", "confirmed"])
      .gt("slot_datetime", now.toISOString())
      .limit(5000),
  ]);
  if (profiles.error) return out;
  const booked = new Map<string, number>();
  for (const b of (bookings.error ? [] : (bookings.data ?? [])) as { mentor_id: string }[]) booked.set(b.mentor_id, (booked.get(b.mentor_id) ?? 0) + 1);
  type Row = { id: string; nickname: string | null; photo_url: string | null; bio: string | null; instagram_url: string | null; linkedin_url: string | null; website_url: string | null };
  for (const row of (profiles.data ?? []) as Row[]) {
    const photo = typeof row.photo_url === "string" && row.photo_url.startsWith("https://") ? row.photo_url : null;
    out.set(row.id, { nickname: (row.nickname ?? "").trim(), photoUrl: photo, bio: (row.bio ?? "").trim(), links: mentorLinks(row), booked: booked.get(row.id) ?? 0 });
  }
  return out;
}

/** The island team behind an Elemental booking, as the mentor sees it: plot, element and project name. No people. */
export type BookingTeam = { slot: number | null; element: string | null; projectName: string };

/** Island teams by booking id, for the owner page's list. Empty on any error. */
export async function loadBookingTeams(bookingIds: string[]): Promise<Map<string, BookingTeam>> {
  const out = new Map<string, BookingTeam>();
  if (bookingIds.length === 0) return out;
  const { data, error } = await createAdminClient()
    .from("mentor_bookings")
    .select("id, elemental_teams(slot, element, project_name)")
    .in("id", bookingIds)
    .not("elemental_team_id", "is", null);
  if (error) {
    // Before the migration there is no elemental_team_id: nothing to add.
    return out;
  }
  for (const row of (data ?? []) as unknown as { id: string; elemental_teams: { slot: number | null; element: string | null; project_name: string } | null }[]) {
    const t = row.elemental_teams;
    if (t) out.set(row.id, { slot: t.slot, element: t.element, projectName: t.project_name });
  }
  return out;
}
