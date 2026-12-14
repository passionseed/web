import "server-only";

import type { User } from "@supabase/supabase-js";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import {
  isPrizeChoice,
  PRIZE_TEAMS,
  prizeGate,
  prizeTeamFor,
  type PrizeChoice,
  type PrizeClaimInput,
  type PrizeDelivery,
  type PrizeGate,
  type PrizeTeam,
} from "@/lib/hackathon/elemental/airgradient-prizes";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { getRegistrationByToken, homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * AirGradient prize claims (lib/hackathon/elemental/airgradient-prizes.ts).
 * Service role, server only. The table has RLS on, no grants, and an
 * admin-only SELECT policy.
 *
 * Privacy: delivery details and the credit email are read only by
 * listPrizeClaimsForAdmin, which its callers gate with requireAdmin. The team
 * reads only its choice and timestamps. Errors log only the Postgres error
 * code, never a row or a field value.
 */

const TABLE = "elemental_prize_claims";

export class PrizeClaimsNotSetUpError extends Error {
  constructor() {
    super("elemental_prize_claims is not set up yet");
  }
}

function isMissingTable(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

function dbError(error: { code?: string }): Error {
  if (isMissingTable(error)) return new PrizeClaimsNotSetUpError();
  return new Error(`${TABLE}: ${error.code ?? "error"}`);
}

/** What the team itself sees of its answer: never the delivery details or the email. */
export type TeamPrizeClaim = {
  choice: PrizeChoice;
  updatedAt: string;
  shipped: boolean;
};

export type PrizeClaimContext = {
  gate: PrizeGate;
  registrationId: string | null;
  teamId: string | null;
  teamName: string | null;
  prize: PrizeTeam | null;
  claim: TeamPrizeClaim | null;
  /** False before the migration is applied: the form says it can't save yet. */
  setUp: boolean;
};

async function loadTeamClaim(teamId: string): Promise<{ claim: TeamPrizeClaim | null; setUp: boolean }> {
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .select("choice, updated_at, shipped_at")
    .eq("event_slug", ELEMENTAL.slug)
    .eq("hackathon_team_id", teamId)
    .maybeSingle();
  if (error) {
    if (isMissingTable(error)) return { claim: null, setUp: false };
    throw dbError(error);
  }
  const row = data as { choice: string; updated_at: string; shipped_at: string | null } | null;
  if (!row || !isPrizeChoice(row.choice)) return { claim: null, setUp: true };
  return { claim: { choice: row.choice, updatedAt: row.updated_at, shipped: Boolean(row.shipped_at) }, setUp: true };
}

/**
 * The signed-in student's prize context, found the way the kit page finds
 * them (the account, or its Discord): paid sign-up, team, whether the team
 * won a monitor, and its current answer.
 */
export async function loadPrizeClaimContext(user: User | null, now: Date = new Date()): Promise<PrizeClaimContext> {
  const empty = { registrationId: null, teamId: null, teamName: null, prize: null, claim: null, setUp: true };
  if (!user || user.is_anonymous) return { ...empty, gate: prizeGate({ signedIn: false, paid: false, teamId: null, shipped: false, now }) };

  const token = await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null);
  const reg = token ? await getRegistrationByToken(token, ELEMENTAL.maxGroupSize) : null;
  const paid = Boolean(reg && reg.status === "paid");
  const teamId = paid ? (reg?.team?.id ?? null) : null;
  const prize = prizeTeamFor(teamId);
  if (!reg || !teamId || !prize) {
    return { ...empty, registrationId: reg?.id ?? null, teamId, gate: prizeGate({ signedIn: true, paid, teamId, shipped: false, now }) };
  }

  const own = await loadTeamClaim(teamId);
  return {
    gate: prizeGate({ signedIn: true, paid, teamId, shipped: own.claim?.shipped ?? false, now }),
    registrationId: reg.id,
    teamId,
    teamName: reg.team?.name ?? null,
    prize,
    claim: own.claim,
    setUp: own.setUp,
  };
}

export type SavePrizeResult = { state: "saved" } | { state: "shipped" } | { state: "not_set_up" };

/**
 * Saves the team's answer, replacing any earlier one. Switching answer clears
 * the other answer's fields. Refuses once the monitor has shipped.
 */
export async function savePrizeClaim(input: { teamId: string; registrationId: string; claim: PrizeClaimInput }): Promise<SavePrizeResult> {
  const own = await loadTeamClaim(input.teamId);
  if (!own.setUp) return { state: "not_set_up" };
  if (own.claim?.shipped) return { state: "shipped" };

  const { claim } = input;
  const fields =
    claim.choice === "monitor"
      ? {
          recipient_name: claim.delivery.recipientName,
          phone: claim.delivery.phone,
          address: claim.delivery.address,
          postal_code: claim.delivery.postalCode,
          note: claim.delivery.note,
          credit_email: null,
        }
      : { recipient_name: null, phone: null, address: null, postal_code: null, note: null, credit_email: claim.email };

  const { error } = await createAdminClient()
    .from(TABLE)
    .upsert(
      {
        event_slug: ELEMENTAL.slug,
        hackathon_team_id: input.teamId,
        registration_id: input.registrationId,
        choice: claim.choice,
        ...fields,
        cleared_at: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "event_slug,hackathon_team_id" },
    );
  if (error) {
    if (isMissingTable(error)) return { state: "not_set_up" };
    // 23514: the shipped_monitor check (shipped between the read and this write).
    if (error.code === "23514") return { state: "shipped" };
    throw dbError(error);
  }
  return { state: "saved" };
}

// ---------- Admin ----------

export type AdminPrizeClaim = {
  choice: PrizeChoice;
  /** Admin only. Null for a credit answer or once cleared. */
  delivery: PrizeDelivery | null;
  /** Admin only. Null for a monitor answer or once cleared. */
  creditEmail: string | null;
  shippedAt: string | null;
  updatedAt: string;
};

export type AdminPrizeTeam = PrizeTeam & { teamName: string | null; claim: AdminPrizeClaim | null };

type ClaimRow = {
  hackathon_team_id: string;
  choice: string;
  recipient_name: string | null;
  phone: string | null;
  address: string | null;
  postal_code: string | null;
  note: string | null;
  credit_email: string | null;
  shipped_at: string | null;
  updated_at: string;
};

/** The 5 prize teams in rank order with their answers. Caller must have passed requireAdmin. */
export async function listPrizeClaimsForAdmin(): Promise<AdminPrizeTeam[]> {
  const db = createAdminClient();
  const ids = PRIZE_TEAMS.map((t) => t.teamId);
  const [claims, teams] = await Promise.all([
    db
      .from(TABLE)
      .select("hackathon_team_id, choice, recipient_name, phone, address, postal_code, note, credit_email, shipped_at, updated_at")
      .eq("event_slug", ELEMENTAL.slug)
      .in("hackathon_team_id", ids),
    db.from("hackathon_event_teams").select("id, name").in("id", ids),
  ]);
  if (claims.error) throw dbError(claims.error);
  if (teams.error) throw new Error(`hackathon_event_teams: ${teams.error.code ?? "error"}`);

  const byTeam = new Map<string, AdminPrizeClaim>();
  for (const r of (claims.data ?? []) as ClaimRow[]) {
    if (!isPrizeChoice(r.choice)) continue;
    const hasDelivery = r.recipient_name && r.phone && r.address && r.postal_code;
    byTeam.set(r.hackathon_team_id, {
      choice: r.choice,
      delivery: hasDelivery
        ? { recipientName: r.recipient_name!, phone: r.phone!, address: r.address!, postalCode: r.postal_code!, note: r.note }
        : null,
      creditEmail: r.credit_email,
      shippedAt: r.shipped_at,
      updatedAt: r.updated_at,
    });
  }
  const names = new Map<string, string>();
  for (const t of (teams.data ?? []) as { id: string; name: string }[]) names.set(t.id, t.name);

  return PRIZE_TEAMS.map((t) => ({ ...t, teamName: names.get(t.teamId) ?? null, claim: byTeam.get(t.teamId) ?? null }));
}

/** Marks a monitor answer shipped (or not). Only a monitor answer can ship. */
export async function markPrizeShipped(teamId: string, shipped: boolean, adminId: string): Promise<{ state: "ok" } | { state: "not_monitor" }> {
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .update({ shipped_at: shipped ? new Date().toISOString() : null, shipped_by: shipped ? adminId : null })
    .eq("event_slug", ELEMENTAL.slug)
    .eq("hackathon_team_id", teamId)
    .eq("choice", "monitor")
    .select("id");
  if (error) throw dbError(error);
  return (data ?? []).length > 0 ? { state: "ok" } : { state: "not_monitor" };
}
