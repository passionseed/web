import "server-only";

import { plotLabel } from "@/components/hackathon/elemental/island/model";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { createAdminClient } from "@/utils/supabase/admin";

import type { RegistrationStatus } from "./hackathon-event-registrations";

/**
 * Every Elemental team and who is on it, for the staff page at
 * /admin/hackathon/elemental/teams (Big, 2026-12-06). Admin only: full names
 * show here. Read with the service role after requireAdmin().
 */

export type AdminTeamMember = {
  registrationId: string;
  firstName: string;
  fullName: string;
  /** People on the same sign-up beyond the first (a sign-up made for 2 or more). */
  extraPeople: number;
  status: RegistrationStatus;
  discordLinked: boolean;
  joinedAt: string;
};

export type AdminTeam = {
  id: string;
  name: string;
  /** The island's team, when the bot has made one: plot number, element and status. */
  plot: string | null;
  element: string | null;
  islandStatus: string | null;
  members: AdminTeamMember[];
};

export type AdminTeamRoster = {
  teams: AdminTeam[];
  /** Paid sign-ups on no team: who came alone, or was taken out. */
  unteamedPaid: AdminTeamMember[];
};

type RegRow = {
  id: string;
  status: RegistrationStatus;
  team_id: string | null;
  member_count: number;
  created_at: string;
  team_joined_at: string | null;
  discord_user_id: string | null;
  hackathon_event_registration_members: { position: number; nickname: string | null; full_name: string }[] | null;
};

const PAGE = 1000;

/** Every row of a query, a page at a time (PostgREST returns at most 1000 at once). */
async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < PAGE) return out;
  }
}

function toMember(r: RegRow): AdminTeamMember {
  const people = [...(r.hackathon_event_registration_members ?? [])].sort((a, b) => a.position - b.position);
  const lead = people[0];
  return {
    registrationId: r.id,
    firstName: lead ? lead.nickname || lead.full_name.split(" ")[0] : "?",
    fullName: lead?.full_name ?? "",
    extraPeople: Math.max(0, people.length - 1),
    status: r.status,
    discordLinked: Boolean(r.discord_user_id),
    joinedAt: r.team_joined_at ?? r.created_at,
  };
}

export async function loadElementalTeamRoster(eventSlug: string): Promise<AdminTeamRoster> {
  const db = createAdminClient();
  const [teams, regs, island] = await Promise.all([
    allRows<{ id: string; name: string; element: string | null }>((from, to) =>
      db.from("hackathon_event_teams").select("id, name, element").eq("event_slug", eventSlug).order("created_at").range(from, to),
    ),
    allRows<RegRow>((from, to) =>
      db
        .from("hackathon_event_registrations")
        .select("id, status, team_id, member_count, created_at, team_joined_at, discord_user_id, hackathon_event_registration_members(position, nickname, full_name)")
        .eq("event_slug", eventSlug)
        .neq("status", "cancelled")
        .order("created_at")
        .range(from, to),
    ),
    allRows<{ hackathon_team_id: string | null; slot: number | null; element: string; status: string }>((from, to) =>
      db
        .from("elemental_teams")
        .select("hackathon_team_id, slot, element, status")
        .eq("edition", ELEMENTAL_EVENT_EDITION)
        .in("status", ["pending", "channel_pending", "active"])
        .range(from, to),
    ),
  ]);

  const islandByTeam = new Map(island.filter((t) => t.hackathon_team_id).map((t) => [t.hackathon_team_id as string, t]));
  const membersByTeam = new Map<string, AdminTeamMember[]>();
  const unteamedPaid: AdminTeamMember[] = [];
  for (const r of regs) {
    if (!r.team_id) {
      if (r.status === "paid") unteamedPaid.push(toMember(r));
      continue;
    }
    const list = membersByTeam.get(r.team_id) ?? [];
    list.push(toMember(r));
    membersByTeam.set(r.team_id, list);
  }

  const out: AdminTeam[] = [];
  for (const t of teams) {
    const members = (membersByTeam.get(t.id) ?? []).sort((a, b) => Date.parse(a.joinedAt) - Date.parse(b.joinedAt));
    // A team record nobody is on (left or never filled) isn't a team to manage.
    if (!members.length) continue;
    const isl = islandByTeam.get(t.id);
    out.push({
      id: t.id,
      name: t.name,
      plot: typeof isl?.slot === "number" ? plotLabel(isl.slot) : null,
      element: isl?.element ?? t.element ?? null,
      islandStatus: isl?.status ?? null,
      members,
    });
  }
  out.sort((a, b) => a.name.localeCompare(b.name, "th"));
  unteamedPaid.sort((a, b) => a.firstName.localeCompare(b.firstName, "th"));
  return { teams: out, unteamedPaid };
}

/**
 * Takes a sign-up off its island team (migration 20261206190000), after the
 * web side was changed. "done": they came off a team, and the bot's channel
 * sweep takes away their team room and board access. "none": they weren't on
 * an island team. "not_set_up": the migration isn't applied yet.
 */
export async function unteamOnIsland(registrationId: string, actorId: string): Promise<"done" | "none" | "not_set_up"> {
  const { data, error } = await createAdminClient().rpc("elemental_staff_unteam_registration", {
    p_edition: ELEMENTAL_EVENT_EDITION,
    p_registration_id: registrationId,
    p_actor: `web:${actorId}`,
  });
  if (error) {
    if (error.code === "PGRST202" || error.code === "42883") return "not_set_up";
    throw new Error(`elemental_staff_unteam_registration: ${error.code ?? "error"}`);
  }
  return typeof data === "number" && data > 0 ? "done" : "none";
}
