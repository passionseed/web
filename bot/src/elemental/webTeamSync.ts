import { candidateSlots } from "../../../lib/elemental/island/sectors";

import { ElementalDbError, ElementalError } from "./api";
import { sweepPendingTeams } from "./channels";
import type { ElementalRuntime, StopFn } from "./context";
import { ELEMENTS } from "./roles";
import { classifyMembers } from "./staffcheck";

/**
 * The web team sync (Big, 2026-12-04): until web team changes close, the bot
 * mirrors the web's teams onto the island by itself, once on start and every
 * 30 minutes, instead of staff running scripts/elemental/sync-members.ts and
 * import-teams.ts by hand. SQL does the work (elemental_bot_web_team_sync,
 * migration 20261204200000): new paid members, joins, leaves, renames, and new
 * teams (a team with no element gets the balanced one). Leaves and renames
 * flag the team, so the channel sweep fixes access and room names.
 *
 * Staff (a Host, Helper, Mentor, Judge or Safety role) are never put on a
 * team: the bot reads the roles of everyone the sync could add
 * (elemental_bot_web_sync_candidates) and passes the staff among them. When
 * roles cannot be read, the run is skipped, never run unchecked.
 *
 * Logs one line per run with counts only: no names, Discord ids or emails
 * (students are minors). Off with ELEMENTAL_WEB_SYNC=off.
 */

export const WEB_SYNC_INTERVAL_MS = 30 * 60_000;
/** ELEMENTAL.teamChangeClosesAt in components/hackathon/poster/elemental/facts.ts (a test keeps them equal). */
export const WEB_SYNC_CLOSES_AT = "2026-12-05T10:00:00+07:00";

export const CANDIDATES_FN = "elemental_bot_web_sync_candidates";
export const SYNC_FN = "elemental_bot_web_team_sync";

export interface WebSyncResult {
  state?: string;
  members?: Record<string, number>;
  staff_skipped?: number;
  joined?: number;
  left?: number;
  renamed?: number;
  bad_name?: number;
  teams?: Record<string, number>;
  balanced?: number;
}

/** Whether the sync still runs at this time. */
export function webSyncOpen(now = Date.now(), closesAt = WEB_SYNC_CLOSES_AT): boolean {
  return now < Date.parse(closesAt);
}

/** The island slots each element prefers, for teams the sync creates. */
export function slotsByElement(): Record<string, number[]> {
  return Object.fromEntries(ELEMENTS.map((e) => [e, candidateSlots(e)]));
}

/** One summary line: counts only. */
export function summaryLine(r: WebSyncResult): string {
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const m = r.members ?? {};
  const t = r.teams ?? {};
  return (
    `[elemental] web team sync: members +${n(m.new) + n(m.linked)} new, ${n(m.relinked)} relinked, ${n(m.revoked)} revoked, ` +
    `${n(m.conflict)} conflicts, ${n(r.staff_skipped)} staff skipped; ` +
    `${n(r.joined)} joined, ${n(r.left)} left, ${n(r.renamed)} renamed, ${n(r.bad_name)} names refused; ` +
    `teams ${n(t.new)} new (${n(r.balanced)} balanced), ${n(t.existing)} existing, ${n(t.no_members)} without a synced member, ` +
    `${n(t.bad_name)} with a refused name, ${n(t.archived)} archived`
  );
}

/** Whether a run changed anything the channel sweep should pick up. */
export function changedRooms(r: WebSyncResult): boolean {
  return [r.joined, r.left, r.renamed, r.teams?.new, r.members?.revoked, r.members?.relinked].some((v) => typeof v === "number" && v > 0);
}

function why(error: unknown): string {
  if (error instanceof ElementalError) return error.code;
  if (error instanceof ElementalDbError) return `SQLSTATE ${error.sqlstate}`;
  return error instanceof Error ? error.name : "error";
}

/** One run over every event guild. Returns the results by guild (rehearsal guilds are skipped). */
export async function runWebTeamSync(rt: ElementalRuntime, sweep: (rt: ElementalRuntime) => Promise<unknown> = sweepPendingTeams): Promise<WebSyncResult[]> {
  const out: WebSyncResult[] = [];
  let changed = false;
  for (const guildId of rt.env.guildIds) {
    try {
      const settings = await rt.settings.get(guildId);
      if (!settings || settings.editionKind !== "event") continue;
      const candidates = (await rt.api.rows<{ discord_user_id: string }>(CANDIDATES_FN, guildId)).map((r) => String(r.discord_user_id));
      // Throws roles_unavailable when any lookup fails: the run is skipped, never run unchecked.
      const staff = candidates.length ? (await classifyMembers(rt, guildId, settings, candidates)).staff : [];
      const result = await rt.api.call<WebSyncResult>(SYNC_FN, guildId, staff, JSON.stringify(slotsByElement()));
      if (!result || result.state !== "ok") continue;
      console.log(summaryLine(result));
      out.push(result);
      changed ||= changedRooms(result);
    } catch (error) {
      console.error(`[elemental] web team sync skipped this run (${why(error)})`);
    }
  }
  if (changed) await sweep(rt).catch(() => undefined);
  return out;
}

/**
 * Runs the sync now (after login) and every WEB_SYNC_INTERVAL_MS, one run at a
 * time, until WEB_SYNC_CLOSES_AT; then the timer stops itself.
 */
export function startWebTeamSync(rt: ElementalRuntime, opts: { now?: () => number; closesAt?: string; whenReady?: (run: () => void) => void } = {}): StopFn {
  const now = opts.now ?? Date.now;
  const closesAt = opts.closesAt ?? WEB_SYNC_CLOSES_AT;
  if (rt.env.webTeamSync === false) {
    console.log("[elemental] web team sync off (ELEMENTAL_WEB_SYNC=off)");
    return () => undefined;
  }
  if (!webSyncOpen(now(), closesAt)) return () => undefined;
  let running = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };
  const tick = () => {
    if (!webSyncOpen(now(), closesAt)) {
      console.log("[elemental] web team sync stopped: web team changes are closed");
      stop();
      return;
    }
    if (running) return;
    running = true;
    void runWebTeamSync(rt)
      .catch(() => undefined)
      .finally(() => {
        running = false;
      });
  };
  (opts.whenReady ?? ((run) => run()))(tick);
  timer = setInterval(tick, WEB_SYNC_INTERVAL_MS);
  timer.unref?.();
  return stop;
}
