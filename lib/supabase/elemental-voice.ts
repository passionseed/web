import "server-only";

import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Per-team voice-room totals for the staff page (HAC-117), from
 * public.elemental_voice_team_totals (20261207220000_elemental_voice_sessions.sql):
 * students only, in their own team's voice room. Never audio: the bot logs
 * voice state only (bot/src/elemental/features/voicelog.ts).
 */

export type VoiceTeamRow = {
  teamId: string;
  slot: number | null;
  projectName: string;
  studentsSeen: number;
  roomMinutes: number;
  unmutedMinutes: number;
  cameraMinutes: number;
  screenMinutes: number;
  togetherMinutes: number;
  lastSeenAt: string | null;
};

export type VoiceTotals = { status: "ok"; rows: VoiceTeamRow[] } | { status: "not_migrated" } | { status: "error"; message: string };

export const VOICE_MIGRATION = "20261207220000_elemental_voice_sessions.sql";

type TotalsRow = {
  team_id: string;
  students_seen: number;
  room_minutes: number | string;
  unmuted_minutes: number | string;
  camera_minutes: number | string;
  screen_minutes: number | string;
  together_minutes: number | string;
  last_seen_at: string | null;
};

/** PostgREST "function not found" before the migration is applied. */
function missingFunction(error: { code?: string; message?: string }): boolean {
  return error.code === "PGRST202" || error.code === "42883" || /function .* does not exist/i.test(error.message ?? "");
}

export async function loadVoiceTotals(edition: string): Promise<VoiceTotals> {
  const db = createAdminClient();
  const { data, error } = await db.rpc("elemental_voice_team_totals", { p_edition: edition });
  if (error) return missingFunction(error) ? { status: "not_migrated" } : { status: "error", message: error.code ?? "error" };
  const totals = (data ?? []) as TotalsRow[];
  const ids = totals.map((t) => t.team_id);
  const teams = ids.length
    ? await db.from("elemental_teams").select("id, slot, project_name").in("id", ids)
    : { data: [] as { id: string; slot: number | null; project_name: string }[], error: null };
  if (teams.error) return { status: "error", message: teams.error.code ?? "error" };
  const byId = new Map((teams.data ?? []).map((t) => [t.id, t]));
  const rows = totals.map((t) => ({
    teamId: t.team_id,
    slot: byId.get(t.team_id)?.slot ?? null,
    projectName: byId.get(t.team_id)?.project_name ?? "(team)",
    studentsSeen: t.students_seen,
    roomMinutes: Number(t.room_minutes),
    unmutedMinutes: Number(t.unmuted_minutes),
    cameraMinutes: Number(t.camera_minutes),
    screenMinutes: Number(t.screen_minutes),
    togetherMinutes: Number(t.together_minutes),
    lastSeenAt: t.last_seen_at,
  }));
  rows.sort((a, b) => b.togetherMinutes - a.togetherMinutes || b.roomMinutes - a.roomMinutes);
  return { status: "ok", rows };
}

export type VoiceConsentTotals = { status: "ok"; ok: number; notOk: number; unanswered: number } | { status: "not_migrated" } | { status: "error"; message: string };

export const CONSENT_MIGRATION = "20261208000000_elemental_voice_consent.sql";

/** How many said ok, not ok, and have not answered the voice-log notice. Counts only. */
export async function loadVoiceConsentTotals(edition: string): Promise<VoiceConsentTotals> {
  const { data, error } = await createAdminClient().rpc("elemental_voice_consent_totals", { p_edition: edition });
  if (error) return missingFunction(error) ? { status: "not_migrated" } : { status: "error", message: error.code ?? "error" };
  const row = ((data ?? []) as { ok: number; not_ok: number; unanswered: number }[])[0];
  return { status: "ok", ok: row?.ok ?? 0, notOk: row?.not_ok ?? 0, unanswered: row?.unanswered ?? 0 };
}

/** 0 → "0m", 75 → "1h 15m". */
export function formatMinutes(minutes: number): string {
  const m = Math.round(minutes);
  const h = Math.floor(m / 60);
  return h ? `${h}h ${m % 60}m` : `${m}m`;
}
