import { DiscordAPIError, Routes } from "discord.js";

import { ElementalDbError, ElementalError } from "../api";
import type { ElementalFeature, ElementalRuntime, ElementalSettings } from "../context";
import { isSnowflake } from "../ids";
import { realSleep, withRetry } from "../queue";

/**
 * The learning channel (HAC-120): one message per speaker session in the
 * guild's `learn` channel (elemental_settings channels.learn), with the
 * speaker and a tracked link to the full recording, each short clip and the
 * Shorts playlist. The links go through the web's tracked redirect
 * (/hackathon/elemental/go/<session>/<link>?src=discord), so the bot never
 * holds a target URL and every open is counted on the web.
 *
 * Off unless ELEMENTAL_LEARN_CHANNEL names the server (edition keys, or
 * "on"); unset = nothing, one log line. A server with no learn channel set
 * does nothing, one log line. The sessions come from the web's feed
 * (ELEMENTAL_LEARN_URL, else the owner Q&A feed's site, with the same
 * ELEMENTAL_QA_SECRET), so no new database grant is needed.
 *
 * Every 10 minutes: a session the channel already has (a message by this bot
 * ending in its marker line) is edited when its text changed; one it lacks is
 * claimed in elemental_posts first (kind learn_session), so restarts and two
 * bots never post it twice. Never a DM, never a mention.
 */

export const LEARN_POLL_MS = 10 * 60_000;
export const LEARN_FETCH_TIMEOUT_MS = 10_000;
export const LEARN_KIND = "learn_session";
export const SITE = "https://passionseed.org";
export const TRACKED_PREFIX = "/hackathon/elemental/go";
const DISCORD_LIMIT = 2000;
/**
 * A new post's claim may be taken over after this long (Grok review): a crash between the
 * claim and the mark no longer strands the session. A message that did go out is found by
 * its marker on the next tick and edited, never posted again.
 */
export const LEARN_CLAIM_LEASE_SECONDS = 120;
const SESSION_ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
const LINK_KEY = /^(full|shorts|clip-[1-9][0-9]?)$/;

export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

export interface LearnFeedLink {
  key: string;
  kind: "full" | "clip" | "shorts";
  label: string;
}

export interface LearnFeedSession {
  id: string;
  when: string;
  title: string;
  speaker: string | null;
  links: LearnFeedLink[];
}

const str = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);

/** The web feed's sessions, dropping anything malformed. */
export function parseLearnFeed(raw: unknown): LearnFeedSession[] {
  const list = (raw as { sessions?: unknown } | null)?.sessions;
  if (!Array.isArray(list)) return [];
  const out: LearnFeedSession[] = [];
  for (const s of list) {
    const r = s as Record<string, unknown> | null;
    const id = str(r?.id, 64);
    const title = str(r?.title, 200);
    if (!id || !SESSION_ID.test(id) || !title) continue;
    const links: LearnFeedLink[] = [];
    const linksRaw = r?.links;
    for (const l of Array.isArray(linksRaw) ? linksRaw : []) {
      const lr = l as Record<string, unknown> | null;
      const key = str(lr?.key, 16);
      const kind = lr?.kind;
      if (!key || !LINK_KEY.test(key) || (kind !== "full" && kind !== "clip" && kind !== "shorts")) continue;
      links.push({ key, kind, label: str(lr?.label, 100) ?? key });
    }
    out.push({ id, title, when: str(r?.when, 40) ?? "", speaker: str(r?.speaker, 120), links });
  }
  return out;
}

export function learnUrl(sessionId: string, key: string): string {
  return `${SITE}${TRACKED_PREFIX}/${sessionId}/${key}?src=discord`;
}

/** The marker line that finds a session's message again after a restart. */
export function learnMarker(sessionId: string): string {
  return `-# el-session:${sessionId}`;
}

/** Discord bold markers and mentions in feed text would change the post: strip them. */
const plain = (s: string) => s.replace(/[*_`~|>@#]/g, "").trim();

/**
 * One session's post, or null when it has no links yet. Links are wrapped in
 * <> so Discord shows no preview cards. Under Discord's 2000 characters: clip
 * labels are dropped if the full text would not fit.
 */
export function buildLearnPost(session: LearnFeedSession): string | null {
  if (!session.links.length) return null;
  const head = [`**ดูย้อนหลัง: ${plain(session.title)}**`];
  const meta = [session.when, session.speaker ? `โดย ${plain(session.speaker)}` : ""].filter(Boolean).join(" · ");
  if (meta) head.push(meta);
  const build = (withLabels: boolean, maxClips = Infinity) => {
    const lines = [...head];
    const full = session.links.find((l) => l.kind === "full");
    if (full) lines.push(`คลิปเต็ม: <${learnUrl(session.id, full.key)}>`);
    const clips = session.links.filter((l) => l.kind === "clip").slice(0, maxClips);
    if (clips.length) {
      lines.push("คลิปสั้น:");
      clips.forEach((c, i) => lines.push(withLabels ? `${i + 1}. ${plain(c.label)} <${learnUrl(session.id, c.key)}>` : `${i + 1}. <${learnUrl(session.id, c.key)}>`));
    }
    const shorts = session.links.find((l) => l.kind === "shorts");
    if (shorts) lines.push(`Shorts: <${learnUrl(session.id, shorts.key)}>`);
    lines.push(learnMarker(session.id));
    return lines.join("\n");
  };
  const text = build(true);
  if (text.length <= DISCORD_LIMIT) return text;
  // Too long: drop labels, then trailing clips, never the marker the bot finds its own post by (Neon review).
  for (let n = session.links.length; n >= 0; n--) {
    const short = build(false, n);
    if (short.length <= DISCORD_LIMIT) return short;
  }
  return null;
}

function codeOf(error: unknown): string {
  if (error instanceof ElementalError) return `el:${error.code}`;
  if (error instanceof ElementalDbError) return `SQLSTATE ${error.sqlstate}`;
  if (error instanceof DiscordAPIError) return `discord ${error.code} (${error.status})`;
  const e = error as { status?: number; name?: string } | null;
  return e?.status ? `status ${e.status}` : e?.name ?? "error";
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

/** Discord's enforced nonce for one learn post (at most 25 characters): a retried POST returns the first message. */
export function learnNonce(guildId: string, key: string): string {
  const k = `${guildId}|${key}`;
  return `ellr${fnv(k)}${fnv(k, 0x9e3779b9)}`.slice(0, 25);
}

/**
 * Whether the channel is in this server: a learn channel id pasted into the
 * rehearsal server's settings must never post into the event server (Neon review).
 */
export async function channelInGuild(rt: ElementalRuntime, channelId: string, guildId: string): Promise<boolean> {
  const cached = rt.client.channels?.cache?.get(channelId) as { guildId?: string } | undefined;
  if (cached?.guildId) return cached.guildId === guildId;
  try {
    const channel = (await rt.client.rest.get(Routes.channel(channelId))) as { guild_id?: unknown } | null;
    return channel?.guild_id === guildId;
  } catch {
    return false;
  }
}

/** Whether the learn channel is on in this server (ELEMENTAL_LEARN_CHANNEL). */
export function learnOn(env: { learnChannel?: readonly string[] } | null | undefined, guildId: string): boolean {
  return Boolean(env?.learnChannel?.includes(guildId));
}

export interface LearnDeps {
  fetch?: FetchLike;
  sleep?: (ms: number) => Promise<void>;
}

export interface LearnPoller {
  tick(): Promise<number>;
  stop(): Promise<void>;
}

/** Messages this bot already has in the channel, by session id (the last 100 messages). */
async function existingPosts(rt: ElementalRuntime, channelId: string): Promise<Map<string, { id: string; content: string }>> {
  const out = new Map<string, { id: string; content: string }>();
  const me = rt.client.user?.id;
  if (!me) return out;
  const messages = (await rt.client.rest.get(Routes.channelMessages(channelId), { query: new URLSearchParams({ limit: "100" }) })) as {
    id?: unknown;
    content?: unknown;
    author?: { id?: unknown };
  }[];
  for (const m of Array.isArray(messages) ? messages : []) {
    if (m.author?.id !== me || !isSnowflake(m.id) || typeof m.content !== "string") continue;
    const marker = /-# el-session:([a-z0-9-]+)\s*$/.exec(m.content);
    if (marker && !out.has(marker[1])) out.set(marker[1], { id: m.id, content: m.content });
  }
  return out;
}

export function createLearnPoller(rt: ElementalRuntime, deps: LearnDeps = {}): LearnPoller {
  const doFetch: FetchLike = deps.fetch ?? ((input, init) => fetch(input, init));
  const sleep = deps.sleep ?? realSleep;
  const logged = new Set<string>();
  let running: Promise<number> | null = null;

  function logOnce(key: string, line: string): void {
    if (logged.has(key)) return;
    logged.add(key);
    console.log(line);
  }

  async function readFeed(): Promise<LearnFeedSession[] | null> {
    const url = rt.env.learnUrl;
    const secret = rt.env.qaSecret;
    if (!url || !secret) return null;
    try {
      const res = await doFetch(url, {
        headers: { "x-elemental-qa-secret": secret, accept: "application/json" },
        redirect: "error",
        signal: AbortSignal.timeout(LEARN_FETCH_TIMEOUT_MS),
      });
      if (!res.ok) throw Object.assign(new Error("feed"), { status: res.status });
      return parseLearnFeed(await res.json());
    } catch (error) {
      console.error(`[elemental] learn channel: feed unavailable (${codeOf(error)})`);
      return null;
    }
  }

  async function tickGuild(settings: ElementalSettings, sessions: LearnFeedSession[]): Promise<number> {
    const channelId = settings.channels.learn;
    if (!channelId) {
      logOnce(`nochannel|${settings.guildId}`, "[elemental] learn channel: no learn channel set for this server; nothing posted");
      return 0;
    }
    if (!(await channelInGuild(rt, channelId, settings.guildId))) {
      logOnce(`otherguild|${settings.guildId}`, "[elemental] learn channel: the learn channel set for this server is not in it; nothing posted");
      return 0;
    }
    const existing = await existingPosts(rt, channelId);
    let changed = 0;
    for (const session of sessions) {
      const content = buildLearnPost(session);
      if (!content) continue;
      const found = existing.get(session.id);
      try {
        if (found) {
          if (found.content === content) continue;
          await withRetry(
            () => rt.client.rest.patch(Routes.channelMessage(channelId, found.id), { body: { content, allowed_mentions: { parse: [] } } }),
            { maxAttempts: 3, sleep }
          );
          changed += 1;
          continue;
        }
        const key = `${session.id}|${channelId}`;
        const claimed = await rt.api.call<boolean>("elemental_bot_post_claim", settings.guildId, LEARN_KIND, key, LEARN_CLAIM_LEASE_SECONDS);
        if (!claimed) continue;
        let messageId: string | null = null;
        try {
          const sent = (await withRetry(
            () =>
              rt.client.rest.post(Routes.channelMessages(channelId), {
                body: { content, allowed_mentions: { parse: [] }, nonce: learnNonce(settings.guildId, key), enforce_nonce: true },
              }),
            { maxAttempts: 3, sleep }
          )) as { id?: unknown } | null;
          messageId = isSnowflake(sent?.id) ? sent.id : "";
        } catch (error) {
          console.error(`[elemental] learn channel: post failed (${codeOf(error)})`);
        }
        await rt.api.call("elemental_bot_post_mark", settings.guildId, LEARN_KIND, key, messageId === null ? "failed" : "sent", messageId || null);
        if (messageId !== null) changed += 1;
      } catch (error) {
        console.error(`[elemental] learn channel: ${session.id} skipped (${codeOf(error)})`);
      }
    }
    return changed;
  }

  async function tick(): Promise<number> {
    if (!rt.connected()) return 0;
    const guilds = rt.env.guildIds.filter((g) => learnOn(rt.env, g));
    if (!guilds.length) return 0;
    const sessions = await readFeed();
    if (!sessions?.length) return 0;
    let changed = 0;
    for (const guildId of guilds) {
      try {
        const settings = await rt.settings.get(guildId);
        if (settings) changed += await tickGuild(settings, sessions);
      } catch (error) {
        console.error(`[elemental] learn channel: poll failed (${codeOf(error)})`);
      }
    }
    return changed;
  }

  return {
    tick() {
      running ??= tick().finally(() => {
        running = null;
      });
      return running;
    },
    async stop() {
      await running;
    },
  };
}

export const feature: ElementalFeature = {
  name: "learn",
  start(rt) {
    if (!rt.env.learnChannel?.length) {
      console.log("[elemental] learn channel off: ELEMENTAL_LEARN_CHANNEL not set");
      return;
    }
    if (!rt.env.learnUrl || !rt.env.qaSecret) {
      console.log("[elemental] learn channel off: needs ELEMENTAL_LEARN_URL (or ELEMENTAL_QA_URL) and ELEMENTAL_QA_SECRET");
      return;
    }
    const poller = createLearnPoller(rt);
    const run = () => {
      poller.tick().catch((error) => console.error(`[elemental] learn channel: tick failed (${codeOf(error)})`));
    };
    const first = setTimeout(run, 30_000);
    const timer = setInterval(run, LEARN_POLL_MS);
    first.unref?.();
    timer.unref?.();
    return async () => {
      clearTimeout(first);
      clearInterval(timer);
      await poller.stop();
    };
  },
};
