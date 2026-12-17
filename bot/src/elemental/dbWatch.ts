import { Routes } from "discord.js";

import { ElementalDbError } from "./api";
import type { ElementalRuntime, ElementalSettings, StopFn } from "./context";
import { DB_WATCH } from "./copy/dbWatch";
import { withRetry } from "./queue";
import { roleId } from "./roles";

/**
 * The database watchdog (Big, 2026-12-05). On 4 Dec prod Postgres stalled
 * from about 21:50 to 22:30 and nobody heard until every call timed out. Once
 * a minute the bot reads the database's numbers (elemental_bot_db_health,
 * migration 20261205090000) and times that read. When a problem holds for 3
 * reads in a row it posts once to the staff channel, again only when a new
 * kind of problem appears, and once more when all is clear for 3 reads. The
 * ⚠️ notes tag the Host role (Big, 2026-12-05: "should tag staff"); the
 * all-clear and the restart note don't.
 *
 * Before the migration is pushed the function is missing: the bot then times
 * a settings read instead, so "not answering" and "slow" still work.
 *
 * The database is shared, so it posts in one guild only: the first event
 * guild with a staff channel. Numbers only, in posts and logs. Off with
 * ELEMENTAL_DB_WATCH=off.
 */

export const DB_WATCH_FN = "elemental_bot_db_health";
export const DB_WATCH_INTERVAL_MS = 60_000;
/** undefined_function: the migration is not pushed yet. */
const MISSING_FUNCTION = "42883";
const DISCORD_ATTEMPTS = 3;

/**
 * When each problem note (the ⚠️ alert and "more") was posted, read by the
 * daily usage report (usageReport.ts) for its 24 hours. Kept in memory only,
 * so it resets when the bot restarts: the report says since when it has been
 * counting. Notes older than two days are dropped.
 */
const ALERT_KEEP_MS = 48 * 60 * 60_000;
let alertTimes: number[] = [];
/** Problem notes posted from `fromMs` (in) to `untilMs` (out). */
export function dbWatchAlerts(fromMs: number, untilMs: number): number {
  return alertTimes.filter((t) => t >= fromMs && t < untilMs).length;
}
/** Tests only. */
export function resetDbWatchAlerts(): void {
  alertTimes = [];
}

export const LIMITS = {
  /** Reads in a row before a problem counts, so one blip never posts. */
  streak: 3,
  /** Reads in a row with no problem before the all-clear. */
  clearStreak: 3,
  /** One health read taking this long is slow. */
  slowMs: 3_000,
  /** Share of max_connections in use that counts as nearly full. */
  connectionsShare: 0.85,
  /** Queries running over 30 seconds at once. */
  stuck: 3,
  /** Minutes the save average looks back over. */
  saveWindow: 5,
  /** Fewer saves than this in the window says nothing. */
  minSaves: 5,
  /** Average save time that counts as slow. */
  slowSaveMs: 2_000,
};
export type Limits = typeof LIMITS;

export interface DbHealth {
  connections: number;
  max_connections: number;
  active: number;
  stuck: number;
  lock_waits: number;
  /** Whiteboard saves since Postgres started, and their total time (null without pg_stat_statements). */
  saves: number | null;
  save_ms: number | null;
  biggest_board_kb: number;
  started_at: string;
}

export interface Sample {
  at: number;
  /** How long the read took, answered or not. */
  ms: number;
  /** The database answered (the health read, or the fallback settings read). */
  ok: boolean;
  /** Null when it didn't answer or the function is missing. */
  health: DbHealth | null;
}

export type ProblemKey = "down" | "slow" | "connections" | "stuck" | "saves";
export interface Problem {
  key: ProblemKey;
  text: string;
}

/** A finite number, also from a numeric string (Postgres bigints arrive as strings); else null. */
function num(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** The function's jsonb as numbers; null when it isn't the expected shape. */
export function parseHealth(raw: unknown): DbHealth | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const connections = num(r.connections);
  const max = num(r.max_connections);
  if (connections === null || max === null || max <= 0) return null;
  return {
    connections,
    max_connections: max,
    active: num(r.active) ?? 0,
    stuck: num(r.stuck) ?? 0,
    lock_waits: num(r.lock_waits) ?? 0,
    saves: num(r.saves),
    save_ms: num(r.save_ms),
    biggest_board_kb: num(r.biggest_board_kb) ?? 0,
    started_at: typeof r.started_at === "string" ? r.started_at : "",
  };
}

/** Average save time over the last `window` minutes, or null when it can't be told. */
export function saveAverage(samples: readonly Sample[], window: number): { ms: number; count: number } | null {
  const latest = samples[samples.length - 1];
  if (!latest?.health || latest.health.saves === null || latest.health.save_ms === null) return null;
  const from = latest.at - window * 60_000;
  // The oldest read in the window from the same Postgres run (counters reset on a restart).
  const base = samples.find((s) => s.at >= from - 5_000 && s !== latest && s.health?.saves != null && s.health.save_ms != null && s.health.started_at === latest.health!.started_at);
  if (!base?.health) return null;
  const count = latest.health.saves - base.health.saves!;
  const ms = latest.health.save_ms - base.health.save_ms!;
  if (count <= 0 || ms < 0) return null;
  return { ms: ms / count, count };
}

/** Which problems hold now. `samples` is oldest first. */
export function problemsIn(samples: readonly Sample[], limits: Limits = LIMITS): Problem[] {
  const out: Problem[] = [];
  const last = samples.slice(-limits.streak);
  if (last.length < limits.streak) return out;
  const minutes = limits.streak;

  if (last.every((s) => !s.ok)) {
    out.push({ key: "down", text: DB_WATCH.problem.down(minutes) });
    return out;
  }
  // Slow: every read slow or unanswered (a mix of both is still slow).
  if (last.every((s) => !s.ok || s.ms >= limits.slowMs)) {
    const ms = Math.min(...last.filter((s) => s.ok).map((s) => s.ms));
    out.push({ key: "slow", text: DB_WATCH.problem.slow(ms, minutes) });
  }
  const healths = last.map((s) => s.health);
  if (healths.every((h): h is DbHealth => h !== null)) {
    if (healths.every((h) => h.connections >= Math.ceil(h.max_connections * limits.connectionsShare))) {
      const h = healths[healths.length - 1];
      out.push({ key: "connections", text: DB_WATCH.problem.connections(h.connections, h.max_connections) });
    }
    if (healths.every((h) => h.stuck >= limits.stuck)) {
      out.push({ key: "stuck", text: DB_WATCH.problem.stuck(healths[healths.length - 1].stuck) });
    }
  }
  const saves = saveAverage(samples, limits.saveWindow);
  if (saves && saves.count >= limits.minSaves && saves.ms >= limits.slowSaveMs) {
    out.push({ key: "saves", text: DB_WATCH.problem.saves(saves.ms, saves.count, limits.saveWindow) });
  }
  return out;
}

export interface WatchState {
  /** Problems already posted, since `since`. */
  posted: ProblemKey[];
  since: number | null;
  /** Reads in a row with no problem while posted. */
  clearRun: number;
}

export const IDLE: WatchState = { posted: [], since: null, clearRun: 0 };

export type Post = { kind: "alert" | "more"; problems: Problem[] } | { kind: "clear"; minutes: number } | null;

/** What to post after a read, and the next state. Pure. */
export function step(state: WatchState, now: Problem[], at: number, limits: Limits = LIMITS): { state: WatchState; post: Post } {
  if (now.length > 0) {
    if (state.posted.length === 0) {
      return { state: { posted: now.map((p) => p.key), since: at, clearRun: 0 }, post: { kind: "alert", problems: now } };
    }
    const added = now.filter((p) => !state.posted.includes(p.key));
    const next = { ...state, posted: [...state.posted, ...added.map((p) => p.key)], clearRun: 0 };
    return { state: next, post: added.length ? { kind: "more", problems: added } : null };
  }
  if (state.posted.length === 0) return { state, post: null };
  const clearRun = state.clearRun + 1;
  if (clearRun < limits.clearStreak) return { state: { ...state, clearRun }, post: null };
  const minutes = Math.max(1, Math.round((at - (state.since ?? at)) / 60_000));
  return { state: IDLE, post: { kind: "clear", minutes } };
}

/** The latest numbers, for the line under every note. */
export function nowLine(samples: readonly Sample[], limits: Limits = LIMITS): string | null {
  const h = [...samples].reverse().find((s) => s.health)?.health;
  if (!h) return null;
  const saves = saveAverage(samples, limits.saveWindow);
  return DB_WATCH.now({ connections: h.connections, max: h.max_connections, active: h.active, boardKb: h.biggest_board_kb, saveMs: saves?.ms ?? null });
}

export function noteText(post: NonNullable<Post>, samples: readonly Sample[]): string {
  let lines: string[];
  if (post.kind === "clear") lines = [DB_WATCH.clear(post.minutes)];
  else lines = [post.kind === "alert" ? DB_WATCH.alert : DB_WATCH.more, ...post.problems.map((p) => `• ${p.text}`)];
  const numbers = nowLine(samples);
  return [...lines, ...(numbers ? [numbers] : [])].join("\n");
}

export interface AlertTarget {
  channelId: string;
  /** That guild's Host role, tagged on every ⚠️ note; null when staff have not set it. */
  hostRole: string | null;
}

/** Where the notes go: the first event guild's staff channel (else the first guild with one). */
export async function alertTarget(rt: ElementalRuntime, channelFor: (s: ElementalSettings) => string | null): Promise<AlertTarget | null> {
  let fallback: AlertTarget | null = null;
  for (const guildId of rt.env.guildIds) {
    // In an outage longer than the settings cache, get() needs the database:
    // fall back to the last settings read, so the note still finds its channel.
    const settings = await rt.settings.get(guildId).catch(() => rt.settings.peek(guildId) ?? null);
    const channelId = settings ? channelFor(settings) : null;
    if (!settings || !channelId) continue;
    const target = { channelId, hostRole: roleId(settings, "host") };
    if (settings.editionKind === "event") return target;
    fallback ??= target;
  }
  return fallback;
}

export interface DbWatchOptions {
  /** schedule.ts staffChannel: the staff mirror channel, else #reports. */
  channelFor: (s: ElementalSettings) => string | null;
  now?: () => number;
  limits?: Limits;
  /** Tests replace the Discord post. roles: the role IDs the post may ping. */
  post?: (channelId: string, content: string, roles: string[]) => Promise<void>;
  sleep?: (ms: number) => Promise<void>;
}

export interface DbWatch {
  /** One read and whatever it posts. Never throws. */
  tick(): Promise<void>;
}

export function createDbWatch(rt: ElementalRuntime, opts: DbWatchOptions): DbWatch {
  const now = opts.now ?? Date.now;
  const limits = opts.limits ?? LIMITS;
  const keep = Math.max(limits.streak, limits.clearStreak, limits.saveWindow + 2);
  const samples: Sample[] = [];
  let state: WatchState = IDLE;
  let missingLogged = false;

  const post =
    opts.post ??
    (async (channelId: string, content: string, roles: string[]) => {
      await withRetry(() => rt.client.rest.post(Routes.channelMessages(channelId), { body: { content, allowed_mentions: { parse: [], roles } } }), {
        maxAttempts: DISCORD_ATTEMPTS,
        sleep: opts.sleep,
      });
    });

  async function read(): Promise<Sample> {
    const started = now();
    try {
      const health = parseHealth(await rt.api.call<unknown>(DB_WATCH_FN));
      return { at: started, ms: now() - started, ok: true, health };
    } catch (error) {
      if (!(error instanceof ElementalDbError && error.sqlstate === MISSING_FUNCTION)) return { at: started, ms: now() - started, ok: false, health: null };
      if (!missingLogged) console.log(`[elemental] db watch: ${DB_WATCH_FN} not in the database yet; timing a settings read instead`);
      missingLogged = true;
    }
    // Fallback while the migration isn't pushed: a settings read still says "answering" and how fast.
    const fallbackStart = now();
    try {
      await Promise.all(rt.env.guildIds.map((id) => rt.settings.refresh(id)));
      return { at: started, ms: now() - fallbackStart, ok: true, health: null };
    } catch {
      return { at: started, ms: now() - fallbackStart, ok: false, health: null };
    }
  }

  /** tagHost: ping the Host role (⚠️ notes); the restart note and the all-clear stay quiet. */
  async function send(content: string, what: string, tagHost: boolean): Promise<void> {
    try {
      const target = await alertTarget(rt, opts.channelFor);
      if (!target) {
        console.error(`[elemental] db watch: ${what} not posted (no staff channel)`);
        return;
      }
      const host = tagHost ? target.hostRole : null;
      await post(target.channelId, host ? `<@&${host}> ${content}` : content, host ? [host] : []);
      if (tagHost) {
        const at = now();
        alertTimes = alertTimes.filter((t) => t > at - ALERT_KEEP_MS);
        alertTimes.push(at);
      }
      console.log(`[elemental] db watch: ${what} posted`);
    } catch (error) {
      console.error(`[elemental] db watch: ${what} not posted (${(error as Error)?.name ?? "error"})`);
    }
  }

  let running = false;
  async function tick(): Promise<void> {
    if (running) return;
    running = true;
    try {
      const sample = await read();
      const prev = [...samples].reverse().find((s) => s.health)?.health;
      samples.push(sample);
      while (samples.length > keep) samples.shift();

      if (prev?.started_at && sample.health?.started_at && prev.started_at !== sample.health.started_at) {
        await send(DB_WATCH.restarted, "restart note", false);
      }
      const result = step(state, problemsIn(samples, limits), sample.at, limits);
      state = result.state;
      if (result.post) {
        const what = result.post.kind === "clear" ? "all-clear" : `${result.post.kind} (${result.post.problems.map((p) => p.key).join(", ")})`;
        await send(noteText(result.post, samples), what, result.post.kind !== "clear");
      }
    } catch (error) {
      console.error(`[elemental] db watch: read skipped (${(error as Error)?.name ?? "error"})`);
    } finally {
      running = false;
    }
  }

  return { tick };
}

/** Reads now and every DB_WATCH_INTERVAL_MS until stopped. */
export function startDbWatch(rt: ElementalRuntime, opts: DbWatchOptions): StopFn {
  if (rt.env.dbWatch === false) {
    console.log("[elemental] db watch off (ELEMENTAL_DB_WATCH=off)");
    return () => undefined;
  }
  const watch = createDbWatch(rt, opts);
  void watch.tick();
  const timer = setInterval(() => void watch.tick(), DB_WATCH_INTERVAL_MS);
  timer.unref?.();
  return () => clearInterval(timer);
}
