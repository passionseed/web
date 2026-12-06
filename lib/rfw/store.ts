import type { SupabaseClient } from "@supabase/supabase-js";

import type { RfwApplication } from "@/lib/rfw/application";

/**
 * Server-only reads and writes for rfw_applications. Callers pass the
 * service-role client: the table has RLS on and no grants to anon or
 * authenticated.
 */

export interface RfwApplicationRow {
  id: string;
  email: string;
  full_name: string;
  nickname: string | null;
  stage: string;
  school: string;
  phone: string | null;
  contest_name: string;
  award: string;
  win_year: string;
  proof_url: string | null;
  team_size: number;
  project: string;
  business: string;
  parent_name: string | null;
  parent_phone: string | null;
  parent_aware: boolean;
  source: string | null;
  status: "new" | "shortlisted" | "accepted" | "declined";
  submissions: number;
  created_at: string;
  updated_at: string;
}

const TABLE = "rfw_applications";
const UNIQUE_VIOLATION = "23505";
const UNDEFINED_TABLE = "42P01";

/** The table isn't in the database yet (the migration hasn't run). */
export class RfwNotSetUpError extends Error {
  constructor() {
    super(`${TABLE} does not exist`);
  }
}

function isMissingTable(error: { code?: string; message?: string }): boolean {
  return error.code === UNDEFINED_TABLE || error.code === "PGRST205" || /does not exist|schema cache/i.test(error.message ?? "");
}

/**
 * One row per email. The form has no login, so a repeat submission can't
 * prove it comes from the same person: it only counts the repeat and never
 * overwrites what is there. Returns whether a row already existed (for the
 * staff notification only; never send it back to the client).
 */
export async function saveRfwApplication(
  supabase: SupabaseClient,
  app: RfwApplication,
): Promise<{ existed: boolean }> {
  const countRepeat = async (): Promise<boolean> => {
    const { data: existing, error } = await supabase
      .from(TABLE)
      .select("id, submissions")
      .eq("email", app.email)
      .maybeSingle();
    if (error) {
      if (isMissingTable(error)) throw new RfwNotSetUpError();
      throw error;
    }
    if (!existing) return false;
    const { error: updateError } = await supabase
      .from(TABLE)
      .update({ submissions: existing.submissions + 1, updated_at: new Date().toISOString() })
      .eq("id", existing.id);
    if (updateError) throw updateError;
    return true;
  };

  if (await countRepeat()) return { existed: true };

  const { error } = await supabase.from(TABLE).insert({
    email: app.email,
    full_name: app.fullName,
    nickname: app.nickname,
    stage: app.stage,
    school: app.school,
    phone: app.phone,
    contest_name: app.contestName,
    award: app.award,
    win_year: app.winYear,
    proof_url: app.proofUrl,
    team_size: app.teamSize,
    project: app.project,
    business: app.business,
    parent_name: app.parentName,
    parent_phone: app.parentPhone,
    parent_aware: app.parentAware,
    consent: app.consent,
    source: app.source,
  });
  if (!error) return { existed: false };
  // Two submissions raced: the other one won, so this is a repeat.
  if (error.code === UNIQUE_VIOLATION) {
    await countRepeat();
    return { existed: true };
  }
  if (isMissingTable(error)) throw new RfwNotSetUpError();
  throw error;
}

/** Every application, newest first. Admin pages only. */
export async function listRfwApplications(supabase: SupabaseClient): Promise<RfwApplicationRow[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select(
      "id, email, full_name, nickname, stage, school, phone, contest_name, award, win_year, proof_url, team_size, project, business, parent_name, parent_phone, parent_aware, source, status, submissions, created_at, updated_at",
    )
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) {
    if (isMissingTable(error)) throw new RfwNotSetUpError();
    throw error;
  }
  return (data ?? []) as RfwApplicationRow[];
}
