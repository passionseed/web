import type { SupabaseClient } from "@supabase/supabase-js";

import type { SkillGrant } from "@/lib/shift-high/progress";

/**
 * Database access for the SHIFT High skill tree and map
 * (supabase/migrations/20261219120000_shift_high_skills.sql).
 * Both tables are service-role only: callers must check who is asking first.
 */

/** The tables are missing until the migration reaches this database; reads then show nothing instead of failing. */
const MISSING_TABLE = new Set(["42P01", "PGRST205"]);
const isMissingTable = (error: { code?: string }) => MISSING_TABLE.has(error.code ?? "");

const GRANT_COLUMNS = "id, skill_id, level, evidence, granted_by, created_at";

type GrantRow = {
  id: string;
  skill_id: string;
  level: number;
  evidence: string;
  granted_by: string | null;
  created_at: string;
};

const toGrant = (row: GrantRow): SkillGrant => ({
  id: row.id,
  skillId: row.skill_id,
  level: row.level,
  evidence: row.evidence,
  grantedBy: row.granted_by,
  createdAt: row.created_at,
});

/** Live (not revoked) grants for one student, newest first. */
export async function listGrants(client: SupabaseClient, userId: string): Promise<SkillGrant[]> {
  const { data, error } = await client
    .from("shift_high_skill_grants")
    .select(GRANT_COLUMNS)
    .eq("user_id", userId)
    .is("revoked_at", null)
    .order("created_at", { ascending: false });
  if (error && isMissingTable(error)) return [];
  if (error) throw error;
  return (data as GrantRow[]).map(toGrant);
}

/** Grants a level. Granting a level the student already holds is a no-op. */
export async function grantLevel(
  client: SupabaseClient,
  input: { userId: string; skillId: string; level: number; evidence: string; grantedBy: string },
): Promise<void> {
  const { error } = await client.from("shift_high_skill_grants").insert({
    user_id: input.userId,
    skill_id: input.skillId,
    level: input.level,
    evidence: input.evidence,
    granted_by: input.grantedBy,
  });
  // 23505: the live unique index says this level is already granted.
  if (error && error.code !== "23505") throw error;
}

/** Revokes one grant. Returns false when it was not live or not this student's. */
export async function revokeGrant(
  client: SupabaseClient,
  input: { grantId: string; userId: string; revokedBy: string },
): Promise<boolean> {
  const { data, error } = await client
    .from("shift_high_skill_grants")
    .update({ revoked_at: new Date().toISOString(), revoked_by: input.revokedBy })
    .eq("id", input.grantId)
    .eq("user_id", input.userId)
    .is("revoked_at", null)
    .select("id");
  if (error) throw error;
  return (data ?? []).length > 0;
}

export async function getStation(client: SupabaseClient, userId: string): Promise<number | null> {
  const { data, error } = await client
    .from("shift_high_map_positions")
    .select("station")
    .eq("user_id", userId)
    .maybeSingle();
  if (error && isMissingTable(error)) return null;
  if (error) throw error;
  return (data as { station: number } | null)?.station ?? null;
}

export async function setStation(
  client: SupabaseClient,
  input: { userId: string; station: number; updatedBy: string },
): Promise<void> {
  const { error } = await client.from("shift_high_map_positions").upsert(
    {
      user_id: input.userId,
      station: input.station,
      updated_by: input.updatedBy,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" },
  );
  if (error) throw error;
}

export type TreeVisibility = "mentors" | "link";

export const TREE_VISIBILITIES: readonly TreeVisibility[] = ["mentors", "link"];

export function isTreeVisibility(value: unknown): value is TreeVisibility {
  return typeof value === "string" && (TREE_VISIBILITIES as readonly string[]).includes(value);
}

/** The student's choice; "mentors" until they pick, or while the table is missing. */
export async function getTreeVisibility(client: SupabaseClient, userId: string): Promise<TreeVisibility> {
  const { data, error } = await client
    .from("shift_high_profiles")
    .select("tree_visibility")
    .eq("user_id", userId)
    .maybeSingle();
  if (error && isMissingTable(error)) return "mentors";
  if (error) throw error;
  const value = (data as { tree_visibility: string } | null)?.tree_visibility;
  return isTreeVisibility(value) ? value : "mentors";
}

export async function setTreeVisibility(
  client: SupabaseClient,
  input: { userId: string; visibility: TreeVisibility },
): Promise<void> {
  const { error } = await client.from("shift_high_profiles").upsert(
    { user_id: input.userId, tree_visibility: input.visibility, updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  );
  if (error) throw error;
}
