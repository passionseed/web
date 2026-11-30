import { randomUUID } from "node:crypto";

import type { Client } from "discord.js";

import { QuestDbError, QuestError, type QuestApi } from "./api";
import { missingFunction } from "./daily";

/**
 * Time together in Discord voice (20261130150000_shift_quest_voice_together).
 *
 * Founder decision, 2026-11-30: any time students spend talking and working
 * together in the SHIFT server's voice channels counts on the island, not
 * only the 19:10 update round. shift-voice (bot/src/shift/voice.ts) records
 * only during SHIFT cohort rounds and shares nothing with this module.
 *
 * Once a minute the bot reads the gateway's voice cache of the SHIFT guild (no
 * REST call, no privileged intent, never audio). In every voice channel with
 * at least 2 non-bot people (staff count as people; the AFK channel never
 * counts) each person gets the time since the last sample (at most 2 minutes,
 * so a stalled timer never inflates it), under the Bangkok day of the sample.
 * Every 5 minutes, and on a clean stop, the totals so far go to
 * shift_quest_voice_together_add as one batch per day with an id. A batch
 * that fails stays as it is (same id, same totals) and is sent again first,
 * so the database applies it exactly once; new time goes into the next batch.
 * A crash loses at most the last 5 minutes (an under-count, never a double count).
 *
 * What leaves the bot: Discord ids and whole seconds per day. Never a channel,
 * a name or who sat with whom. The database keeps only island students' daily
 * totals and drops every other id. Nothing is kept here beyond the unsent totals.
 */

/** How often the voice cache is read. */
const SAMPLE_MS = 60_000;
/** The most one sample may add (a stalled timer never inflates time). */
const MAX_STEP_MS = 120_000;
/** How often the totals are sent. */
export const FLUSH_MS = 5 * 60_000;
/** At most this many people per batch (the database reads 500). */
const MAX_ENTRIES = 500;

/** One person's voice state as the sampler needs it. */
export interface VoicePerson {
  id: string;
  channelId: string | null;
  bot: boolean;
}

/**
 * The people who are together now: everyone non-bot in a channel (not the
 * AFK channel) that has at least 2 non-bot people. Pure, for the tests.
 */
export function togetherNow(people: readonly VoicePerson[], afkChannelId: string | null): string[] {
  const rooms = new Map<string, Set<string>>();
  for (const p of people) {
    if (p.bot || !p.channelId || p.channelId === afkChannelId) continue;
    const room = rooms.get(p.channelId) ?? new Set<string>();
    room.add(p.id);
    rooms.set(p.channelId, room);
  }
  const ids: string[] = [];
  for (const room of rooms.values()) if (room.size >= 2) ids.push(...room);
  return ids;
}

/** The Bangkok calendar day of an instant. */
export function bangkokDay(nowMs: number): string {
  return new Date(nowMs + 7 * 3600_000).toISOString().slice(0, 10);
}

interface Batch {
  id: string;
  day: string;
  entries: { id: string; seconds: number }[];
}

export interface TogetherLoop {
  /** One sample now (tests, and the timer). */
  sample(): void;
  /** Sends what is due (tests, and the timer). Never throws. */
  flush(): Promise<void>;
  stop(): Promise<void>;
}

export interface TogetherOptions {
  guildId: string;
  connected?: () => boolean;
  now?: () => number;
  /** The voice states of the guild (default: the gateway cache). For the tests. */
  people?: () => { people: VoicePerson[]; afkChannelId: string | null } | null;
}

function codeOf(error: unknown): string {
  if (error instanceof QuestError) return `sq:${error.code}`;
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  return (error as Error)?.name ?? "unknown";
}

export function startTogether(client: Client, api: QuestApi, options: TogetherOptions): TogetherLoop {
  const now = options.now ?? Date.now;
  let stopped = false;
  let last: number | null = null;
  /** Unsent milliseconds per day, per Discord id. */
  const pending = new Map<string, Map<string, number>>();
  /** Batches made but not applied yet: sent again first, unchanged. */
  const queue: Batch[] = [];
  let flushing: Promise<void> | null = null;
  let problem: string | null = null;
  let missing = false;

  const readPeople =
    options.people ??
    (() => {
      const guild = client.guilds?.cache?.get(options.guildId);
      if (!guild) return null;
      const people: VoicePerson[] = [...guild.voiceStates.cache.values()].map((state) => ({
        id: state.id,
        channelId: state.channelId,
        bot: state.member?.user.bot ?? false,
      }));
      return { people, afkChannelId: guild.afkChannelId ?? null };
    });

  function sample(): void {
    if (stopped) return;
    const t = now();
    const step = last === null ? 0 : Math.min(Math.max(t - last, 0), MAX_STEP_MS);
    last = t;
    if (options.connected && !options.connected()) {
      // Disconnected: the cache may be stale, so nothing counts until it is back.
      last = null;
      return;
    }
    if (step === 0) return;
    const seen = readPeople();
    if (!seen) return;
    const ids = togetherNow(seen.people, seen.afkChannelId);
    if (ids.length === 0) return;
    const day = bangkokDay(t);
    const totals = pending.get(day) ?? new Map<string, number>();
    for (const id of ids) totals.set(id, (totals.get(id) ?? 0) + step);
    pending.set(day, totals);
  }

  /** Moves whole seconds out of the unsent totals into batches (one per day); the remainder waits. */
  function cut(): void {
    for (const [day, totals] of pending) {
      const entries: Batch["entries"] = [];
      for (const [id, ms] of totals) {
        const seconds = Math.floor(ms / 1000);
        if (seconds < 1) continue;
        entries.push({ id, seconds });
        const rest = ms - seconds * 1000;
        if (rest > 0) totals.set(id, rest);
        else totals.delete(id);
      }
      if (totals.size === 0) pending.delete(day);
      for (let i = 0; i < entries.length; i += MAX_ENTRIES) {
        queue.push({ id: randomUUID(), day, entries: entries.slice(i, i + MAX_ENTRIES) });
      }
    }
  }

  async function send(): Promise<void> {
    cut();
    while (queue.length > 0) {
      const batch = queue[0];
      try {
        await api.call<number>("shift_quest_voice_together_add", batch.id, batch.day, JSON.stringify(batch.entries));
      } catch (error) {
        if (missingFunction(error)) {
          // Before the migration: nothing to keep; log once.
          if (!missing) console.log("[shift-quests] time together off (the database does not have it yet)");
          missing = true;
          queue.length = 0;
          return;
        }
        if (error instanceof QuestError) {
          // A refusal will not change on a retry: drop that batch.
          queue.shift();
        }
        const reason = codeOf(error);
        if (reason !== problem) console.warn(`[shift-quests] time together not saved: ${reason}`);
        problem = reason;
        return;
      }
      queue.shift();
      if (missing) console.log("[shift-quests] time together on");
      missing = false;
      problem = null;
    }
  }

  function flush(): Promise<void> {
    if (flushing) return flushing;
    flushing = send().finally(() => {
      flushing = null;
    });
    return flushing;
  }

  const sampler = setInterval(sample, SAMPLE_MS);
  sampler.unref?.();
  const flusher = setInterval(() => void flush(), FLUSH_MS);
  flusher.unref?.();

  return {
    sample,
    flush,
    async stop() {
      sample();
      stopped = true;
      clearInterval(sampler);
      clearInterval(flusher);
      await flushing;
      await flush();
    },
  };
}
