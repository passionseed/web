import { DiscordAPIError, Routes } from "discord.js";

import { ELEMENT_KEYS, atBangkok, isElementKey, type ElementKey } from "../../../../lib/elemental/core/index";
import { MENTOR_DOOR_PATH } from "../../../../lib/elemental/core/mentor";
import { QA_DAY_POST_AT, QA_LINK_LEAD_MS, parseQaFeed, qaDay, qaStartMs, type QaFeedSession } from "../../../../lib/elemental/core/qa";
import { ElementalDbError, ElementalError } from "../api";
import type { ElementalRuntime, ElementalSettings } from "../context";
import { OWNER_QA } from "../copy/ownerqa";
import { isSnowflake, isUuid } from "../ids";
import { realSleep, withRetry } from "../queue";

/**
 * The problem owners' group Q&A sessions in Discord (Big, 2026-12-01). The
 * sessions live in the web's bucket, which the bot can't read, so it reads
 * them from the web's feed (ELEMENTAL_QA_URL, with ELEMENTAL_QA_SECRET).
 * Unset: no Q&A posts, one log line.
 *
 * Every minute, for each EVENT guild (never the rehearsal guild: these are
 * real Meet links for real sessions):
 * - 09:00 Bangkok on a session day: the element's sessions that day, in every
 *   live team channel of that element (and an owner with no element, a plain
 *   mentor, in news). Sent until that day's last one of them starts.
 * - 10 minutes before each session: the Meet link, in the same channels.
 *   Still sent up to SOON_LATE_MS after the start (a bot that was down).
 *   No Meet link yet: skipped and logged once; it goes as soon as staff add
 *   one inside that window.
 *
 * There is no element channel: element categories hold only team channels,
 * so "the element's channel" is each of its team channels (the element is
 * the team's element from elemental_bot_island_state, else the channel's
 * "<element>-NN" name, else its category in settings.elementCategories). Each message is claimed in elemental_posts first
 * (kinds qa_day and qa_soon, no lease), so restarts and two bots never post
 * twice; a failed send is marked failed and claimed again next minute.
 * Never a DM, never a mention. Logs carry codes and times only.
 */

export const QA_POLL_MS = 60_000;
export const QA_FETCH_TIMEOUT_MS = 10_000;
/** The link post still goes this long after the start. */
export const SOON_LATE_MS = 15 * 60_000;
export const KIND = { day: "qa_day", soon: "qa_soon" } as const;
export const TEAMS_FN = "elemental_bot_teams_with_channel";
export const ISLAND_FN = "elemental_bot_island_state";
export const PAGE_URL = `https://passionseed.org${MENTOR_DOOR_PATH}`;
const DISCORD_ATTEMPTS = 3;
const TEAM_CHANNEL_NAME = /^(water|earth|air|fire|aether)-\d+$/;

export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

export interface OwnerQaDeps {
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  fetch?: FetchLike;
}

function codeOf(error: unknown): string {
  if (error instanceof ElementalError) return `el:${error.code}`;
  if (error instanceof ElementalDbError) return `SQLSTATE ${error.sqlstate}`;
  if (error instanceof DiscordAPIError) return `discord ${error.code} (${error.status})`;
  const e = error as { status?: number; name?: string } | null;
  return e?.status ? `status ${e.status}` : e?.name ?? "error";
}

// ---------------------------------------------------------------------------
// What is due (pure)
// ---------------------------------------------------------------------------

export type DuePost =
  | { kind: "day"; day: string; element: ElementKey | null; sessions: QaFeedSession[] }
  | { kind: "soon"; session: QaFeedSession };

/** The posts due at `now`, before claims. Pure, for the tests. */
export function duePosts(sessions: readonly QaFeedSession[], now: number): DuePost[] {
  const due: DuePost[] = [];
  const groups = new Map<string, QaFeedSession[]>();
  for (const s of sessions) {
    const key = `${qaDay(s)}|${s.element ?? ""}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  for (const [key, list] of groups) {
    const [day, element] = key.split("|");
    const lastStart = Math.max(...list.map(qaStartMs));
    if (now >= atBangkok(day, QA_DAY_POST_AT).getTime() && now < lastStart) {
      due.push({ kind: "day", day, element: isElementKey(element) ? element : null, sessions: [...list].sort((a, b) => a.startsAt.localeCompare(b.startsAt)) });
    }
  }
  for (const s of sessions) {
    const start = qaStartMs(s);
    if (now >= start - QA_LINK_LEAD_MS && now < start + SOON_LATE_MS) due.push({ kind: "soon", session: s });
  }
  return due;
}

// ---------------------------------------------------------------------------
// Where: the element's team channels, or news
// ---------------------------------------------------------------------------

export interface QaTarget {
  /** The team id, or "news" for the news channel. */
  id: string;
  channelId: string;
}

/** The element of a team channel when the team's own is unknown: its "<element>-NN" name, else the element whose category list has it first. */
export function channelElement(rt: ElementalRuntime, settings: ElementalSettings, channelId: string): ElementKey | null {
  const channel = rt.client.channels.cache.get(channelId) as { parentId?: string | null; name?: string } | undefined;
  const m = TEAM_CHANNEL_NAME.exec(channel?.name ?? "");
  if (m && isElementKey(m[1])) return m[1];
  const parent = channel?.parentId ?? null;
  if (parent) {
    for (const element of ELEMENT_KEYS) {
      if (settings.elementCategories[element]?.includes(parent)) return element;
    }
  }
  return null;
}

/**
 * Each live team's element (elemental_bot_island_state), since elements share
 * team categories and a channel's category no longer says its element. Empty
 * when the read fails: channelElement is the fallback.
 */
async function teamElements(rt: ElementalRuntime, settings: ElementalSettings): Promise<Map<string, ElementKey>> {
  const out = new Map<string, ElementKey>();
  try {
    const rows = await rt.api.rows<{ team_id?: unknown; element?: unknown }>(ISLAND_FN, settings.edition);
    for (const r of rows) if (isUuid(r.team_id) && isElementKey(r.element)) out.set(r.team_id, r.element);
  } catch (error) {
    console.error(`[elemental] owner Q&A: team elements not read (${error instanceof Error ? error.name : "unknown"})`);
  }
  return out;
}

/** Live team channels by element (elemental_bot_teams_with_channel: ids only; member ids are ignored). */
export async function teamChannels(rt: ElementalRuntime, settings: ElementalSettings): Promise<Map<ElementKey, QaTarget[]>> {
  const rows = await rt.api.rows<{ team_id?: unknown; channel_id?: unknown }>(TEAMS_FN, settings.guildId);
  const elements = await teamElements(rt, settings);
  const out = new Map<ElementKey, QaTarget[]>();
  for (const r of rows) {
    if (!isUuid(r.team_id) || !isSnowflake(r.channel_id)) continue;
    const element = elements.get(r.team_id) ?? channelElement(rt, settings, r.channel_id);
    if (!element) continue;
    out.set(element, [...(out.get(element) ?? []), { id: r.team_id, channelId: r.channel_id }]);
  }
  return out;
}

function targetsFor(element: ElementKey | null, teams: Map<ElementKey, QaTarget[]>, settings: ElementalSettings): QaTarget[] {
  if (element) return teams.get(element) ?? [];
  return settings.channels.news ? [{ id: "news", channelId: settings.channels.news }] : [];
}

// ---------------------------------------------------------------------------
// Sending, once
// ---------------------------------------------------------------------------

async function post(rt: ElementalRuntime, channelId: string, content: string, sleep: (ms: number) => Promise<void>): Promise<string | null> {
  try {
    const sent = (await withRetry(
      () => rt.client.rest.post(Routes.channelMessages(channelId), { body: { content, allowed_mentions: { parse: [] } } }),
      { maxAttempts: DISCORD_ATTEMPTS, sleep }
    )) as { id?: unknown } | null;
    return isSnowflake(sent?.id) ? sent.id : "";
  } catch (error) {
    console.error(`[elemental] owner Q&A: post failed (${codeOf(error)})`);
    return null;
  }
}

/** Claims, sends and marks one message. True when it went out now. */
async function claimAndPost(
  rt: ElementalRuntime,
  guildId: string,
  kind: string,
  key: string,
  channelId: string,
  content: string,
  sleep: (ms: number) => Promise<void>
): Promise<boolean> {
  const claimed = await rt.api.call<boolean>("elemental_bot_post_claim", guildId, kind, key, null);
  if (!claimed) return false;
  const messageId = await post(rt, channelId, content, sleep);
  try {
    await rt.api.call("elemental_bot_post_mark", guildId, kind, key, messageId === null ? "failed" : "sent", messageId || null);
  } catch (error) {
    console.error(`[elemental] owner Q&A: ${kind} not marked (${codeOf(error)})`);
  }
  return messageId !== null;
}

/** The claim key of one message: what it is for, and which channel. At most about 120 characters. */
export function claimKey(due: DuePost, target: QaTarget): string {
  if (due.kind === "day") return `${due.day}|${due.element ?? "none"}|${target.id}`;
  return `${due.session.org}|${new Date(qaStartMs(due.session)).toISOString()}|${target.id}`;
}

// ---------------------------------------------------------------------------
// The poller
// ---------------------------------------------------------------------------

export interface OwnerQaPoller {
  tick(): Promise<number>;
  start(): void;
  stop(): Promise<void>;
}

export function createOwnerQaPoller(rt: ElementalRuntime, deps: OwnerQaDeps = {}): OwnerQaPoller {
  const now = deps.now ?? Date.now;
  const sleep = deps.sleep ?? realSleep;
  const doFetch: FetchLike = deps.fetch ?? ((input, init) => fetch(input, init));
  const logged = new Set<string>();
  let timer: ReturnType<typeof setInterval> | null = null;
  let running: Promise<number> | null = null;
  let feedDown = false;

  function logOnce(key: string, line: string): void {
    if (logged.has(key)) return;
    logged.add(key);
    console.error(line);
  }

  async function readFeed(): Promise<QaFeedSession[] | null> {
    const { qaUrl, qaSecret } = rt.env;
    if (!qaUrl || !qaSecret) return null;
    try {
      const res = await doFetch(qaUrl, {
        headers: { "x-elemental-qa-secret": qaSecret, accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(QA_FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw Object.assign(new Error("feed"), { status: res.status });
      const sessions = parseQaFeed(await res.json());
      if (feedDown) console.error("[elemental] owner Q&A: feed back");
      feedDown = false;
      return sessions;
    } catch (error) {
      if (!feedDown) console.error(`[elemental] owner Q&A: feed unavailable (${codeOf(error)}); retrying every minute`);
      feedDown = true;
      return null;
    }
  }

  async function tickGuild(settings: ElementalSettings, due: DuePost[]): Promise<number> {
    let sent = 0;
    let teams: Map<ElementKey, QaTarget[]> | null = null;
    for (const d of due) {
      const element = d.kind === "day" ? d.element : d.session.element;
      let content: string;
      if (d.kind === "day") {
        content = OWNER_QA.dayPost(d.element, d.sessions, PAGE_URL);
      } else {
        const meetUrl = d.session.meetUrl;
        if (!meetUrl) {
          logOnce(`nolink|${settings.guildId}|${d.session.startsAt}|${d.session.org}`, `[elemental] owner Q&A: no Meet link yet for the ${d.session.element ?? "no-element"} session at ${d.session.startsAt}; its post waits`);
          continue;
        }
        content = OWNER_QA.soonPost({ ...d.session, meetUrl });
      }
      if (element) teams ??= await teamChannels(rt, settings);
      const targets = targetsFor(element, teams ?? new Map(), settings);
      if (!targets.length) {
        logOnce(`notarget|${settings.guildId}|${element ?? "news"}`, `[elemental] owner Q&A: no ${element ? `${element} team channels` : "news channel"} to post in yet`);
        continue;
      }
      for (const target of targets) {
        if (await claimAndPost(rt, settings.guildId, KIND[d.kind], claimKey(d, target), target.channelId, content, sleep)) sent += 1;
      }
    }
    return sent;
  }

  async function tick(): Promise<number> {
    if (!rt.connected()) return 0;
    const sessions = await readFeed();
    if (!sessions?.length) return 0;
    const due = duePosts(sessions, now());
    if (!due.length) return 0;
    let sent = 0;
    for (const guildId of rt.env.guildIds) {
      try {
        const settings = await rt.settings.get(guildId);
        // Real sessions and Meet links: the event guild only, never the rehearsal.
        if (!settings || settings.editionKind !== "event") continue;
        sent += await tickGuild(settings, due);
      } catch (error) {
        console.error(`[elemental] owner Q&A: poll failed (${codeOf(error)})`);
      }
    }
    return sent;
  }

  return {
    tick,
    start() {
      if (timer) return;
      if (!rt.env.qaUrl || !rt.env.qaSecret) {
        console.log("[elemental] owner Q&A posts off: ELEMENTAL_QA_URL and ELEMENTAL_QA_SECRET not set");
        return;
      }
      timer = setInterval(() => {
        if (running) return;
        running = tick()
          .catch((error) => {
            console.error(`[elemental] owner Q&A: tick failed (${codeOf(error)})`);
            return 0;
          })
          .finally(() => {
            running = null;
          });
      }, QA_POLL_MS);
      timer.unref?.();
    },
    async stop() {
      if (timer) clearInterval(timer);
      timer = null;
      await running;
    },
  };
}
