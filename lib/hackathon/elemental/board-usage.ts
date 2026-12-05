import { plotLabel } from "@/lib/elemental/board/contract";
import { isElementKey, type ElementKey } from "@/lib/elemental/core/elements";
import { addBangkokDays, atBangkok, type BangkokDay, type BangkokTime } from "@/lib/elemental/core/time";

/**
 * Pure shaping for the staff board usage page (/admin/hackathon/elemental/usage).
 * The numbers come from elemental_admin_usage and elemental_admin_db_health
 * (migration 20261205230000), which count an edit exactly like the check-in
 * rule: a save on the team's own board by one of the team's own students.
 *
 * Numbers, slots and elements only: no names, nothing a student wrote.
 */

/** Boards went live on 4 Dec; Demo Day is 12 Dec. The history runs over both. */
export const USAGE_FROM: BangkokDay = "2026-12-04";
export const USAGE_TO: BangkokDay = "2026-12-12";
/** The founder goal (2026-12-05): fewer than this many zero-edit teams a day by the hand-in. */
export const ZERO_TEAMS_GOAL = 5;
export const HAND_IN_DAY: BangkokDay = "2026-12-10";

/** Edits a team made today: 0 is quiet, up to 20 light, more active (the founder's own cut, 2026-12-05). */
export const LIGHT_MAX_EDITS = 20;

/**
 * The bot watchdog's limits (bot/src/elemental/dbWatch.ts LIMITS), for one
 * read. The bot waits for 3 reads in a row; this page shows the read now. A
 * jest test keeps these equal to the bot's.
 */
export const DB_LIMITS = {
  slowMs: 3_000,
  connectionsShare: 0.85,
  stuck: 3,
} as const;

/** Things that went wrong, marked on the history and today's chart. Bangkok times. */
export interface UsageIncident {
  day: BangkokDay;
  from: BangkokTime;
  to: BangkokTime;
  label: string;
}

export const USAGE_INCIDENTS: readonly UsageIncident[] = [
  // dbWatch.ts: prod Postgres stalled and calls timed out.
  { day: "2026-12-04", from: "21:50", to: "22:30", label: "Database stalled" },
  { day: "2026-12-05", from: "13:17", to: "13:35", label: "Outage" },
];

export interface UsageTeam {
  /** elemental_teams.id: a React key only, never shown. */
  teamId: string;
  slot: number;
  element: ElementKey;
  /** The team's students (elemental_members, not staff). */
  teamSize: number;
  editsToday: number;
  edits24h: number;
  editors24h: number;
  lastEditAt: string | null;
  /** Edits per Bangkok day, the 7 days ending today, oldest first. */
  days7: number[];
}

export interface UsageHistoryDay {
  day: BangkokDay;
  edits: number;
  activeTeams: number;
  editors: number;
  liveTeams: number;
}

export interface UsageSnapshot {
  today: BangkokDay;
  live: { editors10m: number; teams10m: number; bucketsToday: number[] };
  teams: UsageTeam[];
  history: UsageHistoryDay[];
}

export interface DbHealthRead {
  connections: number;
  maxConnections: number;
  active: number;
  stuck: number;
  lockWaits: number;
  startedAt: string;
  /** How long the read took, measured by the page. */
  readMs: number;
}

/** A finite number, also from a numeric string (bigints arrive as strings); else null. */
function num(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string" || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function count(v: unknown): number {
  const n = num(v);
  return n === null ? 0 : Math.max(0, Math.round(n));
}

function counts(v: unknown): number[] {
  return Array.isArray(v) ? v.map(count) : [];
}

function obj(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

/** elemental_admin_usage's jsonb, checked; null when it is not that shape. Rows that are not teams are dropped. */
export function parseUsage(raw: unknown): UsageSnapshot | null {
  const r = obj(raw);
  const live = obj(r?.live);
  if (!r || !live || typeof r.today !== "string" || !Array.isArray(r.teams) || !Array.isArray(r.history)) return null;
  const teams: UsageTeam[] = [];
  for (const t of r.teams) {
    const x = obj(t);
    const slot = num(x?.slot);
    if (!x || typeof x.team_id !== "string" || slot === null || !isElementKey(x.element)) continue;
    const days7 = counts(x.days_7);
    teams.push({
      teamId: x.team_id,
      slot,
      element: x.element,
      teamSize: count(x.team_size),
      editsToday: count(x.edits_today),
      edits24h: count(x.edits_24h),
      editors24h: count(x.editors_24h),
      lastEditAt: typeof x.last_edit_at === "string" ? x.last_edit_at : null,
      days7: days7.length === 7 ? days7 : [...Array(Math.max(0, 7 - days7.length)).fill(0), ...days7].slice(-7),
    });
  }
  const history: UsageHistoryDay[] = [];
  for (const h of r.history) {
    const x = obj(h);
    if (!x || typeof x.day !== "string") continue;
    history.push({
      day: x.day,
      edits: count(x.edits),
      activeTeams: count(x.active_teams),
      editors: count(x.editors),
      liveTeams: count(x.live_teams),
    });
  }
  return {
    today: r.today,
    live: { editors10m: count(live.editors_10m), teams10m: count(live.teams_10m), bucketsToday: counts(live.buckets_today) },
    teams,
    history,
  };
}

/** elemental_admin_db_health's jsonb plus the read time; null when it is not that shape. */
export function parseDbHealth(raw: unknown, readMs: number): DbHealthRead | null {
  const r = obj(raw);
  const connections = num(r?.connections);
  const max = num(r?.max_connections);
  if (!r || connections === null || max === null || max <= 0) return null;
  return {
    connections,
    maxConnections: max,
    active: count(r.active),
    stuck: count(r.stuck),
    lockWaits: count(r.lock_waits),
    startedAt: typeof r.started_at === "string" ? r.started_at : "",
    readMs: Math.max(0, Math.round(readMs)),
  };
}

export type DbTone = "ok" | "warn";

/** The watchdog's checks on this one read: what is wrong now, if anything. */
export function dbState(h: DbHealthRead): { tone: DbTone; problems: string[] } {
  const problems: string[] = [];
  if (h.readMs >= DB_LIMITS.slowMs) problems.push(`slow: the read took ${(h.readMs / 1000).toFixed(1)}s`);
  if (h.connections >= Math.ceil(h.maxConnections * DB_LIMITS.connectionsShare)) {
    problems.push(`connections nearly full: ${h.connections} of ${h.maxConnections}`);
  }
  if (h.stuck >= DB_LIMITS.stuck) problems.push(`${h.stuck} queries running over 30s`);
  return { tone: problems.length ? "warn" : "ok", problems };
}

export type TeamTone = "zero" | "light" | "active";

export function teamTone(editsToday: number): TeamTone {
  if (editsToday <= 0) return "zero";
  return editsToday <= LIGHT_MAX_EDITS ? "light" : "active";
}

/** "แปลง 03": the team's plot number as staff and students say it. */
export function plotName(slot: number): string {
  return `แปลง ${String(slot).padStart(2, "0")}`;
}

/** The team's row on /admin/hackathon/elemental/boards (BoardsSection gives each row this id). */
export function boardsRowHref(element: ElementKey, slot: number): string {
  return `/admin/hackathon/elemental/boards#${boardsRowId(element, slot)}`;
}

export function boardsRowId(element: string, slot: number): string {
  return `plot-${plotLabel(element, slot)}`;
}

/**
 * Quiet teams on top: fewest edits today, then fewest in 24 hours, then the
 * longest since the last edit (never first), then plot order.
 */
export function sortQuietFirst(teams: readonly UsageTeam[]): UsageTeam[] {
  const last = (t: UsageTeam) => (t.lastEditAt ? Date.parse(t.lastEditAt) || 0 : -Infinity);
  return [...teams].sort(
    (a, b) =>
      a.editsToday - b.editsToday ||
      a.edits24h - b.edits24h ||
      last(a) - last(b) ||
      a.slot - b.slot,
  );
}

export type ElementFilter = ElementKey | "all";

export function filterByElement(teams: readonly UsageTeam[], filter: ElementFilter): UsageTeam[] {
  return filter === "all" ? [...teams] : teams.filter((t) => t.element === filter);
}

export function toneCounts(teams: readonly UsageTeam[]): Record<TeamTone, number> {
  const out: Record<TeamTone, number> = { zero: 0, light: 0, active: 0 };
  for (const t of teams) out[teamTone(t.editsToday)] += 1;
  return out;
}

/**
 * Bar heights for a sparkline, 0 to `height`, scaled to the largest value. A
 * day with any edit is at least 1 high, so one edit never looks like none.
 */
export function sparkBars(values: readonly number[], height: number): number[] {
  const max = Math.max(0, ...values);
  if (max <= 0) return values.map(() => 0);
  return values.map((v) => (v <= 0 ? 0 : Math.max(1, Math.round((v / max) * height))));
}

/** "now", "12 min ago", "3 h ago", "2 days ago", or "never". */
export function sinceLabel(at: string | null, nowMs: number): string {
  if (!at) return "never";
  const ms = nowMs - Date.parse(at);
  if (!Number.isFinite(ms)) return "never";
  const min = Math.floor(ms / 60_000);
  if (min < 1) return "now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? "day" : "days"} ago`;
}

export type HistoryStatus = "past" | "today" | "upcoming";

export interface HistoryRow {
  day: BangkokDay;
  status: HistoryStatus;
  edits: number | null;
  activeTeams: number | null;
  zeroTeams: number | null;
  editors: number | null;
  liveTeams: number | null;
  incidents: UsageIncident[];
}

/** One row per day from `from` to `to`: the database's numbers up to today, empty after. */
export function buildHistoryRows(
  history: readonly UsageHistoryDay[],
  today: BangkokDay,
  incidents: readonly UsageIncident[] = USAGE_INCIDENTS,
  from: BangkokDay = USAGE_FROM,
  to: BangkokDay = USAGE_TO,
): HistoryRow[] {
  const byDay = new Map(history.map((h) => [h.day, h]));
  const rows: HistoryRow[] = [];
  for (let day = from; day <= to; day = addBangkokDays(day, 1)) {
    const status: HistoryStatus = day < today ? "past" : day === today ? "today" : "upcoming";
    const h = status === "upcoming" ? undefined : byDay.get(day);
    rows.push({
      day,
      status,
      edits: h ? h.edits : null,
      activeTeams: h ? h.activeTeams : null,
      zeroTeams: h ? Math.max(0, h.liveTeams - h.activeTeams) : null,
      editors: h ? h.editors : null,
      liveTeams: h ? h.liveTeams : null,
      incidents: incidents.filter((i) => i.day === day),
    });
  }
  return rows;
}

/** Today's 10-minute bucket range (first and last index, both included) for each incident on that day. */
export function incidentBuckets(
  incidents: readonly UsageIncident[],
  today: BangkokDay,
): { from: number; to: number; label: string }[] {
  const midnight = atBangkok(today, "00:00").getTime();
  return incidents
    .filter((i) => i.day === today)
    .map((i) => ({
      from: Math.floor((atBangkok(i.day, i.from).getTime() - midnight) / 600_000),
      to: Math.max(0, Math.ceil((atBangkok(i.day, i.to).getTime() - midnight) / 600_000) - 1),
      label: `${i.label} ${i.from} to ${i.to}`,
    }));
}
