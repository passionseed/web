import { Events, type VoiceState } from "discord.js";

import type { ElementalFeature, ElementalRuntime } from "../context";
import { voiceNoticeMessage } from "./voiceconsent";
import { presentIn } from "./voicelog";

/**
 * The voice-log notice by DM (HAC-117, Big 2026-12-07: "when they join voice
 * just let bot dm them"). Someone in a team voice room who has not answered
 * the notice gets it once per edition, ever, with the same ตกลง / ไม่ตกลง
 * buttons (their ids carry the server, since a DM has none).
 *
 * - Off unless ELEMENTAL_VOICE_NOTICE_DM=<edition key>; only the server whose
 *   edition that is.
 * - Triggers: a join or move into a voice channel, and a scan of who is in
 *   voice every SCAN_EVERY_MS (so people already sitting in a room are asked).
 *   SQL decides: team rooms only, nobody who answered, never twice
 *   (elemental_bot_voice_notice_dm_claim claims before the send).
 * - One queue, one DM per DM_GAP_MS. A rate limit or anti-spam answer releases
 *   that claim and pauses the queue for PAUSE_MS. DMs closed: recorded, never
 *   retried; no fallback post, only a count in the log.
 * - Stored about someone who has not agreed: that they were asked, when, and
 *   whether it was delivered. Never the room or the time in it.
 * - Logs carry counts and codes only, never ids or names.
 */

export const DM_FNS = { claim: "elemental_bot_voice_notice_dm_claim", result: "elemental_bot_voice_notice_dm_result" } as const;
export const DM_GAP_MS = 1_000;
export const PAUSE_MS = 60 * 60_000;
export const FIRST_SCAN_MS = 30_000;
export const SCAN_EVERY_MS = 5 * 60_000;

export function noticeDmEdition(env: NodeJS.ProcessEnv = process.env): string | null {
  const v = env.ELEMENTAL_VOICE_NOTICE_DM?.trim();
  return v ? v : null;
}

/** Discord's answer to a failed DM: closed (they don't take DMs), pause (rate limit or anti-spam), or failed. */
export function classifyDmError(error: unknown): "closed" | "pause" | "failed" {
  const e = error as { code?: unknown; status?: unknown; name?: string } | null;
  if (e?.code === 50007) return "closed";
  // 429 rate limit; 40003 opening DMs too fast; 40004 sending temporarily disabled (anti-spam); 20016 slowmode.
  if (e?.status === 429 || e?.code === 40003 || e?.code === 40004 || e?.code === 20016 || e?.name === "RateLimitError") return "pause";
  return "failed";
}

export interface DmPorts {
  claim(guildId: string, userId: string, channelId: string): Promise<string>;
  result(guildId: string, userId: string, outcome: "sent" | "closed" | "failed" | "release"): Promise<unknown>;
  send(guildId: string, userId: string): Promise<void>;
}

interface Job {
  guildId: string;
  userId: string;
  channelId: string;
}

function code(error: unknown): string {
  const e = error as { code?: unknown; status?: unknown; name?: string } | null;
  return String(e?.code ?? e?.status ?? e?.name ?? "error");
}

/** One DM at a time, DM_GAP_MS apart; paused for PAUSE_MS after a rate limit. */
export class NoticeDmQueue {
  private readonly pending = new Map<string, Job>();
  /** Asked, answered or sent this run: no more database calls for them. */
  private readonly settled = new Set<string>();
  private running: Promise<void> | null = null;
  private stopped = false;
  private pausedUntil = 0;
  readonly counts = { sent: 0, closed: 0, failed: 0, paused: 0 };

  constructor(
    private readonly ports: DmPorts,
    private readonly opts: { gapMs?: number; pauseMs?: number; now?: () => number; sleep?: (ms: number) => Promise<void> } = {},
  ) {}

  enqueue(guildId: string, userId: string, channelId: string): void {
    const key = `${guildId}:${userId}`;
    if (this.stopped || this.settled.has(key) || this.pending.has(key)) return;
    this.pending.set(key, { guildId, userId, channelId });
    void this.drain();
  }

  stop(): void {
    this.stopped = true;
    this.pending.clear();
  }

  /** Resolves when the queue is empty. */
  drain(): Promise<void> {
    this.running ??= this.loop().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async loop(): Promise<void> {
    const now = this.opts.now ?? Date.now;
    const sleep = this.opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms).unref?.()));
    while (!this.stopped && this.pending.size) {
      const wait = this.pausedUntil - now();
      if (wait > 0) await sleep(wait);
      if (this.stopped) break;
      const [key, job] = this.pending.entries().next().value as [string, Job];
      this.pending.delete(key);
      if (await this.one(key, job)) await sleep(this.opts.gapMs ?? DM_GAP_MS);
    }
  }

  /** true when a DM was attempted (the gap applies). */
  private async one(key: string, job: Job): Promise<boolean> {
    let claim: string;
    try {
      claim = await this.ports.claim(job.guildId, job.userId, job.channelId);
    } catch (error) {
      console.warn(`[elemental] voice notice DM claim skipped (${code(error)})`);
      return false;
    }
    if (claim !== "go") {
      // not_team_room may change on their next join; everything else is final.
      if (claim !== "not_team_room") this.settled.add(key);
      return false;
    }
    let outcome: "sent" | "closed" | "failed" | "pause" = "sent";
    try {
      await this.ports.send(job.guildId, job.userId);
    } catch (error) {
      outcome = classifyDmError(error);
      if (outcome !== "closed") console.warn(`[elemental] voice notice DM ${outcome} (${code(error)})`);
    }
    if (outcome === "pause") {
      this.pausedUntil = (this.opts.now ?? Date.now)() + (this.opts.pauseMs ?? PAUSE_MS);
      this.counts.paused += 1;
      // Release the claim so a later join asks again; a few tries, since a stuck claim drops them for the edition.
      for (let attempt = 0; attempt < 3; attempt++) {
        const released = await this.ports.result(job.guildId, job.userId, "release").then(
          () => true,
          () => false,
        );
        if (released) break;
      }
      console.warn(`[elemental] voice notice DMs paused for ${Math.round((this.opts.pauseMs ?? PAUSE_MS) / 60_000)} minutes`);
      return true;
    }
    this.settled.add(key);
    this.counts[outcome] += 1;
    await this.ports.result(job.guildId, job.userId, outcome).catch((error: unknown) => console.warn(`[elemental] voice notice DM result skipped (${code(error)})`));
    console.log(`[elemental] voice notice DMs: sent ${this.counts.sent}, closed ${this.counts.closed}, failed ${this.counts.failed}`);
    return true;
  }
}

function dmPorts(rt: ElementalRuntime): DmPorts {
  return {
    claim: (g, u, c) => rt.api.call<string>(DM_FNS.claim, g, u, c),
    result: (g, u, o) => rt.api.call(DM_FNS.result, g, u, o),
    async send(guildId, userId) {
      const user = await rt.client.users.fetch(userId);
      await user.send(voiceNoticeMessage(guildId));
    },
  };
}

export const feature: ElementalFeature = {
  name: "voicedm",
  start(rt) {
    const edition = noticeDmEdition();
    if (!edition || typeof rt.client?.on !== "function") return;
    const queue = new NoticeDmQueue(dmPorts(rt));
    const isBot = (id: string) => id === rt.client.user?.id || rt.client.users?.cache?.get(id)?.bot === true;
    const ours = async (guildId: string) => rt.env.guildIds.includes(guildId) && (await rt.settings.get(guildId))?.edition === edition;
    const onVoice = (oldState: VoiceState, newState: VoiceState) => {
      if (!newState.channelId || newState.channelId === oldState.channelId) return;
      if (newState.member?.user?.bot || isBot(newState.id)) return;
      const guildId = newState.guild.id;
      const channelId = newState.channelId;
      void ours(guildId)
        .then((yes) => yes && queue.enqueue(guildId, newState.id, channelId))
        .catch(() => undefined);
    };
    const scan = async () => {
      if (!rt.connected()) return;
      for (const guildId of rt.env.guildIds) {
        const guild = rt.client.guilds?.cache?.get(guildId);
        if (!guild?.available || !(await ours(guildId).catch(() => false))) continue;
        for (const p of presentIn(guild.voiceStates.cache.values(), isBot)) queue.enqueue(guildId, p.user_id, p.channel_id);
      }
    };
    rt.client.on(Events.VoiceStateUpdate, onVoice);
    const first = setTimeout(() => void scan().catch(() => undefined), FIRST_SCAN_MS);
    const every = setInterval(() => void scan().catch(() => undefined), SCAN_EVERY_MS);
    first.unref?.();
    every.unref?.();
    return () => {
      rt.client.off(Events.VoiceStateUpdate, onVoice);
      clearTimeout(first);
      clearInterval(every);
      queue.stop();
    };
  },
};
