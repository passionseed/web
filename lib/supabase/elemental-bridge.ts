import { createAdminClient } from "@/utils/supabase/admin";

/**
 * The web side of the Elemental island bridge
 * (supabase/migrations/20261201210300_elemental_team_element.sql and
 * 20261201210400_elemental_registration_bridge.sql). Server only: both
 * functions are service_role only.
 */

/** What elemental_sync_member_from_registration says it did. */
export type SyncMemberState =
  | "new"
  | "existing"
  | "linked"
  | "relinked"
  | "not_found"
  | "no_edition"
  | "not_paid"
  | "no_discord"
  | "no_member_row"
  | "staff"
  | "conflict"
  | "revoked";

export type SyncMemberResult = { state: SyncMemberState; memberId: string | null; joinedTeam: boolean };

/**
 * Makes a paid, Discord-linked sign-up a member of the Elemental island (no
 * /join code), and puts them on their team's island mirror when it exists.
 * Throws on a database error, including before the migration is applied.
 */
export async function syncElementalMember(registrationId: string): Promise<SyncMemberResult> {
  const { data, error } = await createAdminClient().rpc("elemental_sync_member_from_registration", {
    p_registration_id: registrationId,
  });
  if (error) throw new Error(`elemental_sync_member_from_registration: ${error.code ?? "error"} ${error.message}`);
  const row = (data ?? {}) as { state?: SyncMemberState; member_id?: string | null; joined_team?: boolean };
  return { state: row.state ?? "not_found", memberId: row.member_id ?? null, joinedTeam: Boolean(row.joined_team) };
}

/**
 * The best-effort call after a Discord link: logs and never throws, so the
 * link itself never fails because of the island. Logs only the state, never
 * an id or a name.
 */
export async function syncElementalMemberQuietly(registrationId: string): Promise<SyncMemberState | "error"> {
  try {
    const { state } = await syncElementalMember(registrationId);
    if (state === "conflict" || state === "staff") {
      console.warn(`[elemental-bridge] island member not synced: ${state} (staff: /el whois, /el link)`);
    }
    return state;
  } catch (error) {
    console.error("[elemental-bridge] island member sync failed:", error instanceof Error ? error.message : "error");
    return "error";
  }
}

/**
 * Records the island conflict on a sign-up (discord_error 'island_conflict')
 * in one conditional update, elemental_claim_island_conflict. True only for
 * the call that changed the row, so concurrent Discord callbacks ping staff
 * once. On a database error it logs and returns true: a second ping is better
 * than none.
 */
export async function claimIslandConflict(registrationId: string): Promise<boolean> {
  try {
    const { data, error } = await createAdminClient().rpc("elemental_claim_island_conflict", {
      p_registration_id: registrationId,
    });
    if (error) throw new Error(`${error.code ?? "error"} ${error.message}`);
    return data === true;
  } catch (error) {
    console.error("[elemental-bridge] island conflict not recorded:", error instanceof Error ? error.message : "error");
    return true;
  }
}

export type TeamElementResult = { state: "set" | "same"; element: string; setBy: "team" | "staff" | null; previous: string | null };

/**
 * Sets or changes a hackathon team's element: a soft preference any member
 * ('team') or staff may change at any time; the last one wins. Errors come
 * back as el:<code> in the message.
 */
export async function setHackathonTeamElement(
  teamId: string,
  element: string,
  by: "team" | "staff",
): Promise<TeamElementResult> {
  const { data, error } = await createAdminClient().rpc("elemental_set_team_element", {
    p_team_id: teamId,
    p_element: element,
    p_by: by,
  });
  if (error) throw new Error(error.message);
  const row = data as { state: TeamElementResult["state"]; element: string; set_by: TeamElementResult["setBy"]; previous?: string | null };
  return { state: row.state, element: row.element, setBy: row.set_by ?? null, previous: row.previous ?? null };
}

/**
 * A hackathon team's element (null: none picked yet). available is false when
 * it cannot be read, e.g. before the migration is applied, so the pay page
 * hides the picker instead of offering one that would fail.
 */
export async function getHackathonTeamElement(teamId: string): Promise<{ available: boolean; element: string | null }> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_teams")
    .select("element")
    .eq("id", teamId)
    .maybeSingle();
  if (error) return { available: false, element: null };
  return { available: true, element: (data as { element?: string | null } | null)?.element ?? null };
}
