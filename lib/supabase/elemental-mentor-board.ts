import "server-only";

import { boardSnapshot } from "@/lib/hackathon/elemental/mentor-board-view";
import { createAdminClient } from "@/utils/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One of a mentor's live bookings by an island team: what the brief page shows about the talk itself. */
export type BookedTalk = { teamId: string; slot: string; minutes: number; status: "pending" | "confirmed"; topic: string | null; room: number | null };

/**
 * One of this mentor's bookings by an island team, or null. A web mentor may
 * read a team's board only through a booking that team made with them and
 * that is not cancelled: never by team id, and never another mentor's booking.
 */
export async function bookedTalk(mentorId: string, bookingId: string): Promise<BookedTalk | null> {
  if (!UUID.test(bookingId)) return null;
  const { data, error } = await createAdminClient()
    .from("mentor_bookings")
    .select("elemental_team_id, slot_datetime, duration_minutes, status, notes, discord_room")
    .eq("id", bookingId)
    .eq("mentor_id", mentorId)
    .in("status", ["pending", "confirmed"])
    .maybeSingle();
  if (error) {
    console.error(`[mentor board] booking lookup failed: ${error.code ?? "error"}`);
    return null;
  }
  const row = data as { elemental_team_id: string | null; slot_datetime: string; duration_minutes: number | null; status: string; notes: string | null; discord_room: number | null } | null;
  if (!row || typeof row.elemental_team_id !== "string") return null;
  return {
    teamId: row.elemental_team_id,
    slot: row.slot_datetime,
    minutes: row.duration_minutes ?? 30,
    status: row.status === "confirmed" ? "confirmed" : "pending",
    topic: row.notes?.trim() || null,
    room: typeof row.discord_room === "number" ? row.discord_room : null,
  };
}

/** The island team behind one of this mentor's live bookings, or null. */
export async function bookedTeamId(mentorId: string, bookingId: string): Promise<string | null> {
  return (await bookedTalk(mentorId, bookingId))?.teamId ?? null;
}

/** The whiteboard of an island team (one board per team), or null when the bot has not made it yet. */
export async function teamBoardId(edition: string, teamId: string): Promise<string | null> {
  const { data, error } = await createAdminClient().from("elemental_boards").select("board_id").eq("edition", edition).eq("team_id", teamId).limit(1).maybeSingle();
  if (error) {
    console.error(`[mentor board] board lookup failed: ${error.code ?? "error"}`);
    return null;
  }
  const id = (data as { board_id: string | null } | null)?.board_id;
  return typeof id === "string" ? id : null;
}

/** The board of the team behind one of this mentor's live bookings. Every reader of the board goes through this. */
export async function bookedBoardId(mentorId: string, bookingId: string, edition: string): Promise<string | null> {
  const teamId = await bookedTeamId(mentorId, bookingId);
  return teamId ? teamBoardId(edition, teamId) : null;
}

/** What is on a board now, ready to draw view-only (boardSnapshot). Empty when it cannot be read. */
export async function loadBoardSnapshot(boardId: string): Promise<Record<string, unknown>[]> {
  const { data, error } = await createAdminClient().from("whiteboards").select("elements").eq("id", boardId).maybeSingle();
  if (error) {
    console.error(`[mentor board] board read failed: ${error.code ?? "error"}`);
    return [];
  }
  return boardSnapshot((data as { elements: unknown } | null)?.elements);
}
