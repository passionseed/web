import "server-only";

import type { User } from "@supabase/supabase-js";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { teamFrameId } from "@/lib/elemental/board/frame";
import type { ElementKey } from "@/lib/elemental/core/elements";
import {
  isKitStatus,
  isKitType,
  kitGate,
  type KitGate,
  type KitRequestInput,
  type KitShippingInput,
  type KitStatus,
  type KitType,
} from "@/lib/hackathon/elemental/airgradient-kits";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { loadIslandTeam, loadWebTeamElement, teamElementNow, type IslandTeam } from "@/lib/supabase/elemental-team-element";
import { getRegistrationByToken, homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * AirGradient kit requests (lib/hackathon/elemental/airgradient-kits.ts).
 * Service role, server only. Both tables have RLS on with no policies.
 *
 * Privacy: the shipping table (name, address, phone) is read only by
 * listKitRequestsForAdmin, which its callers gate with requireAdmin. Errors
 * here log only the Postgres error code, never a row or a field value.
 */

const REQUESTS = "elemental_kit_requests";
const SHIPPING = "elemental_kit_shipping";

export class KitRequestsNotSetUpError extends Error {
  constructor() {
    super("elemental_kit_requests is not set up yet");
  }
}

function isMissingTable(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

function dbError(table: string, error: { code?: string }): Error {
  if (isMissingTable(error)) return new KitRequestsNotSetUpError();
  return new Error(`${table}: ${error.code ?? "error"}`);
}

/** What the team itself sees of its request: never the shipping fields. */
export type TeamKitRequest = {
  kitType: KitType;
  status: KitStatus;
  createdAt: string;
  lent: boolean;
};

export type KitContext = {
  gate: KitGate;
  registrationId: string | null;
  teamId: string | null;
  teamName: string | null;
  element: ElementKey | null;
  boardUrl: string | null;
  request: TeamKitRequest | null;
  /** False before the migration is applied: the form says it can't save yet. */
  setUp: boolean;
};

/** The team's own whiteboard link, the way the admin boards page finds it (elemental_boards.team_id is the island team). */
async function teamBoardUrl(island: IslandTeam | null): Promise<string | null> {
  if (!island) return null;
  const { data, error } = await createAdminClient()
    .from("elemental_boards")
    .select("board_id")
    .eq("edition", ELEMENTAL_EVENT_EDITION)
    .eq("team_id", island.id)
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error(`[kit requests] board lookup failed: ${error.code ?? "error"}`);
    return null;
  }
  const boardId = (data as { board_id: string | null } | null)?.board_id;
  return boardId ? `/whiteboard/${boardId}?focus=${encodeURIComponent(teamFrameId(island.id))}` : null;
}

async function loadTeamRequest(teamId: string): Promise<{ request: TeamKitRequest | null; setUp: boolean }> {
  const { data, error } = await createAdminClient()
    .from(REQUESTS)
    .select("kit_type, status, created_at, kit_unit")
    .eq("event_slug", ELEMENTAL.slug)
    .eq("hackathon_team_id", teamId)
    .maybeSingle();
  if (error) {
    if (isMissingTable(error)) return { request: null, setUp: false };
    throw dbError(REQUESTS, error);
  }
  const row = data as { kit_type: string; status: string; created_at: string; kit_unit: string | null } | null;
  if (!row || !isKitType(row.kit_type) || !isKitStatus(row.status)) return { request: null, setUp: true };
  return { request: { kitType: row.kit_type, status: row.status, createdAt: row.created_at, lent: Boolean(row.kit_unit) }, setUp: true };
}

/**
 * The signed-in student's kit context, found the way the hackathon home finds
 * them (the account, or its Discord): paid sign-up, team, element, the team's
 * request and its board.
 */
export async function loadKitContext(user: User | null, now: Date = new Date()): Promise<KitContext> {
  const empty = { registrationId: null, teamId: null, teamName: null, element: null, boardUrl: null, request: null, setUp: true };
  if (!user || user.is_anonymous) return { ...empty, gate: kitGate({ signedIn: false, paid: false, teamId: null, element: null, hasRequest: false, now }) };

  const token = await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null);
  const reg = token ? await getRegistrationByToken(token, ELEMENTAL.maxGroupSize) : null;
  const paid = Boolean(reg && reg.status === "paid");
  const teamId = paid ? (reg?.team?.id ?? null) : null;
  if (!reg || !paid || !teamId) {
    return { ...empty, registrationId: reg?.id ?? null, gate: kitGate({ signedIn: true, paid, teamId, element: null, hasRequest: false, now }) };
  }

  const [island, web, own] = await Promise.all([loadIslandTeam(teamId), loadWebTeamElement(teamId), loadTeamRequest(teamId)]);
  const element = teamElementNow(island, web);
  const boardUrl = element === "air" ? await teamBoardUrl(island) : null;
  return {
    gate: kitGate({ signedIn: true, paid, teamId, element, hasRequest: Boolean(own.request), now }),
    registrationId: reg.id,
    teamId,
    teamName: reg.team?.name ?? null,
    element,
    boardUrl,
    request: own.request,
    setUp: own.setUp,
  };
}

export type CreateKitResult = { state: "created" } | { state: "duplicate" } | { state: "not_set_up" };

/** Saves the proposal, then its shipping row. One per team (unique constraint). */
export async function createKitRequest(input: {
  registrationId: string;
  teamId: string;
  element: ElementKey;
  boardUrl: string | null;
  request: KitRequestInput;
  shipping: KitShippingInput;
}): Promise<CreateKitResult> {
  const db = createAdminClient();
  const { data, error } = await db
    .from(REQUESTS)
    .insert({
      event_slug: ELEMENTAL.slug,
      hackathon_team_id: input.teamId,
      registration_id: input.registrationId,
      element: input.element,
      kit_type: input.request.kitType,
      why_problem: input.request.why,
      how_measure: input.request.how,
      data_in_prototype: input.request.data,
      board_url: input.boardUrl,
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return { state: "duplicate" };
    if (isMissingTable(error)) return { state: "not_set_up" };
    throw dbError(REQUESTS, error);
  }
  const id = (data as { id: string }).id;
  const { error: shipError } = await db.from(SHIPPING).insert({
    request_id: id,
    recipient_name: input.shipping.recipientName,
    address: input.shipping.address,
    phone: input.shipping.phone,
  });
  if (shipError) {
    // Without an address the request is no use to staff: undo it so the team can send again.
    await db.from(REQUESTS).delete().eq("id", id);
    throw dbError(SHIPPING, shipError);
  }
  return { state: "created" };
}

// ---------- Admin ----------

export type AdminKitRequest = {
  id: string;
  teamId: string;
  teamName: string | null;
  element: string;
  kitType: KitType;
  why: string;
  how: string;
  data: string;
  boardUrl: string | null;
  status: KitStatus;
  kitUnit: string | null;
  lentAt: string | null;
  returnedAt: string | null;
  winner: boolean;
  discordNotifiedAt: string | null;
  createdAt: string;
  /** Admin only. Null once deleted after the return. */
  shipping: KitShippingInput | null;
};

type RequestRow = {
  id: string;
  hackathon_team_id: string;
  element: string;
  kit_type: string;
  why_problem: string;
  how_measure: string;
  data_in_prototype: string;
  board_url: string | null;
  status: string;
  kit_unit: string | null;
  lent_at: string | null;
  returned_at: string | null;
  winner: boolean;
  discord_notified_at: string | null;
  created_at: string;
};

const REQUEST_COLUMNS =
  "id, hackathon_team_id, element, kit_type, why_problem, how_measure, data_in_prototype, board_url, status, kit_unit, lent_at, returned_at, winner, discord_notified_at, created_at";

/** Every request with its team name and shipping. Caller must have passed requireAdmin. */
export async function listKitRequestsForAdmin(): Promise<AdminKitRequest[]> {
  const db = createAdminClient();
  const { data, error } = await db.from(REQUESTS).select(REQUEST_COLUMNS).eq("event_slug", ELEMENTAL.slug).order("created_at", { ascending: true }).range(0, 499);
  if (error) throw dbError(REQUESTS, error);
  const rows = (data ?? []) as RequestRow[];
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const teamIds = [...new Set(rows.map((r) => r.hackathon_team_id))];
  const [ship, teams] = await Promise.all([
    db.from(SHIPPING).select("request_id, recipient_name, address, phone").in("request_id", ids),
    db.from("hackathon_event_teams").select("id, name").in("id", teamIds),
  ]);
  if (ship.error) throw dbError(SHIPPING, ship.error);
  if (teams.error) throw dbError("hackathon_event_teams", teams.error);

  const shipping = new Map<string, KitShippingInput>();
  for (const s of (ship.data ?? []) as { request_id: string; recipient_name: string; address: string; phone: string }[]) {
    shipping.set(s.request_id, { recipientName: s.recipient_name, address: s.address, phone: s.phone });
  }
  const names = new Map<string, string>();
  for (const t of (teams.data ?? []) as { id: string; name: string }[]) names.set(t.id, t.name);

  return rows.flatMap((r) =>
    isKitType(r.kit_type) && isKitStatus(r.status)
      ? [
          {
            id: r.id,
            teamId: r.hackathon_team_id,
            teamName: names.get(r.hackathon_team_id) ?? null,
            element: r.element,
            kitType: r.kit_type,
            why: r.why_problem,
            how: r.how_measure,
            data: r.data_in_prototype,
            boardUrl: r.board_url,
            status: r.status,
            kitUnit: r.kit_unit,
            lentAt: r.lent_at,
            returnedAt: r.returned_at,
            winner: r.winner,
            discordNotifiedAt: r.discord_notified_at,
            createdAt: r.created_at,
            shipping: shipping.get(r.id) ?? null,
          },
        ]
      : [],
  );
}

/** One request without shipping, for an admin action. */
export async function loadKitRequestForAdmin(id: string): Promise<{ teamId: string; kitType: KitType; status: KitStatus; teamName: string | null } | null> {
  const db = createAdminClient();
  const { data, error } = await db.from(REQUESTS).select("hackathon_team_id, kit_type, status").eq("id", id).maybeSingle();
  if (error) throw dbError(REQUESTS, error);
  const row = data as { hackathon_team_id: string; kit_type: string; status: string } | null;
  if (!row || !isKitType(row.kit_type) || !isKitStatus(row.status)) return null;
  const { data: team } = await db.from("hackathon_event_teams").select("name").eq("id", row.hackathon_team_id).maybeSingle();
  return { teamId: row.hackathon_team_id, kitType: row.kit_type, status: row.status, teamName: (team as { name: string } | null)?.name ?? null };
}

export type KitRequestUpdate = Partial<{
  status: KitStatus;
  decided_at: string | null;
  decided_by: string | null;
  kit_unit: string | null;
  lent_at: string | null;
  returned_at: string | null;
  winner: boolean;
  discord_notified_at: string | null;
}>;

export type UpdateKitResult = { state: "ok" } | { state: "unit_taken" };

export async function updateKitRequest(id: string, patch: KitRequestUpdate): Promise<UpdateKitResult> {
  const { error } = await createAdminClient()
    .from(REQUESTS)
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) {
    if (error.code === "23505") return { state: "unit_taken" };
    throw dbError(REQUESTS, error);
  }
  return { state: "ok" };
}

/** The team's Discord room on the island mirror, if it has one. */
export async function teamDiscordChannelId(teamId: string): Promise<string | null> {
  const { data, error } = await createAdminClient()
    .from("elemental_teams")
    .select("discord_channel_id")
    .eq("edition", ELEMENTAL_EVENT_EDITION)
    .eq("hackathon_team_id", teamId)
    .in("status", ["channel_pending", "active"])
    .maybeSingle();
  if (error) {
    console.error(`[kit requests] team channel lookup failed: ${error.code ?? "error"}`);
    return null;
  }
  const id = (data as { discord_channel_id: string | null } | null)?.discord_channel_id ?? null;
  return id && /^\d{5,25}$/.test(id) ? id : null;
}
