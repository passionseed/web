import "server-only";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { inboxKey } from "@/lib/hackathon/elemental/demo-day-guest-email";
import { isGuestType, type GuestInput, type GuestRow } from "@/lib/hackathon/elemental/demo-day-guests";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Demo Day guest sign-ups (lib/hackathon/elemental/demo-day-guests.ts). Service role,
 * server only: the table has RLS on and no public grants. Writes come from the public
 * form's server action after validation; reads only from the admin pages after requireAdmin.
 *
 * Privacy: errors log only the Postgres error code, never a row or a field value.
 */

const TABLE = "elemental_demo_day_guests";

export class GuestsNotSetUpError extends Error {
  constructor() {
    super("elemental_demo_day_guests is not set up yet");
  }
}

function isMissingTable(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

function dbError(error: { code?: string }): Error {
  if (isMissingTable(error)) return new GuestsNotSetUpError();
  return new Error(`${TABLE}: ${error.code ?? "error"}`);
}

export type SaveGuestResult = { state: "saved" } | { state: "duplicate" } | { state: "not_set_up" };

/** Saves one sign-up. A second sign-up with the same email or the same phone is a duplicate. */
export async function saveGuestSignup(input: GuestInput): Promise<SaveGuestResult> {
  const { error } = await createAdminClient()
    .from(TABLE)
    .insert({
      event_slug: ELEMENTAL.slug,
      full_name: input.name,
      organisation: input.organisation,
      guest_type: input.guestType,
      email: input.email,
      phone: input.phone,
      companions: input.companions,
      photo_ok: input.photoOk,
      wish: input.wish,
    });
  if (!error) return { state: "saved" };
  if (error.code === "23505") return { state: "duplicate" };
  if (isMissingTable(error)) return { state: "not_set_up" };
  throw dbError(error);
}

type DbRow = {
  id: string;
  full_name: string;
  organisation: string | null;
  guest_type: string;
  email: string | null;
  phone: string | null;
  companions: string[] | null;
  photo_ok: boolean;
  wish: string | null;
  checked_in_at: string | null;
  created_at: string;
};

export function toGuestRow(row: DbRow): GuestRow {
  return {
    id: row.id,
    name: row.full_name,
    organisation: row.organisation,
    // An unknown type can't happen (CHECK), but a stray value must not break the list.
    guestType: isGuestType(row.guest_type) ? row.guest_type : "other",
    email: row.email,
    phone: row.phone,
    companions: row.companions ?? [],
    photoOk: row.photo_ok,
    wish: row.wish,
    checkedInAt: row.checked_in_at,
    createdAt: row.created_at,
  };
}

const PAGE = 500;

/**
 * Every sign-up, oldest first, read page by page: one request is capped by the API's row limit,
 * and the list and the print export must never drop a late guest. Callers must have passed requireAdmin.
 */
export async function listGuestsForAdmin(): Promise<GuestRow[]> {
  const admin = createAdminClient();
  const rows: GuestRow[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await admin
      .from(TABLE)
      .select("id, full_name, organisation, guest_type, email, phone, companions, photo_ok, wish, checked_in_at, created_at")
      .eq("event_slug", ELEMENTAL.slug)
      .order("created_at", { ascending: true })
      .order("id", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw dbError(error);
    const page = (data ?? []) as DbRow[];
    rows.push(...page.map(toGuestRow));
    if (page.length < PAGE) return rows;
  }
}

/** Ticks or unticks the day-of check-in for one sign-up. Callers must have passed requireAdmin. */
export async function setGuestCheckedIn(id: string, checkedIn: boolean): Promise<void> {
  const { error } = await createAdminClient()
    .from(TABLE)
    .update({ checked_in_at: checkedIn ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("event_slug", ELEMENTAL.slug);
  if (error) throw dbError(error);
}

/**
 * How many sign-ups deliver to the same inbox as `email` (see inboxKey), the new one included.
 * The table is small (one event's guests), so this reads the addresses and compares here.
 */
export async function countSignupsForInbox(email: string): Promise<number> {
  const key = inboxKey(email);
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .select("email")
    .eq("event_slug", ELEMENTAL.slug)
    .not("email", "is", null)
    .range(0, 4999);
  if (error) throw dbError(error);
  return (data ?? []).filter((row) => typeof row.email === "string" && inboxKey(row.email) === key).length;
}
