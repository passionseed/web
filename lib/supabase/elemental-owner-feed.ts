import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { addBangkokDays, bangkokDay } from "@/lib/elemental/core";
import {
  OWNER_FEED_WINDOW_MS,
  buildOwnerFeed,
  type FeedBooking,
  type FeedTeamInput,
  type OwnerFeed,
} from "@/lib/hackathon/elemental/owner-feed";
import type { OwnerElement } from "@/lib/hackathon/elemental/owner-link";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Reads an owner's "Your teams" feed (lib/hackathon/elemental/owner-feed.ts)
 * with the service role. Server only: the owner page and the digest script.
 *
 * It selects only the columns the privacy rule lets through, so "who",
 * "quote", Discord ids, names, contacts and schools are never even read:
 *   elemental_teams           id, hackathon_team_id, handin_at   (edition, element, not archived)
 *   hackathon_event_teams     board_name, leaderboard_hidden
 *   elemental_checkins        team_id, day                      (today and yesterday)
 *   elemental_board_edit_days team_id, day                      (rpc: a member edited the team board, today and yesterday)
 *   elemental_tester_entries  team_id, created_at, tried, changed (not removed, last 2 days)
 *   hackathon_event_handins   team_id                            (the web hand-in, when that table exists)
 *   mentor_bookings           slot_datetime, status, student_id  (this owner's, pending or confirmed)
 * A booking is matched to a team through the booking participant's email and
 * the Elemental sign-up with that contact email; the email never leaves here.
 */

const EDITION = ELEMENTAL.slug;

type Db = ReturnType<typeof createAdminClient>;

/** A missing table or column: the island or hand-in migration isn't applied yet. */
function isMissingRelation(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return ["42P01", "PGRST205", "42703"].includes(error.code ?? "") || /does not exist|could not find/i.test(error.message ?? "");
}

type TeamRow = { id: string; hackathon_team_id: string | null; handin_at: string | null };

async function loadTeams(db: Db, element: OwnerElement): Promise<TeamRow[]> {
  const { data, error } = await db
    .from("elemental_teams")
    .select("id, hackathon_team_id, handin_at")
    .eq("edition", EDITION)
    .eq("element", element)
    .neq("status", "archived")
    .order("created_at", { ascending: true })
    .range(0, 499);
  if (error) throw error;
  return (data ?? []) as TeamRow[];
}

/** Board names (and whether staff hid them) by hackathon_event_teams.id. Also read by the team evidence view. */
export async function loadBoardNames(db: Db, ids: string[]): Promise<Map<string, { name: string | null; hidden: boolean }>> {
  const out = new Map<string, { name: string | null; hidden: boolean }>();
  if (ids.length === 0) return out;
  const { data, error } = await db.from("hackathon_event_teams").select("id, board_name, leaderboard_hidden").in("id", ids);
  if (error) {
    // Without the board-name columns every team shows under its placeholder.
    if (isMissingRelation(error)) return out;
    throw error;
  }
  for (const r of (data ?? []) as { id: string; board_name: string | null; leaderboard_hidden: boolean | null }[]) {
    out.set(r.id, { name: r.board_name, hidden: Boolean(r.leaderboard_hidden) });
  }
  return out;
}

async function loadCheckins(db: Db, ids: string[], today: string): Promise<{ team_id: string; day: string }[]> {
  if (ids.length === 0) return [];
  const from = addBangkokDays(today, -1);
  const [{ data, error }, edits] = await Promise.all([
    db.from("elemental_checkins").select("team_id, day").in("team_id", ids).gte("day", from),
    loadBoardEditDays(db, from, today),
  ]);
  if (error) throw error;
  const wanted = new Set(ids);
  return [...((data ?? []) as { team_id: string; day: string }[]), ...edits.filter((e) => wanted.has(e.team_id))];
}

/**
 * Days a team member edited the team's board (elemental_board_edit_days, the
 * same rule as the nightly card). Ids and days only. A failure (the function
 * not migrated yet) leaves board edits out instead of failing the feed.
 */
async function loadBoardEditDays(db: Db, from: string, to: string): Promise<{ team_id: string; day: string }[]> {
  const { data, error } = await db.rpc("elemental_board_edit_days", { p_edition: EDITION, p_from: from, p_to: to });
  if (error) {
    console.error("[elemental owner feed] board edits failed", error.message);
    return [];
  }
  return ((data ?? []) as { team_id: string; day: string }[]).filter((r) => typeof r.team_id === "string" && typeof r.day === "string");
}

type TesterRow = { team_id: string; created_at: string; tried: string | null; changed: string | null };

async function loadTesters(db: Db, ids: string[], since: Date): Promise<TesterRow[]> {
  if (ids.length === 0) return [];
  const { data, error } = await db
    .from("elemental_tester_entries")
    .select("team_id, created_at, tried, changed")
    .in("team_id", ids)
    .is("removed_at", null)
    .gte("created_at", since.toISOString())
    .order("created_at", { ascending: false })
    .range(0, 1999);
  if (error) throw error;
  return (data ?? []) as TesterRow[];
}

/** Hackathon team ids with a web hand-in. Empty while the hand-in table doesn't exist. */
async function loadWebHandins(db: Db, hackathonIds: string[]): Promise<Set<string>> {
  if (hackathonIds.length === 0) return new Set();
  const { data, error } = await db.from("hackathon_event_handins").select("team_id").eq("event_slug", EDITION).in("team_id", hackathonIds);
  if (error) {
    if (isMissingRelation(error)) return new Set();
    throw error;
  }
  return new Set(((data ?? []) as { team_id: string | null }[]).map((r) => r.team_id).filter((id): id is string => Boolean(id)));
}

type BookingRow = { slot_datetime: string; status: string; student_id: string | null };

/** This owner's live bookings, each with the hackathon team id it was matched to (or null). */
async function loadBookings(db: Db, mentorId: string): Promise<{ booking: FeedBooking; hackathonTeamId: string | null }[]> {
  const { data, error } = await db
    .from("mentor_bookings")
    .select("slot_datetime, status, student_id")
    .eq("mentor_id", mentorId)
    .in("status", ["pending", "confirmed"]);
  if (error) throw error;
  const rows = (data ?? []) as BookingRow[];
  if (rows.length === 0) return [];

  const studentIds = [...new Set(rows.map((r) => r.student_id).filter((id): id is string => Boolean(id)))];
  const emailByStudent = new Map<string, string>();
  // contact_email is stored as typed, so the lookup asks for both spellings.
  const spellings = new Set<string>();
  if (studentIds.length > 0) {
    const { data: people, error: peopleError } = await db.from("hackathon_participants").select("id, email").in("id", studentIds);
    if (peopleError) throw peopleError;
    for (const p of (people ?? []) as { id: string; email: string | null }[]) {
      if (!p.email) continue;
      emailByStudent.set(p.id, p.email.trim().toLowerCase());
      spellings.add(p.email.trim()).add(p.email.trim().toLowerCase());
    }
  }

  const teamByEmail = new Map<string, string>();
  const emails = [...spellings];
  if (emails.length > 0) {
    const { data: regs, error: regsError } = await db
      .from("hackathon_event_registrations")
      .select("contact_email, team_id")
      .eq("event_slug", EDITION)
      .neq("status", "cancelled")
      .not("team_id", "is", null)
      .in("contact_email", emails);
    if (regsError) throw regsError;
    for (const r of (regs ?? []) as { contact_email: string; team_id: string }[]) {
      teamByEmail.set(r.contact_email.trim().toLowerCase(), r.team_id);
    }
  }

  return rows.map((r) => {
    const email = r.student_id ? emailByStudent.get(r.student_id) : undefined;
    return {
      booking: { slot: r.slot_datetime, status: r.status === "confirmed" ? "confirmed" : "pending" },
      hackathonTeamId: (email && teamByEmail.get(email)) || null,
    };
  });
}

/**
 * The feed for one element, or null when the island's tables can't be read
 * (not migrated yet, or the database is down). Bookings failing to load only
 * leaves them out.
 */
export async function loadOwnerFeed(element: OwnerElement, mentorId: string | null, now: Date = new Date()): Promise<OwnerFeed | null> {
  const db = createAdminClient();
  const today = bangkokDay(now);
  try {
    const teams = await loadTeams(db, element);
    const ids = teams.map((t) => t.id);
    const hackathonIds = teams.map((t) => t.hackathon_team_id).filter((id): id is string => Boolean(id));
    const [names, checkins, testers, webHandins, bookings] = await Promise.all([
      loadBoardNames(db, hackathonIds),
      loadCheckins(db, ids, today),
      loadTesters(db, ids, new Date(now.getTime() - OWNER_FEED_WINDOW_MS)),
      loadWebHandins(db, hackathonIds),
      mentorId
        ? loadBookings(db, mentorId).catch((error) => {
            console.error("[elemental owner feed] bookings failed", error instanceof Error ? error.message : error);
            return [];
          })
        : Promise.resolve([]),
    ]);

    const byHackathonTeam = new Map(teams.filter((t) => t.hackathon_team_id).map((t) => [t.hackathon_team_id!, t.id]));
    const bookingsByTeam = new Map<string, FeedBooking[]>();
    let unmatched = 0;
    for (const b of bookings) {
      const teamId = b.hackathonTeamId ? byHackathonTeam.get(b.hackathonTeamId) : undefined;
      if (!teamId) {
        unmatched += 1;
        continue;
      }
      bookingsByTeam.set(teamId, [...(bookingsByTeam.get(teamId) ?? []), b.booking]);
    }

    const input: FeedTeamInput[] = teams.map((t) => {
      const board = t.hackathon_team_id ? names.get(t.hackathon_team_id) : undefined;
      return {
        id: t.id,
        hackathonTeamId: t.hackathon_team_id,
        boardName: board?.name ?? null,
        boardHidden: board?.hidden ?? false,
        checkinDays: checkins.filter((c) => c.team_id === t.id).map((c) => c.day),
        testers: testers.filter((e) => e.team_id === t.id).map((e) => ({ at: e.created_at, tried: e.tried, changed: e.changed })),
        bookings: bookingsByTeam.get(t.id) ?? [],
        handedIn: Boolean(t.handin_at) || (t.hackathon_team_id ? webHandins.has(t.hackathon_team_id) : false),
      };
    });
    return buildOwnerFeed({ element, teams: input, unmatchedBookings: unmatched, now });
  } catch (error) {
    // Codes only: an error message could quote a row.
    const code = (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.name : "unknown");
    console.error("[elemental owner feed] couldn't load", { element, code });
    return null;
  }
}
