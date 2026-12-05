import { Routes } from "discord.js";

import { atBangkok, bangkokDay, bangkokTime } from "../../../lib/elemental/core/time";
import { ElementalDbError } from "./api";
import { canvasLib, FONT } from "./board";
import type { ElementalRuntime, ElementalSettings, StopFn } from "./context";
import { USAGE_REPORT, type CaptionNumbers } from "./copy/usageReport";
import { dbWatchAlerts } from "./dbWatch";
import { withRetry } from "./queue";

/**
 * The daily usage report (Big, 2026-12-05). The whiteboards went down on
 * 5 Dec from 13:17 to 13:35 Bangkok time (Linear HAC-115), and staff want to
 * see the load each day. At 22:00 Bangkok time the bot posts one chart of the
 * day's board saves per ten minutes to the staff channel the database
 * watchdog uses (dbWatch.ts), with a short caption: saves, people and boards,
 * the busiest ten minutes, and the watchdog's alerts so far today.
 *
 * Counts come from elemental_bot_usage_day (migration 20261205180000): the
 * saves that changed something on this edition's Elemental boards. Before the
 * migration is pushed the function is missing: the bot logs that once and
 * skips the post that day.
 *
 * A restart only schedules the next 22:00, so a day is never posted twice.
 * It runs to ELEMENTAL_USAGE_REPORT_UNTIL, else the last day of the event's
 * schedule, else Demo Day (2026-12-12), inclusive. Off with
 * ELEMENTAL_USAGE_REPORT=off. Numbers only, in posts and logs. Never throws.
 */

export const USAGE_FN = "elemental_bot_usage_day";
export const REPORT_TIME = "22:00";
/** Demo Day: the last report when neither the env nor the schedule says. */
export const DEFAULT_UNTIL = "2026-12-12";
export const BUCKETS = 144;
const BUCKET_MS = 10 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
/** undefined_function: the migration is not pushed yet. */
const MISSING_FUNCTION = "42883";
const DISCORD_ATTEMPTS = 3;

export interface UsageDay {
  /** Saves per ten minutes from 00:00 Bangkok time, 144 of them. */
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
export function parseUsage(raw: unknown): UsageDay | null {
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

/** Which ten-minute bucket of its Bangkok day an instant falls in, 0 to 143. */
export function bucketOf(atMs: number): number {
  const start = atBangkok(bangkokDay(atMs), "00:00").getTime();
  return Math.min(BUCKETS - 1, Math.floor((atMs - start) / BUCKET_MS));
}

/** Bucket k as "HH:MM" to "HH:MM" (the last one ends at "24:00"). */
export function bucketTimes(k: number): { from: string; to: string } {
  const hhmm = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  return { from: hhmm(k * 10), to: hhmm(k * 10 + 10) };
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

export function captionNumbers(day: string, at: number, usage: UsageDay, alerts: CaptionNumbers["alerts"]): CaptionNumbers {
  const peak = peakOf(usage.buckets);
  return {
    day,
    until: bangkokTime(at),
    changes: usage.changes,
    users: usage.users,
    boards: usage.boards,
    peak: peak ? { ...bucketTimes(peak.k), count: peak.count } : null,
    alerts,
  };
}

// ---------------------------------------------------------------------------
// The chart: plain bars on white, one colour, gridlines, hours along the bottom.
// ---------------------------------------------------------------------------

export const CHART = { width: 1200, height: 560, left: 72, right: 28, top: 70, bottom: 70 } as const;
const INK = { bg: "#ffffff", text: "#1f2937", soft: "#6b7280", grid: "#e5e7eb", axis: "#9ca3af", bar: "#2f5a3c", later: "#f3f4f6" } as const;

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
  day: string;
  buckets: readonly number[];
  /** Buckets from here on haven't happened yet when the report posts; drawn shaded. Default: none. */
  upTo?: number;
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
  ctx.fillText(USAGE_REPORT.chart.title(input.day), left, 40);

  const upTo = Math.min(BUCKETS, Math.max(0, input.upTo ?? BUCKETS));
  if (upTo < BUCKETS) {
    ctx.fillStyle = INK.later;
    ctx.fillRect(left + upTo * slot, top, (BUCKETS - upTo) * slot, plotH);
  }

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

  // Hours along the bottom, every two hours, 00 to 24.
  ctx.fillStyle = INK.soft;
  ctx.font = font(15);
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let h = 0; h <= 24; h += 2) {
    const x = left + h * 6 * slot;
    ctx.fillRect(Math.round(x), top + plotH, 1, 6);
    ctx.fillText(String(h).padStart(2, "0"), x, top + plotH + 10);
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
}

/** The first event guild's staff channel (else the first guild with one), as dbWatch.ts alertTarget picks it. */
export async function reportTarget(rt: ElementalRuntime, channelFor: (s: ElementalSettings) => string | null): Promise<ReportTarget | null> {
  let fallback: ReportTarget | null = null;
  for (const guildId of rt.env.guildIds) {
    const settings = await rt.settings.get(guildId).catch(() => rt.settings.peek(guildId) ?? null);
    const channelId = settings ? channelFor(settings) : null;
    if (!settings || !channelId) continue;
    const target = { channelId, edition: settings.edition, schedule: settings.schedule };
    if (settings.editionKind === "event") return target;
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
  /** Posts the report for the Bangkok day of `at` (default now). Never throws. */
  run(at?: number): Promise<RunOutcome>;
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

  async function run(at: number = now()): Promise<RunOutcome> {
    const day = bangkokDay(at);
    try {
      const target = await reportTarget(rt, opts.channelFor);
      if (!target) {
        console.error(`[elemental] usage report: ${day} not posted (no staff channel)`);
        return "skipped";
      }
      const until = reportUntil(rt.env.usageReportUntil, target.schedule);
      if (!reportOn(day, until)) {
        console.log(`[elemental] usage report: ended (last day ${until})`);
        return "ended";
      }

      let raw: unknown;
      try {
        raw = await rt.api.call<unknown>(USAGE_FN, target.edition, day);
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

      const dayStart = atBangkok(day, "00:00").getTime();
      const alerts = rt.env.dbWatch === false ? null : { count: dbWatchAlerts(day), since: countingSince > dayStart ? bangkokTime(countingSince) : null };
      const content = USAGE_REPORT.caption(captionNumbers(day, at, usage, alerts));

      let file: ReportFile | null = null;
      try {
        const upTo = Math.min(BUCKETS, Math.ceil((at - dayStart) / BUCKET_MS));
        file = { name: `usage-${day}.png`, data: render({ day, buckets: usage.buckets, upTo }), description: USAGE_REPORT.alt(day) };
      } catch (error) {
        // A chart that fails to draw never costs the numbers: post the caption alone.
        console.error(`[elemental] usage report: chart not drawn (${(error as Error)?.name ?? "error"})`);
      }

      await post(target.channelId, content, file, `usage-${day.replace(/-/g, "")}`);
      const peak = peakOf(usage.buckets);
      console.log(
        `[elemental] usage report: ${day} posted (changes ${usage.changes}, users ${usage.users}, boards ${usage.boards}, peak ${peak ? `${bucketTimes(peak.k).from} ${peak.count}` : "none"})`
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
 * day passes. A restart only arms the next 22:00: never a catch-up post.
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
    if (day !== lastDay) {
      lastDay = day;
      outcome = await report.run(t);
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
