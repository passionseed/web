import "server-only";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { isElementKey, type ElementKey } from "@/lib/elemental/core/elements";
import { candidateSlots } from "@/lib/elemental/island/sectors";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { createAdminClient } from "@/utils/supabase/admin";

import { setHackathonTeamElement } from "./elemental-bridge";

/**
 * A team's element across the web sign-up and the island (Big, 2026-12-04:
 * any member changes it until hand-in). Once a team is on the island, its
 * island row (elemental_teams) is the truth: the Discord room panel changes
 * only that row. A change from the web makes the same move as the panel
 * (bot/src/elemental/features/teamroom.ts): elemental_bot_team_set_element
 * gives the team a plot in the new element, clears its canvas link and is
 * audited; then the team is flagged, so the bot's sweep (every 3 minutes)
 * moves its rooms to the new element's category and renames its board.
 * The web row follows, as the team's own pick. Server only: service role.
 */

const LIVE = ["channel_pending", "active"];

export type IslandTeam = { id: string; element: ElementKey; slot: number; status: string; handedIn: boolean };

/** The team's live island mirror, or null when it isn't on the island (yet). */
export async function loadIslandTeam(hackathonTeamId: string): Promise<IslandTeam | null> {
  const { data, error } = await createAdminClient()
    .from("elemental_teams")
    .select("id, element, slot, status, handin_url")
    .eq("edition", ELEMENTAL_EVENT_EDITION)
    .eq("hackathon_team_id", hackathonTeamId)
    .in("status", LIVE)
    .maybeSingle();
  if (error) throw new Error(`elemental_teams: ${error.code ?? "error"} ${error.message}`);
  const row = data as { id: string; element: string; slot: number | null; status: string; handin_url: string | null } | null;
  if (!row || !isElementKey(row.element) || typeof row.slot !== "number") return null;
  return { id: row.id, element: row.element, slot: row.slot, status: row.status, handedIn: Boolean(row.handin_url) };
}

/** The web team's element and who set it. */
export async function loadWebTeamElement(teamId: string): Promise<{ element: ElementKey | null; setBy: "team" | "staff" | null }> {
  const { data, error } = await createAdminClient().from("hackathon_event_teams").select("element, element_set_by").eq("id", teamId).maybeSingle();
  if (error) throw new Error(`hackathon_event_teams: ${error.code ?? "error"} ${error.message}`);
  const row = data as { element: string | null; element_set_by: string | null } | null;
  const element = row && isElementKey(row.element) ? row.element : null;
  const setBy = row?.element_set_by === "team" || row?.element_set_by === "staff" ? row.element_set_by : null;
  return { element, setBy: element ? setBy : null };
}

/** The element a team plays now: the island's once it's there, otherwise the web pick. */
export function teamElementNow(island: IslandTeam | null, web: { element: ElementKey | null }): ElementKey | null {
  return island?.element ?? web.element;
}

/** Paid teams on each element now: the island's element for teams on it, the web pick for the rest. Totals only. */
export async function loadElementCounts(): Promise<Record<ElementKey, number>> {
  const db = createAdminClient();
  const counts: Record<ElementKey, number> = { earth: 0, water: 0, air: 0, fire: 0, aether: 0 };
  const { data: regs, error } = await db
    .from("hackathon_event_registrations")
    .select("team_id")
    .eq("event_slug", ELEMENTAL.slug)
    .eq("status", "paid")
    .not("team_id", "is", null)
    .range(0, 1999);
  if (error) throw new Error(`hackathon_event_registrations: ${error.code ?? "error"} ${error.message}`);
  const teamIds = [...new Set((regs ?? []).map((r) => (r as { team_id: string }).team_id))];
  if (teamIds.length === 0) return counts;

  const [web, island] = await Promise.all([
    db.from("hackathon_event_teams").select("id, element").in("id", teamIds),
    db.from("elemental_teams").select("element, hackathon_team_id").eq("edition", ELEMENTAL_EVENT_EDITION).in("status", LIVE).not("hackathon_team_id", "is", null).range(0, 999),
  ]);
  if (web.error) throw new Error(`hackathon_event_teams: ${web.error.code ?? "error"} ${web.error.message}`);
  if (island.error) throw new Error(`elemental_teams: ${island.error.code ?? "error"} ${island.error.message}`);

  const onIsland = new Map<string, string>();
  for (const row of (island.data ?? []) as { element: string; hackathon_team_id: string }[]) onIsland.set(row.hackathon_team_id, row.element);
  for (const row of (web.data ?? []) as { id: string; element: string | null }[]) {
    const element = onIsland.get(row.id) ?? row.element;
    if (isElementKey(element)) counts[element] += 1;
  }
  return counts;
}

async function guildId(): Promise<string> {
  const { data, error } = await createAdminClient().from("elemental_settings").select("guild_id").eq("edition", ELEMENTAL_EVENT_EDITION).maybeSingle();
  if (error) throw new Error(`elemental_settings: ${error.code ?? "error"} ${error.message}`);
  const id = (data as { guild_id: string | null } | null)?.guild_id;
  if (!id) throw new Error("elemental_settings: no guild for the event edition");
  return id;
}

async function discordIdOf(registrationId: string): Promise<string | null> {
  const { data, error } = await createAdminClient().from("hackathon_event_registrations").select("discord_user_id").eq("id", registrationId).maybeSingle();
  if (error) throw new Error(`hackathon_event_registrations: ${error.code ?? "error"} ${error.message}`);
  return (data as { discord_user_id: string | null } | null)?.discord_user_id ?? null;
}

export type ChangeResult = { state: "set"; element: ElementKey; island: boolean } | { state: "handed_in" };

/**
 * A member changes the team's element from the web. On the island: refused
 * once the team handed in (as the room panel), else the island moves first,
 * audited with the member's Discord id as the actor (the guild's own id for
 * a sign-up with no Discord, so the audit still shows it came from the web).
 */
export async function changeTeamElement(input: { registrationId: string; teamId: string; element: ElementKey }): Promise<ChangeResult> {
  const island = await loadIslandTeam(input.teamId);
  if (island?.handedIn) return { state: "handed_in" };
  if (island && island.element !== input.element) {
    const db = createAdminClient();
    const guild = await guildId();
    const actor = (await discordIdOf(input.registrationId)) ?? guild;
    const moved = await db.rpc("elemental_bot_team_set_element", {
      p_guild_id: guild,
      p_actor: actor,
      p_slot: island.slot,
      p_element: input.element,
      p_candidate_slots: candidateSlots(input.element),
    });
    if (moved.error) throw new Error(`elemental_bot_team_set_element: ${moved.error.code ?? "error"} ${moved.error.message}`);
    const teamId = (moved.data as { team_id?: string } | null)?.team_id;
    if (teamId && teamId !== island.id) console.error("[elemental] web element change moved a different island team than read");
    const flagged = await db.rpc("elemental_bot_team_flag_reconcile", { p_guild_id: guild, p_team_id: island.id });
    // A channel_pending team isn't flagged: the sweep builds its rooms in the new element anyway.
    if (flagged.error) console.error(`[elemental] reconcile flag failed (${flagged.error.code ?? "error"})`);
  }
  const web = await setHackathonTeamElement(input.teamId, input.element, "team");
  return { state: "set", element: isElementKey(web.element) ? web.element : input.element, island: Boolean(island) };
}

/** The element a web team plays now, or null when it has none yet. */
export async function loadTeamElement(teamId: string): Promise<ElementKey | null> {
  const [island, web] = await Promise.all([loadIslandTeam(teamId), loadWebTeamElement(teamId)]);
  return teamElementNow(island, web);
}
