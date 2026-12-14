import { randomBytes } from "crypto";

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
  /** From 20261214180000_shift_high_interest_journey.sql; absent before it's applied. */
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
  slip_path?: string | null;
  slip_uploaded_at?: string | null;
}

const UNIQUE_VIOLATION = "23505";
/** The journey columns aren't there yet (migration not applied). */
const MISSING_COLUMN = new Set(["PGRST204", "42703"]);

const BASE_COLUMNS = "id, full_name, team_name, phone, line_id, reason, created_at";
const JOURNEY_COLUMNS = `${BASE_COLUMNS}, slip_path, slip_uploaded_at, form_name, utm_source, utm_medium, utm_campaign, utm_content, referrer_host, in_app, landing_path, first_utm_source, first_referrer_host, first_seen_at, status, paid_at`;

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

/** Where a sign-up pays: /request-for-winners/pay/<token>. */
export function rfwPayPath(token: string): string {
  return `/request-for-winners/pay/${token}`;
}

/** A fresh pay link token: 24 random bytes, URL-safe. */
export function newPayToken(): string {
  return randomBytes(24).toString("base64url");
}

/**
 * One row per submission. The form sends its own id, so the same submission
 * arriving twice (double tap, retry on a weak connection) stays one row, and
 * the retry gets the first row's pay link. Returns that pay token, or null
 * before the journey migration is applied (then it saves the answers alone
 * rather than failing).
 */
export async function saveShiftHighInterest(
  supabase: SupabaseClient,
  interest: ShiftHighInterest,
): Promise<{ payToken: string | null }> {
  const answers = {
    ...(interest.id ? { id: interest.id } : {}),
    full_name: interest.fullName,
    team_name: interest.teamName,
    phone: interest.phone,
    line_id: interest.lineId,
    reason: interest.reason,
  };
  const payToken = newPayToken();
  let { error } = await supabase
    .from("shift_high_interest")
    .insert({ ...answers, ...attributionColumns(interest), pay_token: payToken });
  if (error && MISSING_COLUMN.has(error.code)) {
    ({ error } = await supabase.from("shift_high_interest").insert(answers));
    if (!error || error.code === UNIQUE_VIOLATION) return { payToken: null };
  }
  if (!error) return { payToken };
  if (error.code === UNIQUE_VIOLATION && interest.id) {
    const { data } = await supabase.from("shift_high_interest").select("pay_token").eq("id", interest.id).maybeSingle();
    return { payToken: (data as { pay_token?: string | null } | null)?.pay_token ?? null };
  }
  // Postgres puts the failing row in the error details: keep only the code.
  throw new Error(`shift_high_interest insert failed (${error.code || "unknown"})`);
}

/** What the pay page needs about one sign-up: no contact details. */
export type RfwPayRow = { id: string; firstName: string; status: RfwStatus; slipUploadedAt: string | null };

/** The sign-up behind a pay link, or null for an unknown or malformed token. */
export async function getPayByToken(supabase: SupabaseClient, token: string): Promise<RfwPayRow | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const { data, error } = await supabase
    .from("shift_high_interest")
    .select("id, full_name, status, slip_uploaded_at")
    .eq("pay_token", token)
    .maybeSingle();
  if (error || !data) return null;
  const row = data as { id: string; full_name: string; status: RfwStatus; slip_uploaded_at: string | null };
  return {
    id: row.id,
    firstName: row.full_name.trim().split(/\s+/)[0] ?? "",
    status: row.status,
    slipUploadedAt: row.slip_uploaded_at,
  };
}

export const RFW_SLIP_BUCKET = "rfw-slips";

/** Statuses where the pay page takes no more slips. */
export const PAY_CLOSED: readonly RfwStatus[] = ["paid", "free", "declined"];

/**
 * Store a slip for staff to check: the file in the private bucket, its path
 * on the row, and the status "slip_sent". A row already paid, free or
 * declined is left alone (returns false).
 */
export async function recordRfwSlip(
  supabase: SupabaseClient,
  id: string,
  file: Blob,
  ext: string,
  contentType: string,
): Promise<boolean> {
  const path = `${id}/${Date.now()}-${randomBytes(6).toString("hex")}.${ext}`;
  const { error: uploadError } = await supabase.storage.from(RFW_SLIP_BUCKET).upload(path, file, { contentType, upsert: false });
  if (uploadError) throw new Error(`rfw slip upload failed (${(uploadError as { statusCode?: string }).statusCode ?? "unknown"})`);
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("shift_high_interest")
    .update({ slip_path: path, slip_uploaded_at: now, status: "slip_sent", status_changed_at: now })
    .eq("id", id)
    .not("status", "in", `(${PAY_CLOSED.join(",")})`)
    .select("id");
  if (error) throw new Error(`rfw slip record failed (${error.code || "unknown"})`);
  return (data ?? []).length > 0;
}

/** A link to one slip that works for 10 minutes, for the admin page. */
export async function slipSignedUrl(supabase: SupabaseClient, path: string): Promise<string | null> {
  const { data, error } = await supabase.storage.from(RFW_SLIP_BUCKET).createSignedUrl(path, 600);
  return error ? null : (data?.signedUrl ?? null);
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
