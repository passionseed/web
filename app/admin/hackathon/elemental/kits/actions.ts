"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/requireAdmin";
import { isKitUnitId, kitDecisionMessage, unitFitsType } from "@/lib/hackathon/elemental/airgradient-kits";
import { prizeTeamFor } from "@/lib/hackathon/elemental/airgradient-prizes";
import { postKitDecisionToTeamRoom } from "@/lib/hackathon/elemental/kit-discord";
import { loadKitRequestForAdmin, teamDiscordChannelId, updateKitRequest } from "@/lib/supabase/elemental-kit-requests";
import { markPrizeShipped } from "@/lib/supabase/elemental-prize-claims";

export type KitAdminResult =
  | { ok: true; message?: string; posted?: boolean }
  | { ok: false; error: string; message?: string };

const PATH = "/admin/hackathon/elemental/kits";

function isId(id: unknown): id is string {
  return typeof id === "string" && /^[0-9a-f-]{36}$/i.test(id);
}

/**
 * Approve or decline, then post the decision into the team's Discord room.
 * The message never holds the address. If the post fails, the admin gets
 * the text back to copy and send by hand.
 */
export async function decideKitRequest(id: string, decision: "approved" | "declined"): Promise<KitAdminResult> {
  const admin = await requireAdmin();
  if (!isId(id) || (decision !== "approved" && decision !== "declined")) return { ok: false, error: "Bad request" };
  const req = await loadKitRequestForAdmin(id);
  if (!req) return { ok: false, error: "Request not found" };

  const patch = { status: decision, decided_at: new Date().toISOString(), decided_by: admin.id };
  await updateKitRequest(id, decision === "declined" ? { ...patch, kit_unit: null, lent_at: null } : patch);

  const message = kitDecisionMessage({ status: decision, kitType: req.kitType, teamName: req.teamName });
  const channel = await teamDiscordChannelId(req.teamId);
  const posted = channel ? await postKitDecisionToTeamRoom(channel, message) : false;
  if (posted) await updateKitRequest(id, { discord_notified_at: new Date().toISOString() });
  revalidatePath(PATH);
  return { ok: true, posted, message };
}

/** Back to pending (a mistaken click). Does not message the team. */
export async function reopenKitRequest(id: string): Promise<KitAdminResult> {
  await requireAdmin();
  if (!isId(id)) return { ok: false, error: "Bad request" };
  await updateKitRequest(id, { status: "pending", decided_at: null, decided_by: null, kit_unit: null, lent_at: null });
  revalidatePath(PATH);
  return { ok: true };
}

/** Which physical kit went to this team (or none). One kit, one team. */
export async function lendKit(id: string, unit: string | null): Promise<KitAdminResult> {
  await requireAdmin();
  if (!isId(id)) return { ok: false, error: "Bad request" };
  const req = await loadKitRequestForAdmin(id);
  if (!req) return { ok: false, error: "Request not found" };
  if (unit === null || unit === "") {
    await updateKitRequest(id, { kit_unit: null, lent_at: null });
  } else {
    if (!isKitUnitId(unit)) return { ok: false, error: "Unknown kit" };
    if (req.status !== "approved") return { ok: false, error: "Approve the request first" };
    if (!unitFitsType(unit, req.kitType)) return { ok: false, error: `This team asked for an ${req.kitType} kit` };
    const result = await updateKitRequest(id, { kit_unit: unit, lent_at: new Date().toISOString() });
    if (result.state === "unit_taken") return { ok: false, error: "That kit is already lent to another team" };
  }
  revalidatePath(PATH);
  return { ok: true };
}

export async function markKitReturned(id: string, returned: boolean): Promise<KitAdminResult> {
  await requireAdmin();
  if (!isId(id)) return { ok: false, error: "Bad request" };
  await updateKitRequest(id, { returned_at: returned ? new Date().toISOString() : null });
  revalidatePath(PATH);
  return { ok: true };
}

export async function markKitWinner(id: string, winner: boolean): Promise<KitAdminResult> {
  await requireAdmin();
  if (!isId(id)) return { ok: false, error: "Bad request" };
  await updateKitRequest(id, { winner });
  revalidatePath(PATH);
  return { ok: true };
}

/** Marks a prize team's monitor shipped (or undoes it). Only a monitor answer can ship. */
export async function markPrizeMonitorShipped(teamId: string, shipped: boolean): Promise<KitAdminResult> {
  const admin = await requireAdmin();
  if (!isId(teamId) || !prizeTeamFor(teamId)) return { ok: false, error: "Not a prize team" };
  const result = await markPrizeShipped(teamId, shipped, admin.id);
  if (result.state === "not_monitor") return { ok: false, error: "This team has not chosen the monitor" };
  revalidatePath(PATH);
  return { ok: true };
}
