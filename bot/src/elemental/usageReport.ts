import { Routes } from "discord.js";

import { atBangkok, bangkokDay, bangkokTime } from "../../../lib/elemental/core/time";
import { ElementalDbError } from "./api";
import { canvasLib, FONT } from "./board";
import type { ElementalRuntime, ElementalSettings, StopFn } from "./context";
import { thaiDay, USAGE_REPORT, type BangkokMoment, type CaptionNumbers } from "./copy/usageReport";
import { dbWatchAlerts } from "./dbWatch";
import { withRetry } from "./queue";

/**
 * The daily usage report (Big, 2026-12-05). The whiteboards went down on
 * 5 Dec from 13:17 to 13:35 Bangkok time (Linear HAC-115), and staff want to
 * see the load each day. At 22:00 Bangkok time the bot posts one chart of the
 * board saves per ten minutes over the 24 hours before it (22:00 the day
 * before to 22:00 today, so no hour goes uncounted) to the staff channel the
 * database watchdog uses (dbWatch.ts), with a short caption: saves, people and
 * boards, the busiest ten minutes, and the watchdog's alerts in those hours.
 *
 * Counts come from elemental_bot_usage_window (migration 20261205180000): the
 * saves that changed something on this edition's Elemental boards. Before the
 * migration is pushed the function is missing: the bot logs that once and
 * skips the post that day.
 *
 * A restart only schedules the next 22:00, so a day is never posted twice.
 * The window always ends at the scheduled 22:00, even when the timer wakes
 * late; a wake more than two hours late skips that night. It runs to
 * ELEMENTAL_USAGE_REPORT_UNTIL, else the last day of the event's schedule,
 * else Demo Day (2026-12-12), inclusive. Off with
 * ELEMENTAL_USAGE_REPORT=off. Numbers only, in posts and logs. Never throws.
 */

export const USAGE_FN = "elemental_bot_usage_window";
export const REPORT_TIME = "22:00";
/** Demo Day: the last report when neither the env nor the schedule says. */
export const DEFAULT_UNTIL = "2026-12-12";
export const BUCKETS = 144;
const BUCKET_MS = 10 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
/** A timer that wakes later than this after its 22:00 skips that night's report. */
export const MAX_LATE_MS = 2 * 60 * 60_000;
/** undefined_function: the migration is not pushed yet. */
const MISSING_FUNCTION = "42883";
const DISCORD_ATTEMPTS = 3;

export interface UsageWindow {
  /** Saves per ten minutes from the window's start, 144 of them. */
  buckets: number[];
  changes: number;
  users: number;
  boards: number;
}

/** A finite, non-negative number, also from a numeric string (bigints arrive as strings); else null. */
function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** The function's jsonb as numbers; null when it isn't the expected shape. */
export function parseUsage(raw: unknown): UsageWindow | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!Array.isArray(r.buckets) || r.buckets.length !== BUCKETS) return null;
  const buckets = r.buckets.map(num);
  if (buckets.some((b) => b === null)) return null;
  const changes = num(r.changes);
  const users = num(r.users);
  const boards = num(r.boards);
  if (changes === null || users === null || boards === null) return null;
  return { buckets: buckets as number[], changes, users, boards };
}

/** The next 22:00 Bangkok time strictly after `nowMs`. Bangkok is UTC+7 with no daylight saving. */
export function nextRunAt(nowMs: number, time: string = REPORT_TIME): number {
  const today = atBangkok(bangkokDay(nowMs), time).getTime();
  return today > nowMs ? today : today + DAY_MS;
}

/** The report's 24 hours: from (in) to until (out). */
export function windowOf(untilMs: number): { from: number; until: number } {
  return { from: untilMs - DAY_MS, until: untilMs };
}

/** A Bangkok wall-clock moment of an instant. */
export function bangkokMoment(atMs: number): BangkokMoment {
  return { day: bangkokDay(atMs), time: bangkokTime(atMs) };
}

/** Which ten-minute bucket of the window starting at `fromMs` an instant falls in, 0 to 143. */
export function bucketOf(atMs: number, fromMs: number): number {
  return Math.min(BUCKETS - 1, Math.max(0, Math.floor((atMs - fromMs) / BUCKET_MS)));
}

/** Bucket k of the window starting at `fromMs`: its Bangkok day and "HH:MM" to "HH:MM". */
export function bucketTimes(k: number, fromMs: number): { day: string; from: string; to: string } {
  const start = fromMs + k * BUCKET_MS;
  return { day: bangkokDay(start), from: bangkokTime(start), to: bangkokTime(start + BUCKET_MS) };
}

/** The busiest bucket (the earliest on a tie), null when every bucket is 0. */
export function peakOf(buckets: readonly number[]): { k: number; count: number } | null {
  let best: { k: number; count: number } | null = null;
  buckets.forEach((count, k) => {
    if (count > 0 && (!best || count > best.count)) best = { k, count };
  });
  return best;
}

/** The report's last Bangkok day: the env's, else the schedule's last day, else Demo Day. */
export function reportUntil(envUntil: string | undefined, schedule: Record<string, unknown> | null | undefined): string {
  if (envUntil) return envUntil;
  const days = Object.keys(schedule ?? {}).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
  return days[days.length - 1] ?? DEFAULT_UNTIL;
}

/** Whether `day` is on or before `until` (both "YYYY-MM-DD"). */
export function reportOn(day: string, until: string): boolean {
  return day <= until;
}

export function captionNumbers(fromMs: number, untilMs: number, usage: UsageWindow, alerts: CaptionNumbers["alerts"]): CaptionNumbers {
  const peak = peakOf(usage.buckets);
  return {
    from: bangkokMoment(fromMs),
    until: bangkokMoment(untilMs),
    changes: usage.changes,
    users: usage.users,
    boards: usage.boards,
    peak: peak ? { ...bucketTimes(peak.k, fromMs), count: peak.count } : null,
    alerts,
  };
}

// ---------------------------------------------------------------------------
// The chart: plain bars on white, one colour, gridlines, Bangkok hours along
// the bottom from 22:00 to 22:00, and a dashed line at midnight.
// ---------------------------------------------------------------------------

export const CHART = { width: 1200, height: 560, left: 72, right: 28, top: 70, bottom: 70 } as const;
const INK = { bg: "#ffffff", text: "#1f2937", soft: "#6b7280", grid: "#e5e7eb", axis: "#9ca3af", bar: "#2f5a3c", midnight: "#6b7280" } as const;

/** A round axis top at or above `max`, and its step: 1, 2 or 5 times a power of ten. */
export function niceScale(max: number, ticks = 4): { top: number; step: number } {
  if (max <= 0) return { top: ticks, step: 1 };
  const raw = max / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow);
  const top = Math.max(step, Math.ceil(max / step) * step);
  return { top, step: Math.max(1, step) };
}

export interface ChartInput {
  /** The window's start (epoch ms); bucket k starts k * 10 minutes after it. */
  from: number;
  buckets: readonly number[];
}

/** The bucket edges (0 to 144) on a whole even Bangkok hour with their "HH" label, and the edge at midnight inside the window. */
export function chartTicks(fromMs: number): { ticks: { j: number; label: string }[]; midnight: { j: number; day: string } | null } {
  const ticks: { j: number; label: string }[] = [];
  let midnight: { j: number; day: string } | null = null;
  for (let j = 0; j <= BUCKETS; j++) {
    const at = fromMs + j * BUCKET_MS;
    const [hh, mm] = bangkokTime(at).split(":");
    if (mm !== "00") continue;
    if (Number(hh) % 2 === 0) ticks.push({ j, label: hh });
    if (hh === "00" && j > 0 && j < BUCKETS) midnight = { j, day: bangkokDay(at) };
  }
  return { ticks, midnight };
}

/** Numbers in, PNG out. Pure apart from loading the canvas module and its Thai font. */
export function renderUsageChart(input: ChartInput): Buffer {
  const { width, height, left, right, top, bottom } = CHART;
  const canvas = canvasLib().createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  const plotW = width - left - right;
  const plotH = height - top - bottom;
  const buckets = Array.from({ length: BUCKETS }, (_, k) => Math.max(0, Number(input.buckets[k]) || 0));
  const { top: yTop, step } = niceScale(Math.max(...buckets));
  const slot = plotW / BUCKETS;
  const y = (v: number) => top + plotH - (v / yTop) * plotH;
  const font = (size: number, bold = false) => `${bold ? 700 : 500} ${size}px "${FONT}"`;

  ctx.fillStyle = INK.bg;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = INK.text;
  ctx.font = font(24, true);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(USAGE_REPORT.chart.title(bangkokMoment(input.from), bangkokMoment(input.from + DAY_MS)), left, 40);
  const { ticks, midnight } = chartTicks(input.from);

  // Gridlines and counts up the left.
  ctx.font = font(15);
  ctx.textAlign = "right";
  ctx.textBaseline = "middle";
  for (let v = 0; v <= yTop; v += step) {
    ctx.strokeStyle = v === 0 ? INK.axis : INK.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, Math.round(y(v)) + 0.5);
    ctx.lineTo(width - right, Math.round(y(v)) + 0.5);
    ctx.stroke();
    ctx.fillStyle = INK.soft;
    ctx.fillText(v.toLocaleString("en-US"), left - 10, y(v));
  }
  ctx.save();
  ctx.translate(20, top + plotH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.textAlign = "center";
  ctx.fillText(USAGE_REPORT.chart.yLabel, 0, 0);
  ctx.restore();

  // Bars.
  ctx.fillStyle = INK.bar;
  const barW = Math.max(1, slot - 2);
  buckets.forEach((v, k) => {
    if (v <= 0) return;
    const h = Math.max(1, (v / yTop) * plotH);
    ctx.fillRect(left + k * slot + 1, top + plotH - h, barW, h);
  });

  // Midnight: a dashed line with the new day's date at its top.
  if (midnight) {
    const x = Math.round(left + midnight.j * slot) + 0.5;
    ctx.save();
    ctx.strokeStyle = INK.midnight;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(x, top - 6);
    ctx.lineTo(x, top + plotH);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = INK.soft;
    ctx.font = font(14);
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(`00:00 ${thaiDay(midnight.day)}`, x + 6, top - 4);
  }

  // Bangkok hours along the bottom, every two hours, 22 to 22.
  ctx.fillStyle = INK.soft;
  ctx.font = font(15);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (const { j, label } of ticks) {
    const x = left + j * slot;
    ctx.fillRect(Math.round(x), top + plotH, 1, 6);
    ctx.fillText(label, x, top + plotH + 10);
  }
  ctx.fillText(USAGE_REPORT.chart.xLabel, left + plotW / 2, top + plotH + 36);

  return canvas.toBuffer("image/png");
}

// ---------------------------------------------------------------------------
// The job.
// ---------------------------------------------------------------------------

export interface ReportTarget {
  channelId: string;
  edition: string;
  schedule: ElementalSettings["schedule"];
  /** True for an event guild; false for the fallback (a rehearsal or other guild). */
  event: boolean;
}

/** The first event guild's staff channel (else the first guild with one), as dbWatch.ts alertTarget picks it. */
export async function reportTarget(rt: ElementalRuntime, channelFor: (s: ElementalSettings) => string | null): Promise<ReportTarget | null> {
  let fallback: ReportTarget | null = null;
  for (const guildId of rt.env.guildIds) {
    const settings = await rt.settings.get(guildId).catch(() => rt.settings.peek(guildId) ?? null);
    const channelId = settings ? channelFor(settings) : null;
    if (!settings || !channelId) continue;
    const target = { channelId, edition: settings.edition, schedule: settings.schedule, event: settings.editionKind === "event" };
    if (target.event) return target;
    fallback ??= target;
  }
  return fallback;
}

export interface ReportFile {
  name: string;
  data: Buffer;
  description: string;
}

export interface UsageReportOptions {
  /** schedule.ts staffChannel: the staff mirror channel, else #reports. */
  channelFor: (s: ElementalSettings) => string | null;
  now?: () => number;
  /** Tests replace the Discord post. */
  post?: (channelId: string, content: string, file: ReportFile | null, nonce: string) => Promise<void>;
  /** Tests replace the chart. */
  render?: (input: ChartInput) => Buffer;
  sleep?: (ms: number) => Promise<void>;
}

export type RunOutcome = "posted" | "ended" | "skipped" | "failed";

export interface UsageReport {
  /**
   * Posts the report for the 24 hours ending at `until` (default now): the
   * scheduled 22:00, never the moment the timer woke. Never throws.
   */
  run(until?: number): Promise<RunOutcome>;
}

export function createUsageReport(rt: ElementalRuntime, opts: UsageReportOptions): UsageReport {
  const now = opts.now ?? (() => Date.now());
  const render = opts.render ?? renderUsageChart;
  // The watchdog's alert count lives in memory and starts with the bot.
  const countingSince = now();
  let missingLogged = false;

  const post =
    opts.post ??
    (async (channelId: string, content: string, file: ReportFile | null, nonce: string) => {
      const body = {
        content,
        allowed_mentions: { parse: [] },
        nonce,
        enforce_nonce: true,
        ...(file ? { attachments: [{ id: 0, filename: file.name, description: file.description }] } : {}),
      };
      const files = file ? [{ name: file.name, data: file.data, contentType: "image/png" }] : undefined;
      await withRetry(() => rt.client.rest.post(Routes.channelMessages(channelId), { body, ...(files ? { files } : {}) }), {
        maxAttempts: DISCORD_ATTEMPTS,
        sleep: opts.sleep,
      });
    });

  async function run(untilMs: number = now()): Promise<RunOutcome> {
    const day = bangkokDay(untilMs);
    const { from } = windowOf(untilMs);
    try {
      const target = await reportTarget(rt, opts.channelFor);
      if (!target) {
        console.error(`[elemental] usage report: ${day} not posted (no staff channel)`);
        return "skipped";
      }
      const lastDay = reportUntil(rt.env.usageReportUntil, target.schedule);
      if (!reportOn(day, lastDay)) {
        // Only the env or an event guild's schedule can end the report. A
        // fallback guild (picked while the event's settings failed) skips.
        if (rt.env.usageReportUntil || target.event) {
          console.log(`[elemental] usage report: ended (last day ${lastDay})`);
          return "ended";
        }
        console.log(`[elemental] usage report: ${day} not posted (past ${lastDay} on a non-event guild; keeps checking)`);
        return "skipped";
      }

      let raw: unknown;
      try {
        raw = await rt.api.call<unknown>(USAGE_FN, target.edition, new Date(untilMs).toISOString());
      } catch (error) {
        if (error instanceof ElementalDbError && error.sqlstate === MISSING_FUNCTION) {
          if (!missingLogged) console.log(`[elemental] usage report: ${USAGE_FN} not in the database yet; no report until it is`);
          missingLogged = true;
          return "skipped";
        }
        console.error(`[elemental] usage report: ${day} not posted (read failed: ${(error as Error)?.name ?? "error"})`);
        return "failed";
      }
      const usage = parseUsage(raw);
      if (!usage) {
        console.error(`[elemental] usage report: ${day} not posted (unexpected shape)`);
        return "failed";
      }

      const alerts =
        rt.env.dbWatch === false ? null : { count: dbWatchAlerts(from, untilMs), since: countingSince > from ? bangkokTime(countingSince) : null };
      const content = USAGE_REPORT.caption(captionNumbers(from, untilMs, usage, alerts));

      let file: ReportFile | null = null;
      try {
        file = {
          name: `usage-${day}.png`,
          data: render({ from, buckets: usage.buckets }),
          description: USAGE_REPORT.alt(bangkokMoment(from), bangkokMoment(untilMs)),
        };
      } catch (error) {
        // A chart that fails to draw never costs the numbers: post the caption alone.
        console.error(`[elemental] usage report: chart not drawn (${(error as Error)?.name ?? "error"})`);
      }

      await post(target.channelId, content, file, `usage-${day.replace(/-/g, "")}`);
      const peak = peakOf(usage.buckets);
      console.log(
        `[elemental] usage report: ${day} posted (changes ${usage.changes}, users ${usage.users}, boards ${usage.boards}, peak ${peak ? `${bucketTimes(peak.k, from).from} ${peak.count}` : "none"})`
      );
      return "posted";
    } catch (error) {
      console.error(`[elemental] usage report: ${day} not posted (${(error as Error)?.name ?? "error"})`);
      return "failed";
    }
  }

  return { run };
}

/**
 * Posts at the next 22:00 Bangkok time and every day after, until the last
 * day passes. A restart only arms the next 22:00: never a catch-up post. The
 * report covers the 24 hours ending at the scheduled 22:00, and a wake more
 * than MAX_LATE_MS late (say the host slept past midnight) skips that night.
 */
export function startUsageReport(rt: ElementalRuntime, opts: UsageReportOptions): StopFn {
  if (rt.env.usageReport === false) {
    console.log("[elemental] usage report off (ELEMENTAL_USAGE_REPORT=off)");
    return () => undefined;
  }
  const now = opts.now ?? (() => Date.now());
  const report = createUsageReport(rt, { ...opts, now });
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let lastDay: string | null = null;

  const arm = (target: number) => {
    if (stopped) return;
    timer = setTimeout(() => void fire(target), Math.max(0, target - now()));
    timer.unref?.();
  };

  const fire = async (target: number) => {
    if (stopped) return;
    const t = now();
    // A timer that wakes early waits for its time; each day posts at most once.
    if (t < target) return arm(target);
    const day = bangkokDay(target);
    let outcome: RunOutcome = "skipped";
    if (t - target > MAX_LATE_MS) {
      console.log(`[elemental] usage report: ${day} not posted (timer woke ${Math.round((t - target) / 60_000)} min late)`);
    } else if (day !== lastDay) {
      lastDay = day;
      outcome = await report.run(target);
    }
    if (outcome === "ended") return;
    arm(nextRunAt(Math.max(now(), target)));
  };

  arm(nextRunAt(now()));
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
}
