import type { SupabaseClient } from "@supabase/supabase-js";

import type { ShiftHighInterest } from "@/lib/shift/highInterest";
import {
  RFW_APPS,
  RFW_STATUSES,
  sourceLabel,
  type RfwApp,
  type RfwSignup,
  type RfwStatus,
} from "@/lib/shift/rfwFunnel";

/**
 * Server-only reads and writes for shift_high_interest. Callers pass the
 * service-role client: the table has RLS on and no policies.
 */

export interface ShiftHighInterestRow {
  id: string;
  full_name: string;
  team_name: string;
  phone: string;
  line_id: string;
  reason: string;
  created_at: string;
  /** From 20261214120000_shift_high_interest_journey.sql; absent before it's applied. */
  form_name?: string | null;
  utm_source?: string | null;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  utm_content?: string | null;
  referrer_host?: string | null;
  in_app?: string | null;
  landing_path?: string | null;
  first_utm_source?: string | null;
  first_referrer_host?: string | null;
  first_seen_at?: string | null;
  status?: RfwStatus;
  paid_at?: string | null;
}

const UNIQUE_VIOLATION = "23505";
/** The journey columns aren't there yet (migration not applied). */
const MISSING_COLUMN = new Set(["PGRST204", "42703"]);

const BASE_COLUMNS = "id, full_name, team_name, phone, line_id, reason, created_at";
const JOURNEY_COLUMNS = `${BASE_COLUMNS}, form_name, utm_source, utm_medium, utm_campaign, utm_content, referrer_host, in_app, landing_path, first_utm_source, first_referrer_host, first_seen_at, status, paid_at`;

/** The attribution columns for one sign-up; empty when the form sent none. */
export function attributionColumns(interest: ShiftHighInterest): Record<string, string> {
  const { first, last } = interest.attribution ?? {};
  const columns: Record<string, string | undefined> = {
    form_name: interest.form,
    utm_source: last?.source,
    utm_medium: last?.medium,
    utm_campaign: last?.campaign,
    utm_content: last?.content,
    utm_term: last?.term,
    referrer_host: last?.ref,
    in_app: last?.app ?? first?.app,
    landing_path: last?.landing,
    first_utm_source: first?.source,
    first_utm_medium: first?.medium,
    first_utm_campaign: first?.campaign,
    first_referrer_host: first?.ref,
    first_seen_at: first?.at,
  };
  return Object.fromEntries(Object.entries(columns).filter(([, v]) => v !== undefined)) as Record<string, string>;
}

/**
 * One row per submission. The form sends its own id, so the same submission
 * arriving twice (double tap, retry on a weak connection) stays one row.
 * Before the journey migration is applied, it saves the answers without the
 * attribution rather than failing.
 */
export async function saveShiftHighInterest(
  supabase: SupabaseClient,
  interest: ShiftHighInterest,
): Promise<void> {
  const answers = {
    ...(interest.id ? { id: interest.id } : {}),
    full_name: interest.fullName,
    team_name: interest.teamName,
    phone: interest.phone,
    line_id: interest.lineId,
    reason: interest.reason,
  };
  const attribution = attributionColumns(interest);
  let { error } = await supabase.from("shift_high_interest").insert({ ...answers, ...attribution });
  if (error && MISSING_COLUMN.has(error.code) && Object.keys(attribution).length > 0) {
    ({ error } = await supabase.from("shift_high_interest").insert(answers));
  }
  if (!error || error.code === UNIQUE_VIOLATION) return;
  // Postgres puts the failing row in the error details: keep only the code.
  throw new Error(`shift_high_interest insert failed (${error.code || "unknown"})`);
}

/** Newest first, with the total across all rows. */
export async function listShiftHighInterest(
  supabase: SupabaseClient,
): Promise<{ rows: ShiftHighInterestRow[]; total: number }> {
  const read = (columns: string) =>
    supabase
      .from("shift_high_interest")
      .select(columns, { count: "exact" })
      .order("created_at", { ascending: false });
  let { data, error, count } = await read(JOURNEY_COLUMNS);
  if (error && MISSING_COLUMN.has((error as { code?: string }).code ?? "")) {
    ({ data, error, count } = await read(BASE_COLUMNS));
  }
  if (error) throw error;
  const rows = (data ?? []) as unknown as ShiftHighInterestRow[];
  return { rows, total: count ?? rows.length };
}

/** A row as the funnel summary needs it: no names or contacts. */
export function toSignup(row: ShiftHighInterestRow): RfwSignup {
  return {
    source: sourceLabel({
      source: row.utm_source ?? undefined,
      app: (RFW_APPS as readonly string[]).includes(row.in_app ?? "") ? (row.in_app as RfwApp) : undefined,
      ref: row.referrer_host ?? undefined,
    }),
    status: row.status ?? "new",
    form: row.form_name ?? null,
  };
}

export function isRfwStatus(value: unknown): value is RfwStatus {
  return typeof value === "string" && (RFW_STATUSES as readonly string[]).includes(value);
}

/**
 * Staff mark a sign-up's follow-up status. Paid stamps paid_at; any other
 * status clears it. Returns false when no row has that id.
 */
export async function setShiftHighInterestStatus(
  supabase: SupabaseClient,
  id: string,
  status: RfwStatus,
): Promise<boolean> {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("shift_high_interest")
    .update({ status, status_changed_at: now, paid_at: status === "paid" ? now : null })
    .eq("id", id)
    .select("id");
  if (error) throw new Error(`shift_high_interest status update failed (${error.code || "unknown"})`);
  return (data ?? []).length > 0;
}
