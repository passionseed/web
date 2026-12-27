import "server-only";

import { calendarEvent, connectedState, eventIdFor, fingerprint, planSync, type CalendarState, type SyncedMap } from "@/lib/hackathon/elemental/mentor-calendar-sync";
import { createCalendar, deleteEvent, freshAccessToken, googleConfig, openToken, putEvent, revokeToken, sealToken, type GoogleConfig } from "@/lib/hackathon/google-calendar-api";
import { getMentorBookings } from "@/lib/hackathon/mentor-db";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * A mentor's Google Calendar connection: the stored (encrypted) token, and the
 * sync that makes their Google calendar match the accepted talks on
 * /hackathon/mentor/dashboard. Only ever called for the signed-in mentor's
 * own id, or by the server right after one of their bookings changed.
 */

const TABLE = "mentor_google_calendar";
const DASHBOARD_URL = "https://www.passionseed.org/hackathon/mentor/dashboard";

type Row = { refresh_token_enc: string; calendar_id: string | null; synced: SyncedMap };

export type SyncOutcome =
  /** Everything was written. */
  | { status: "ok"; state: CalendarState }
  /** Some talks could not be written; the state says which are still out. */
  | { status: "partial"; state: CalendarState }
  | { status: "not_connected"; state: CalendarState }
  | { status: "failed"; state: CalendarState };

async function loadRow(mentorId: string): Promise<Row | null> {
  const { data, error } = await createAdminClient().from(TABLE).select("refresh_token_enc, calendar_id, synced").eq("mentor_id", mentorId).maybeSingle();
  if (error) {
    console.error(`[mentor calendar] connection lookup failed: ${error.code ?? "error"}`);
    return null;
  }
  const row = data as { refresh_token_enc: string; calendar_id: string | null; synced: unknown } | null;
  if (!row) return null;
  const synced = row.synced && typeof row.synced === "object" && !Array.isArray(row.synced) ? (row.synced as SyncedMap) : {};
  return { refresh_token_enc: row.refresh_token_enc, calendar_id: row.calendar_id, synced };
}

async function dropRow(mentorId: string): Promise<void> {
  const { error } = await createAdminClient().from(TABLE).delete().eq("mentor_id", mentorId);
  if (error) console.error(`[mentor calendar] disconnect failed: ${error.code ?? "error"}`);
}

/**
 * Stores a new connection. A mentor who connects again keeps their calendar
 * and its record; if they picked another Google account, the next sync finds
 * the old calendar missing and starts a new one.
 */
export async function saveConnection(config: GoogleConfig, mentorId: string, refreshToken: string): Promise<boolean> {
  const db = createAdminClient();
  const sealed = sealToken(config, refreshToken);
  const { data: existing } = await db.from(TABLE).select("mentor_id").eq("mentor_id", mentorId).maybeSingle();
  const { error } = existing
    ? await db.from(TABLE).update({ refresh_token_enc: sealed, connected_at: new Date().toISOString() }).eq("mentor_id", mentorId)
    : await db.from(TABLE).insert({ mentor_id: mentorId, refresh_token_enc: sealed });
  if (error) console.error(`[mentor calendar] saving the connection failed: ${error.code ?? "error"}`);
  return !error;
}

/** What the dashboard shows: connected or not, and what a sync would do right now. */
export async function calendarState(mentorId: string): Promise<CalendarState> {
  if (!googleConfig()) return { configured: false };
  const row = await loadRow(mentorId);
  if (!row) return { configured: true, connected: false };
  return connectedState(planSync(await getMentorBookings(mentorId, "all"), row.synced));
}

/**
 * Makes the mentor's Google calendar match their accepted talks: adds the ones
 * not there yet, rewrites the changed ones, deletes the cancelled ones. Safe
 * to run twice: each booking is always the same Google event.
 */
export async function syncMentorCalendar(mentorId: string): Promise<SyncOutcome> {
  const config = googleConfig();
  if (!config) return { status: "not_connected", state: { configured: false } };
  const row = await loadRow(mentorId);
  const gone: SyncOutcome = { status: "not_connected", state: { configured: true, connected: false } };
  if (!row) return gone;

  const bookings = await getMentorBookings(mentorId, "all");
  const stateOf = (synced: SyncedMap) => connectedState(planSync(bookings, synced));

  const refreshToken = openToken(config, row.refresh_token_enc);
  if (!refreshToken) {
    await dropRow(mentorId);
    return gone;
  }
  const access = await freshAccessToken(config, refreshToken);
  if (access === "revoked") {
    await dropRow(mentorId);
    return gone;
  }
  if (access === "failed") return { status: "failed", state: stateOf(row.synced) };

  let calendarId = row.calendar_id ?? (await createCalendar(access.accessToken));
  if (!calendarId) return { status: "failed", state: stateOf(row.synced) };
  let synced: SyncedMap = { ...row.synced };
  let failures = 0;

  // Second pass only when the calendar turned out to be deleted: start a new one from nothing.
  for (let pass = 0; pass < 2; pass++) {
    const plan = planSync(bookings, synced);
    let calendarGone = false;
    failures = 0;

    for (const id of plan.remove) {
      if ((await deleteEvent(access.accessToken, calendarId, eventIdFor(id))) === "ok") delete synced[id];
      else failures++;
    }
    for (const booking of [...plan.add, ...plan.update]) {
      const result = await putEvent(access.accessToken, calendarId, calendarEvent(booking, DASHBOARD_URL));
      if (result === "ok") synced[booking.id] = fingerprint(booking);
      else if (result === "calendar_gone") {
        calendarGone = true;
        break;
      } else failures++;
    }

    if (!calendarGone) break;
    const fresh = pass === 0 ? await createCalendar(access.accessToken) : null;
    if (!fresh) {
      failures++;
      break;
    }
    calendarId = fresh;
    synced = {};
  }

  const { error } = await createAdminClient().from(TABLE).update({ calendar_id: calendarId, synced, last_synced_at: new Date().toISOString() }).eq("mentor_id", mentorId);
  if (error) {
    console.error(`[mentor calendar] saving the sync record failed: ${error.code ?? "error"}`);
    return { status: "failed", state: stateOf(row.synced) };
  }
  if (failures > 0) console.error(`[mentor calendar] ${failures} event write(s) failed`);
  return { status: failures > 0 ? "partial" : "ok", state: stateOf(synced) };
}

/**
 * For the places a booking changes on the server (a mentor accepts or
 * cancels): bring a connected mentor's calendar up to date, and never let a
 * Google problem break the booking itself.
 */
export async function syncMentorCalendarQuietly(mentorId: string): Promise<void> {
  try {
    if (googleConfig()) await syncMentorCalendar(mentorId);
  } catch (err) {
    console.error(`[mentor calendar] background sync failed: ${err instanceof Error ? err.name : "error"}`);
  }
}

/** Ends the connection: Google forgets the token and the row goes. Events already written stay in the mentor's calendar. */
export async function disconnectCalendar(mentorId: string): Promise<void> {
  const config = googleConfig();
  const row = await loadRow(mentorId);
  if (!row) return;
  const token = config ? openToken(config, row.refresh_token_enc) : null;
  if (token) await revokeToken(token);
  await dropRow(mentorId);
}
