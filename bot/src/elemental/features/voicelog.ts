import { Events, type Guild, type VoiceState } from "discord.js";

import type { ElementalFeature, ElementalRuntime } from "../context";
import { createKeyedQueue, type KeyedQueue } from "../queue";

/**
 * Voice-room time log (HAC-117, Big 2026-12-07): who sat in which voice room,
 * from when to when, and how their mic, headphones, camera and screen share
 * were set, so the team can later study how working together relates to
 * final scores. Internal research only.
 *
 * What it never does: join a voice channel, receive or store audio, or post
 * anything. It reads Discord's voice *state* (the same "who is in this room,
 * muted or not" every member sees in the channel list) from the gateway events
 * the bot already gets (features/vcboard.ts listens to the same event). No
 * file in bot/src/elemental may import @discordjs/voice (voicelog.test.ts).
 *
 * - Writes: elemental_bot_voice_event per change, in order per server (one
 *   queue key per guild, so a resync never interleaves with a live event).
 * - Only team voice rooms are stored; the SQL drops every other channel.
 * - Restarts: FIRST_RESYNC_MS after start, after every shard ready/resume,
 *   then every RESYNC_EVERY_MS, the
 *   bot sends who is in voice right now (elemental_bot_voice_resync): a stay
 *   nobody is in any more closes at its last sighting, everyone present is
 *   opened or refreshed. A clean stop while connected closes every open stay
 *   (elemental_bot_voice_close_all). A stay not seen for over 10 minutes ends
 *   at its last sighting, never later (20261207230000_elemental_voice_log_hardening.sql). A crash leaves stays open until the next
 *   resync closes them at their last sighting, at most RESYNC_EVERY_MS late.
 * - Off unless ELEMENTAL_VOICE_LOG=1, so logging starts only once students
 *   have been told (docs/hackathon/elemental-voice-log.md).
 * - Logs carry function names and counts only: never a Discord id or a name.
 */

export const VOICE_EVENT_FN = "elemental_bot_voice_event";
export const VOICE_RESYNC_FN = "elemental_bot_voice_resync";
export const VOICE_CLOSE_ALL_FN = "elemental_bot_voice_close_all";
/** After start: long enough for the guild caches (voice states included) to arrive. */
export const FIRST_RESYNC_MS = 20_000;
/** After a shard is ready or resumed: the guild caches arrive with it. */
export const RECONNECT_RESYNC_MS = 5_000;
export const RESYNC_EVERY_MS = 5 * 60_000;

export function voiceLogOn(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.ELEMENTAL_VOICE_LOG === "1";
}

/** The voice state the database stores. */
export interface VoiceFlags {
  self_mute: boolean;
  self_deaf: boolean;
  server_mute: boolean;
  server_deaf: boolean;
  camera: boolean;
  streaming: boolean;
}

/** The parts of a discord.js VoiceState this file reads. */
export interface VoiceStateLike {
  id: string;
  channelId: string | null;
  selfMute: boolean | null;
  selfDeaf: boolean | null;
  serverMute: boolean | null;
  serverDeaf: boolean | null;
  selfVideo: boolean | null;
  streaming: boolean | null;
  guild?: { id: string } | null;
  member?: { user?: { bot?: boolean } | null } | null;
}

export function voiceFlags(state: VoiceStateLike): VoiceFlags {
  return {
    self_mute: Boolean(state.selfMute),
    self_deaf: Boolean(state.selfDeaf),
    server_mute: Boolean(state.serverMute),
    server_deaf: Boolean(state.serverDeaf),
    camera: Boolean(state.selfVideo),
    streaming: Boolean(state.streaming),
  };
}

export interface VoiceChange {
  guildId: string;
  userId: string;
  /** null: left voice. */
  channelId: string | null;
  flags: VoiceFlags;
  at: Date;
}

function sameFlags(a: VoiceFlags, b: VoiceFlags): boolean {
  return (Object.keys(a) as (keyof VoiceFlags)[]).every((k) => a[k] === b[k]);
}

/**
 * The change to log, or null: bots, and updates that change nothing stored
 * (a stage's request-to-speak, a suppress flag). isBot: the same second check
 * presentIn uses, for states whose member isn't cached.
 */
export function voiceChange(
  oldState: VoiceStateLike,
  newState: VoiceStateLike,
  at: Date = new Date(),
  isBot: (userId: string) => boolean = () => false,
): VoiceChange | null {
  const guildId = newState.guild?.id ?? oldState.guild?.id;
  if (!guildId) return null;
  if ((newState.member ?? oldState.member)?.user?.bot || isBot(newState.id)) return null;
  const flags = voiceFlags(newState);
  if (oldState.channelId === newState.channelId && sameFlags(voiceFlags(oldState), flags)) return null;
  if (!oldState.channelId && !newState.channelId) return null;
  return { guildId, userId: newState.id, channelId: newState.channelId ?? null, flags, at };
}

export interface PresentEntry {
  user_id: string;
  channel_id: string;
  state: VoiceFlags;
}

/**
 * Everyone (not a bot) in a voice channel in this guild, per the gateway cache.
 * isBot: a second check for states whose member isn't cached (the bot has no
 * Server Members intent), e.g. the client's own user cache.
 */
export function presentIn(states: Iterable<VoiceStateLike>, isBot: (userId: string) => boolean = () => false): PresentEntry[] {
  const out: PresentEntry[] = [];
  for (const s of states) {
    if (!s.channelId || s.member?.user?.bot || isBot(s.id)) continue;
    out.push({ user_id: s.id, channel_id: s.channelId, state: voiceFlags(s) });
  }
  return out;
}

export interface VoiceLogPorts {
  event(change: VoiceChange): Promise<unknown>;
  resync(guildId: string, present: PresentEntry[], at: Date): Promise<unknown>;
  closeAll(guildId: string, at: Date): Promise<unknown>;
}

function code(error: unknown): string {
  const e = error as { code?: unknown; sqlstate?: unknown; name?: string } | null;
  return String(e?.code ?? e?.sqlstate ?? e?.name ?? "error");
}

/** Orders every write per guild and never lets a failure reach the gateway handler. */
export class VoiceLog {
  private readonly queue: KeyedQueue;

  constructor(
    private readonly ports: VoiceLogPorts,
    queue?: KeyedQueue,
  ) {
    this.queue = queue ?? createKeyedQueue("voicelog");
  }

  onChange(change: VoiceChange): Promise<void> {
    return this.queue
      .run(change.guildId, () => this.ports.event(change))
      .then(
        () => undefined,
        (error: unknown) => console.warn(`[elemental] ${VOICE_EVENT_FN} skipped (${code(error)})`),
      );
  }

  resync(guildId: string, present: PresentEntry[], at: Date = new Date()): Promise<void> {
    return this.queue
      .run(guildId, () => this.ports.resync(guildId, present, at))
      .then(
        (result) => console.log(`[elemental] voice resync ${JSON.stringify(result ?? {})}`),
        (error: unknown) => console.warn(`[elemental] ${VOICE_RESYNC_FN} skipped (${code(error)})`),
      );
  }

  /** Lets queued writes finish, then closes every open stay. */
  async stop(guildIds: readonly string[], at: () => Date = () => new Date()): Promise<void> {
    await this.queue.stop();
    for (const guildId of guildIds) {
      await this.ports.closeAll(guildId, at()).catch((error: unknown) => console.warn(`[elemental] ${VOICE_CLOSE_ALL_FN} skipped (${code(error)})`));
    }
  }
}

/**
 * The servers whose open stays a stop closes now. Disconnected: none, since the
 * bot can't tell who is still there; the stays end at their last sighting on
 * the next start's resync (and the SQL caps a stale close_all the same way).
 */
export function guildsToCloseOnStop(connected: boolean, guildIds: readonly string[]): readonly string[] {
  return connected ? guildIds : [];
}

function dbPorts(rt: ElementalRuntime): VoiceLogPorts {
  return {
    event: (c) => rt.api.call(VOICE_EVENT_FN, c.guildId, c.userId, c.channelId, c.at.toISOString(), JSON.stringify(c.flags)),
    resync: (guildId, present, at) => rt.api.call(VOICE_RESYNC_FN, guildId, JSON.stringify(present), at.toISOString()),
    closeAll: (guildId, at) => rt.api.call(VOICE_CLOSE_ALL_FN, guildId, at.toISOString()),
  };
}

export const feature: ElementalFeature = {
  name: "voicelog",
  start(rt) {
    if (!voiceLogOn() || typeof rt.client?.on !== "function") return;
    const log = new VoiceLog(dbPorts(rt));
    const isBot = (id: string) => id === rt.client.user?.id || rt.client.users?.cache?.get(id)?.bot === true;
    const onVoice = (oldState: VoiceState, newState: VoiceState) => {
      const change = voiceChange(oldState, newState, new Date(), isBot);
      if (!change || !rt.env.guildIds.includes(change.guildId)) return;
      void log.onChange(change);
    };
    const resyncAll = () => {
      // An empty cache while disconnected would close every open stay: wait for the gateway.
      if (!rt.connected()) return;
      for (const guildId of rt.env.guildIds) {
        const guild: Guild | undefined = rt.client.guilds?.cache?.get(guildId);
        if (!guild?.available) continue;
        void log.resync(guildId, presentIn(guild.voiceStates.cache.values(), isBot));
      }
    };
    // After a reconnect the bot missed every leave in between: resync once the caches are back.
    let reconnect: ReturnType<typeof setTimeout> | undefined;
    const onShard = () => {
      clearTimeout(reconnect);
      reconnect = setTimeout(resyncAll, RECONNECT_RESYNC_MS);
      reconnect.unref?.();
    };
    rt.client.on(Events.VoiceStateUpdate, onVoice);
    rt.client.on(Events.ShardReady, onShard);
    rt.client.on(Events.ShardResume, onShard);
    const first = setTimeout(resyncAll, FIRST_RESYNC_MS);
    const every = setInterval(resyncAll, RESYNC_EVERY_MS);
    first.unref?.();
    every.unref?.();
    return async () => {
      rt.client.off(Events.VoiceStateUpdate, onVoice);
      rt.client.off(Events.ShardReady, onShard);
      rt.client.off(Events.ShardResume, onShard);
      clearTimeout(reconnect);
      clearTimeout(first);
      clearInterval(every);
      await log.stop(guildsToCloseOnStop(rt.connected(), rt.env.guildIds));
    };
  },
};
