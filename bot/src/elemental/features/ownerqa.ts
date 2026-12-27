import { DiscordAPIError, Routes } from "discord.js";

import { ELEMENT_KEYS, atBangkok, isElementKey, type ElementKey } from "../../../../lib/elemental/core/index";
import { MENTOR_DOOR_PATH } from "../../../../lib/elemental/core/mentor";
import { QA_DAY_POST_AT, QA_LINK_LEAD_MS, QA_REMINDER_LEAD_MS, parseQaFeed, qaDay, qaEndMs, qaStartMs, type QaFeedSession } from "../../../../lib/elemental/core/qa";
import { ElementalDbError, ElementalError } from "../api";
import type { ElementalRuntime, ElementalSettings } from "../context";
import { OWNER_QA } from "../copy/ownerqa";
import { qaStudentReminderOn } from "../env";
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
 * - With ELEMENTAL_QA_STUDENT_REMINDER on in the server (HAC-120): instead of
 *   the 10-minute post, ONE reminder 5 minutes before (claimed under qa_soon too, so a session never gets both): who is
 *   speaking, the time, the Meet link, how to join, and the speaker's poster
 *   attached when the feed has a posterPath (fetched from the feed's own
 *   origin; a failed fetch posts without it). Still sent up to NOW_LATE_MS
 *   after the start, never once the session has ended. The 09:00 list then
 *   says 5 minutes. Off (the default): exactly the 10-minute post above.
 *
 * There is no element channel: element categories hold only team channels,
 * so "the element's channel" is each of its team channels (the element is
 * the channel's category in settings.elementCategories, else its
 * "<element>-NN" name). Each message is claimed in elemental_posts first
 * (kinds qa_day and qa_soon, no lease; the 5-minute reminder shares qa_soon with
 * the 10-minute post, so flipping the flag, a rollback or two bots on different
 * env never send both for one session and channel), so restarts and two bots never post
 * twice; a failed send is marked failed and claimed again next minute.
 * Never a DM, never a mention. Logs carry codes and times only.
 */

export const QA_POLL_MS = 60_000;
export const QA_FETCH_TIMEOUT_MS = 10_000;
/** The link post still goes this long after the start. */
export const SOON_LATE_MS = 15 * 60_000;
/** The 5-minute reminder still goes this long after the start (and never after the end). */
export const NOW_LATE_MS = 10 * 60_000;
/**
 * Claim kinds. The 5-minute reminder claims under the 10-minute post's kind
 * with the same key (org|start|team): one link post per session and channel,
 * whichever mode got there first (reviews of PR #651).
 */
export const KIND = { day: "qa_day", soon: "qa_soon", now: "qa_soon" } as const;
/** The poster attachment: https (or localhost) on the feed's origin, an image, at most this big, within this long. */
export const POSTER_MAX_BYTES = 8 * 1024 * 1024;
export const POSTER_TIMEOUT_MS = 10_000;
const POSTER_TYPES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };
export const TEAMS_FN = "elemental_bot_teams_with_channel";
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
  | { kind: "soon"; session: QaFeedSession }
  | { kind: "now"; session: QaFeedSession };

/**
 * The posts due at `now`, before claims. Pure, for the tests. `reminder`
 * (ELEMENTAL_QA_STUDENT_REMINDER on in the server): the 5-minute "now"
 * post replaces the 10-minute "soon" one, so a session never gets two link posts.
 */
export function duePosts(sessions: readonly QaFeedSession[], now: number, { reminder = false }: { reminder?: boolean } = {}): DuePost[] {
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
    if (reminder) {
      if (now >= start - QA_REMINDER_LEAD_MS && now < Math.min(start + NOW_LATE_MS, qaEndMs(s))) due.push({ kind: "now", session: s });
    } else if (now >= start - QA_LINK_LEAD_MS && now < start + SOON_LATE_MS) {
      due.push({ kind: "soon", session: s });
    }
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

/** The element of a team channel: its category in settings, else its "<element>-NN" name. */
export function channelElement(rt: ElementalRuntime, settings: ElementalSettings, channelId: string): ElementKey | null {
  const channel = rt.client.channels.cache.get(channelId) as { parentId?: string | null; name?: string } | undefined;
  const parent = channel?.parentId ?? null;
  if (parent) {
    for (const element of ELEMENT_KEYS) {
      if (settings.elementCategories[element]?.includes(parent)) return element;
    }
  }
  const m = TEAM_CHANNEL_NAME.exec(channel?.name ?? "");
  return m && isElementKey(m[1]) ? m[1] : null;
}

/** Live team channels by element (elemental_bot_teams_with_channel: ids only; member ids are ignored). */
export async function teamChannels(rt: ElementalRuntime, settings: ElementalSettings): Promise<Map<ElementKey, QaTarget[]>> {
  const rows = await rt.api.rows<{ team_id?: unknown; channel_id?: unknown }>(TEAMS_FN, settings.guildId);
  const out = new Map<ElementKey, QaTarget[]>();
  for (const r of rows) {
    if (!isUuid(r.team_id) || !isSnowflake(r.channel_id)) continue;
    const element = channelElement(rt, settings, r.channel_id);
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

/** A file attached to a post (the speaker's poster). */
export interface QaFile {
  name: string;
  data: Buffer;
  contentType: string;
}

/** FNV-1a in base 36, seeded so two tags of one input differ. */
function fnv(text: string, seed = 0x811c9dc5): string {
  let h = seed >>> 0;
  for (let k = 0; k < text.length; k++) {
    h ^= text.charCodeAt(k);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/**
 * Discord's enforced nonce for one claimed message (at most 25 characters):
 * a POST that discord.js retries after Discord already created the message
 * returns that message instead of posting a second one.
 */
export function qaNonce(guildId: string, kind: string, key: string): string {
  const k = `${guildId}|${kind}|${key}`;
  return `elqa${fnv(k)}${fnv(k, 0x9e3779b9)}`.slice(0, 25);
}

/** Discord refused the attachment itself (no Attach Files in that channel, or too large): send the text alone. */
const ATTACH_REFUSED = new Set([50013, 40005]);

async function post(
  rt: ElementalRuntime,
  channelId: string,
  content: string,
  sleep: (ms: number) => Promise<void>,
  files: QaFile[] = [],
  nonce?: string
): Promise<string | null> {
  const send = (withFiles: QaFile[]) =>
    withRetry(
      () =>
        rt.client.rest.post(Routes.channelMessages(channelId), {
          body: { content, allowed_mentions: { parse: [] }, ...(nonce ? { nonce, enforce_nonce: true } : {}) },
          ...(withFiles.length ? { files: withFiles } : {}),
        }),
      { maxAttempts: DISCORD_ATTEMPTS, sleep }
    ) as Promise<{ id?: unknown } | null>;
  try {
    let sent: { id?: unknown } | null;
    try {
      sent = await send(files);
    } catch (error) {
      if (!files.length || !(error instanceof DiscordAPIError && typeof error.code === "number" && ATTACH_REFUSED.has(error.code))) throw error;
      console.error(`[elemental] owner Q&A: poster refused (${codeOf(error)}); sending the text alone`);
      sent = await send([]);
    }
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
  sleep: (ms: number) => Promise<void>,
  getFiles?: () => Promise<QaFile[]>
): Promise<boolean> {
  // Attachments are fetched BEFORE the claim: a claim has no lease, so a
  // restart during a slow download would otherwise lose that channel's post.
  // (getFiles is cached per session per tick, so this is one fetch, not one per channel.)
  const files = getFiles ? await getFiles() : [];
  const claimed = await rt.api.call<boolean>("elemental_bot_post_claim", guildId, kind, key, null);
  if (!claimed) return false;
  const messageId = await post(rt, channelId, content, sleep, files, qaNonce(guildId, kind, key));
  try {
    await rt.api.call("elemental_bot_post_mark", guildId, kind, key, messageId === null ? "failed" : "sent", messageId || null);
  } catch (error) {
    console.error(`[elemental] owner Q&A: ${kind} not marked (${codeOf(error)})`);
  }
  return messageId !== null;
}

/**
 * The speaker's poster, fetched from the feed's own origin: posterPath is a
 * path (lib/elemental/core/qa.ts normalizeQaPosterPath) resolved against
 * qaUrl, so the bot never fetches another host. https only (http only for
 * localhost), an image, at most POSTER_MAX_BYTES, within POSTER_TIMEOUT_MS.
 * Null on any failure: the reminder then goes without it.
 */
export async function downloadPoster(doFetch: FetchLike, qaUrl: string, posterPath: string): Promise<QaFile | null> {
  let url: URL;
  try {
    const base = new URL(qaUrl);
    url = new URL(posterPath, base);
    if (url.origin !== base.origin) return null;
    if (url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "localhost")) return null;
  } catch {
    return null;
  }
  try {
    const res = await doFetch(url, { redirect: "error", signal: AbortSignal.timeout(POSTER_TIMEOUT_MS) });
    const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!res.ok || !POSTER_TYPES[type] || Number(res.headers.get("content-length") ?? 0) > POSTER_MAX_BYTES) return null;
    // Read in chunks and stop past the cap: a body without Content-Length can't fill memory.
    const reader = res.body?.getReader();
    if (!reader) return null;
    const chunks: Buffer[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > POSTER_MAX_BYTES) {
        await reader.cancel().catch(() => undefined);
        return null;
      }
      chunks.push(Buffer.from(value));
    }
    const data = Buffer.concat(chunks);
    if (data.length === 0) return null;
    const base = (url.pathname.split("/").pop() ?? "poster").replace(/\.[a-z]+$/, "");
    return { name: `${base}.${POSTER_TYPES[type]}`, data, contentType: type };
  } catch {
    return null;
  }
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
  /** Posters fetched this process, by path. A failure isn't kept: the next session tries again. */
  const posters = new Map<string, QaFile>();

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

  async function posterFor(session: QaFeedSession): Promise<QaFile[]> {
    const { qaUrl } = rt.env;
    if (!session.posterPath || !qaUrl) return [];
    const cached = posters.get(session.posterPath);
    if (cached) return [cached];
    const file = await downloadPoster(doFetch, qaUrl, session.posterPath);
    if (!file) {
      logOnce(`noposter|${session.startsAt}|${session.org}`, `[elemental] owner Q&A: poster unavailable for the ${session.element ?? "no-element"} session at ${session.startsAt}; the reminder goes without it`);
      return [];
    }
    posters.set(session.posterPath, file);
    return [file];
  }

  async function tickGuild(settings: ElementalSettings, due: DuePost[], at: number): Promise<number> {
    let sent = 0;
    let teams: Map<ElementKey, QaTarget[]> | null = null;
    const reminder = qaStudentReminderOn(rt.env, settings.guildId);
    for (const d of due) {
      const element = d.kind === "day" ? d.element : d.session.element;
      let content: string;
      let getFiles: (() => Promise<QaFile[]>) | undefined;
      if (d.kind === "day") {
        // Off: the same text as before (10). On: the link comes 5 minutes before.
        content = reminder ? OWNER_QA.dayPost(d.element, d.sessions, PAGE_URL, QA_REMINDER_LEAD_MS / 60_000) : OWNER_QA.dayPost(d.element, d.sessions, PAGE_URL);
      } else {
        const meetUrl = d.session.meetUrl;
        if (!meetUrl) {
          logOnce(`nolink|${settings.guildId}|${d.session.startsAt}|${d.session.org}`, `[elemental] owner Q&A: no Meet link yet for the ${d.session.element ?? "no-element"} session at ${d.session.startsAt}; its post waits`);
          continue;
        }
        if (d.kind === "soon") {
          content = OWNER_QA.soonPost({ ...d.session, meetUrl });
        } else {
          content = OWNER_QA.nowPost({ ...d.session, meetUrl }, Math.ceil((qaStartMs(d.session) - at) / 60_000));
          // At most one poster fetch per session per tick, and none when every channel already has it.
          const session = d.session;
          let pending: Promise<QaFile[]> | null = null;
          getFiles = () => (pending ??= posterFor(session));
        }
      }
      if (element) teams ??= await teamChannels(rt, settings);
      const targets = targetsFor(element, teams ?? new Map(), settings);
      if (!targets.length) {
        logOnce(`notarget|${settings.guildId}|${element ?? "news"}`, `[elemental] owner Q&A: no ${element ? `${element} team channels` : "news channel"} to post in yet`);
        continue;
      }
      for (const target of targets) {
        // A slow poster or rate-limited channels can run a tick long: never send a reminder once its session ended.
        if (d.kind !== "day" && now() >= qaEndMs(d.session)) break;
        if (await claimAndPost(rt, settings.guildId, KIND[d.kind], claimKey(d, target), target.channelId, content, sleep, getFiles)) sent += 1;
      }
    }
    return sent;
  }

  async function tick(): Promise<number> {
    if (!rt.connected()) return 0;
    const sessions = await readFeed();
    if (!sessions?.length) return 0;
    const at = now();
    const due = { off: duePosts(sessions, at), on: duePosts(sessions, at, { reminder: true }) };
    if (!due.off.length && !due.on.length) return 0;
    let sent = 0;
    for (const guildId of rt.env.guildIds) {
      try {
        const reminder = qaStudentReminderOn(rt.env, guildId);
        const guildDue = reminder ? due.on : due.off;
        if (!guildDue.length) continue;
        const settings = await rt.settings.get(guildId);
        // Real sessions and Meet links: the event guild only, never the rehearsal.
        if (!settings || settings.editionKind !== "event") continue;
        sent += await tickGuild(settings, guildDue, at);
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
