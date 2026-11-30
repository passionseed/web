import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  DiscordAPIError,
  type Client,
  type Message,
} from "discord.js";

import { QuestDbError, QuestError, type QuestApi } from "./api";
import type { Campfire } from "./campfire";
import { UPDATE_ROUND } from "./copy";
import { missingFunction } from "./daily";
import { LIVE } from "./island/copy";
import { hostView } from "./island/host";
import { cardSignature } from "./news";
import { renderView, type Block, type View, type ViewPayload } from "./view";
import { ISLAND_LINK_LABEL, islandWebUrl } from "./weblink";

/**
 * The peer update round (วงเล่าความคืบหน้า, 20261130140000_shift_quest_update_round).
 *
 * Students book a seat at tonight's round on the island (the website's
 * shift_quest_update_book; booking closes at the round time, 19:10 Bangkok by
 * default). The bot runs the round as P'Seed (PassionSeed's pixel mascot), in the news channel
 * next to the 18:50 campfire call, with one message a night:
 *
 *   19:05  sent, mentioning each student who booked: the night's one ping.
 *          Only those users may be pinged (allowedMentions.users), never a
 *          role, @everyone or @here. Mentions in the public server, never a DM.
 *   19:10  edited into the round: the speaking order (shuffled by the day, so a
 *          restart keeps it; mentions show server display names) and the 3
 *          things each person says out loud (ทำอะไรไปแล้ว / จะทำอะไรต่อ /
 *          ติดตรงไหน). Edits never ping.
 *   19:45  edited into a short close.
 *
 * Why its own message and not a line in the call: the call is sent at 18:50
 * with a role ping, and Discord never pings on an edit, while booking stays
 * open until 19:10. A user ping needs a new message, so there is exactly one
 * more message, only on nights someone booked. Nobody booked: nothing is sent.
 *
 * Attendance: on every check from 5 minutes before the round to 35 minutes
 * after it (19:05 to 19:45), the Discord ids in the campfire voice room
 * (campfire.present(), the gateway voice cache the guest's drop already uses)
 * that belong to a booked student not yet marked go to
 * shift_quest_update_attended. Only those ids leave the bot; nothing is kept
 * here. The database turns an attended round into an active day and a lantern.
 *
 * SHIFT cohort weeks: the call pauses itself while a SHIFT cohort round is in
 * session (call.ts, roundsInSession), because shift-voice records voice time
 * then and the call promises nobody counts it. The update round does not
 * pause: it promises nothing about time, students booked it on the island,
 * and a round that silently vanished would break that promise.
 *
 * Restart-safe, once a night, as the call: claim (shift_quest_update_claim),
 * send, record (shift_quest_update_mark, compare-and-set). A process that
 * loses the mark deletes its own message. After a stale claim the bot looks
 * for its own message (UPDATE_ROUND.dayLine) first, and when it cannot look it
 * sends nothing that night, so nobody is pinged twice.
 *
 * Before the migration the function is missing (SQLSTATE 42883): the loop
 * logs that once and keeps checking, so it starts by itself once applied.
 * Between 22:00 and 16:30 Bangkok it does not ask the database at all.
 */

/** One check every 30 seconds. */
const TICK_MS = 30_000;
/** After start: lets the gateway connect (and the voice cache fill) before the first check. */
const FIRST_DELAY_MS = 30_000;
/** At most one edit a minute. */
export const EDIT_EVERY_MS = 60_000;
/** Seconds after end_at in which an attendance check is still sent (the database takes it 15 seconds more). */
const LATE_CHECK_S = 10;
/** How many of the channel's latest messages a stale claim looks through for its own message. */
const FIND_LIMIT = 50;
/** Discord: the message was deleted. */
const UNKNOWN_MESSAGE = 10008;
/** At most this many speakers are mentioned (Discord allows 100 user mentions). */
export const MAX_SPEAKERS = 50;
/** Bangkok hours the loop reads the database in (the round time is 17:00 to 21:00). */
const AWAKE_FROM_MIN = 16 * 60 + 30;
const AWAKE_UNTIL_MIN = 22 * 60;

const SNOWFLAKE = /^[0-9]{5,25}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface Booked {
  id: string;
  attended: boolean;
}

/** shift_quest_update_today's answer, checked. Times are unix seconds. */
export interface RoundData {
  day: string;
  pingAt: number;
  roundAt: number;
  endAt: number;
  /** The news channel, where a new round message goes; null while none is set. */
  channelId: string | null;
  coworkingId: string | null;
  /** The booked students (Discord ids), sorted. */
  booked: Booked[];
  due: boolean;
  messageId: string | null;
  messageChannelId: string | null;
}

export type RoundStage = "ping" | "round" | "done";

export interface UpdateRoundLoop {
  /** One check now (tests, and the timer). Never throws: failures are logged by code. */
  poll(): Promise<void>;
  stop(): Promise<void>;
}

export interface UpdateRoundOptions {
  guildId?: string;
  connected?: () => boolean;
  /** Who sits at the campfire now (attendance; passed on, never kept). */
  campfire: Pick<Campfire, "present">;
  now?: () => number;
}

function snowflake(value: unknown): string | null {
  return typeof value === "string" && SNOWFLAKE.test(value) ? value : null;
}

function record(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}

function seconds(value: unknown): number | null {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** shift_quest_update_today's answer with every field checked; null when there is no round tonight (or it is malformed). */
export function normalizeRound(raw: unknown): RoundData | null {
  const r = record(raw);
  if (typeof r.day !== "string" || !DAY.test(r.day)) return null;
  const [pingAt, roundAt, endAt] = [r.ping_at, r.round_at, r.end_at].map(seconds);
  if (!pingAt || !roundAt || !endAt || !(pingAt <= roundAt && roundAt < endAt)) return null;
  const seen = new Set<string>();
  const booked: Booked[] = [];
  for (const item of Array.isArray(r.booked) ? r.booked : []) {
    const b = record(item);
    const id = snowflake(b.id);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    booked.push({ id, attended: b.attended === true });
  }
  booked.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const messageId = snowflake(r.message_id);
  const channelId = snowflake(r.channel_id);
  return {
    day: r.day,
    pingAt,
    roundAt,
    endAt,
    channelId,
    coworkingId: snowflake(r.coworking_channel_id),
    booked,
    due: r.due === true,
    messageId,
    messageChannelId: messageId ? (snowflake(r.message_channel_id) ?? channelId) : null,
  };
}

/** Where the night is at nowMs: before the ping (null), the ping, the round, done from end_at. */
export function stageAt(d: Pick<RoundData, "pingAt" | "roundAt" | "endAt">, nowMs: number): RoundStage | null {
  const t = nowMs / 1000;
  if (t < d.pingAt) return null;
  if (t >= d.endAt) return "done";
  if (t >= d.roundAt) return "round";
  return "ping";
}

/** FNV-1a, 32 bits: a stable number for a string. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * The night's speaking order: the booked ids shuffled by the day, so every
 * check, edit and restart gives the same order, and no one is first because
 * they booked first (or have the smallest id). At most MAX_SPEAKERS.
 */
export function speakingOrder(day: string, ids: readonly string[]): string[] {
  return [...new Set(ids)]
    .map((id) => ({ id, key: hash(`${day}:${id}`) }))
    .sort((a, b) => a.key - b.key || (a.id < b.id ? -1 : 1))
    .map((x) => x.id)
    .slice(0, MAX_SPEAKERS);
}

export interface RoundViewOptions {
  guildId: string;
  webUrl: string | null;
}

function linkButton(url: string, label: string): ButtonBuilder {
  return new ButtonBuilder().setStyle(ButtonStyle.Link).setURL(url).setLabel(label);
}

/**
 * The round message at a stage. ping: the mentions, then P'Seed's line;
 * round: the speaking order (mentions) and the 3 prompts; done: the close.
 * The fine print and the issue line always; links to the campfire voice room
 * (not when done) and the web island.
 */
export function roundView(d: RoundData, stage: RoundStage, o: RoundViewOptions): View {
  const order = speakingOrder(d.day, d.booked.map((b) => b.id));
  const blocks: Block[] = [];
  let title: string;
  switch (stage) {
    case "ping":
      title = UPDATE_ROUND.pingTitle;
      if (order.length > 0) blocks.push({ kind: "text", text: order.map((id) => `<@${id}>`).join(" ") });
      blocks.push({ kind: "text", text: UPDATE_ROUND.ping(d.roundAt) });
      break;
    case "round":
      title = UPDATE_ROUND.roundTitle;
      if (order.length > 0) {
        blocks.push({
          kind: "text",
          text: [`**${UPDATE_ROUND.orderHeading}**`, ...order.map((id, i) => UPDATE_ROUND.orderLine(i + 1, `<@${id}>`))].join("\n"),
        });
      }
      blocks.push({ kind: "text", text: UPDATE_ROUND.prompts });
      blocks.push({ kind: "text", text: UPDATE_ROUND.rhythm });
      break;
    case "done":
      title = UPDATE_ROUND.doneTitle;
      blocks.push({ kind: "text", text: UPDATE_ROUND.done });
      break;
  }
  blocks.push({ kind: "subtext", text: [UPDATE_ROUND.fine, UPDATE_ROUND.dayLine(d.day)].join("\n") });

  const buttons: ButtonBuilder[] = [];
  if (stage !== "done" && d.coworkingId && SNOWFLAKE.test(o.guildId)) {
    buttons.push(linkButton(`https://discord.com/channels/${o.guildId}/${d.coworkingId}`, LIVE.join));
  }
  if (o.webUrl) buttons.push(linkButton(o.webUrl, ISLAND_LINK_LABEL));
  const rows = buttons.length > 0 ? [new ActionRowBuilder<ButtonBuilder>().addComponents(...buttons)] : [];
  // P'Seed hosts the round: its portrait beside the first line (cheering at the close).
  return hostView({ tone: "island", title, blocks, rows }, stage === "done" ? "happy" : "idle");
}

/**
 * The payload: a send may ping exactly the booked students (nobody else, no
 * role, never @everyone or @here); an edit pings nobody (Discord never pings
 * on an edit anyway).
 */
export function roundPayload(view: View, d: Pick<RoundData, "day" | "booked">, kind: "send" | "edit"): ViewPayload {
  const users = speakingOrder(d.day, d.booked.map((b) => b.id));
  const allowedMentions = kind === "send" && users.length > 0 ? { users, parse: [] as [] } : { parse: [] as [] };
  return renderView(view, { ephemeral: false, action: `update_round_${kind}`, allowedMentions });
}

/** The send's nonce (Discord enforces it): one per Bangkok day, at most 25 characters. */
export function roundNonce(day: string): string {
  return `sqround${day.replace(/-/g, "")}`;
}

/**
 * The ids to report as present: booked students not marked yet who sit in
 * the room now. Everyone else in the room stays with the bot.
 */
export function presentBooked(d: Pick<RoundData, "booked">, present: readonly string[] | null): string[] {
  if (!present) return [];
  const waiting = new Set(d.booked.filter((b) => !b.attended).map((b) => b.id));
  return [...new Set(present)].filter((id) => waiting.has(id));
}

/** Minutes since Bangkok midnight. */
function bangkokMinutes(nowMs: number): number {
  const d = new Date(nowMs + 7 * 3600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
}

/** A failure as a code only: database messages can carry student text, which never goes to logs. */
function reasonOf(error: unknown): string {
  if (error instanceof DiscordAPIError) return `discord ${error.code} (${error.status})`;
  if (error instanceof QuestError) return `sq:${error.code}`;
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  return (error as Error)?.name ?? "unknown";
}

function isUnknownMessage(error: unknown): boolean {
  return error instanceof DiscordAPIError && Number(error.code) === UNKNOWN_MESSAGE;
}

type Sendable = {
  id?: string;
  send(payload: unknown): Promise<Message>;
  messages?: { fetch(arg: unknown): Promise<unknown> };
};

/** Tonight's recorded message as this process last saw it. */
interface Shown {
  day: string;
  messageId: string;
  sig: string;
  /** When it was last edited (0: never by this process). */
  at: number;
  /** Deleted in Discord: no more edits that night, never a repost. */
  gone: boolean;
  message?: Message;
}

export function startUpdateRound(client: Client, api: QuestApi, options: UpdateRoundOptions): UpdateRoundLoop {
  const now = options.now ?? Date.now;
  const guildId = options.guildId ?? "";
  let stopped = false;
  let running: Promise<void> | null = null;
  /** The last failure of each job, so each cause is logged once until that job works again. */
  const problems = new Map<string, string>();
  let shown: Shown | null = null;
  /** A sent message whose mark failed with a database error: retried before anything else. */
  let unmarked: { day: string; channelId: string; message: Message } | null = null;
  /** The function is missing (before the migration): logged once. */
  let missing = false;

  function warnOnce(job: string, reason: string): void {
    if (problems.get(job) === reason) return;
    problems.set(job, reason);
    console.warn(`[shift-quests] update round: ${reason}`);
  }

  const viewOf = (d: RoundData, stage: RoundStage) => roundView(d, stage, { guildId, webUrl: islandWebUrl() });

  /** A text or announcement channel of the SHIFT server, or null (logged once). Never a DM or a thread. */
  async function target(channelId: string, job: string): Promise<Sendable | null> {
    const channel = await client.channels.fetch(channelId);
    const ok =
      !!channel &&
      (channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildAnnouncement) &&
      (!options.guildId || channel.guildId === options.guildId);
    if (!ok) {
      warnOnce(job, `channel ${channelId} is not a text or announcement channel of the SHIFT server`);
      return null;
    }
    return channel as unknown as Sendable;
  }

  /** Records a sent message (compare-and-set); deletes it when another process recorded the night's first. */
  async function mark(post: { day: string; channelId: string; message: Message }, d: RoundData | null): Promise<void> {
    let kept: string | null;
    try {
      kept = await api.call<string | null>("shift_quest_update_mark", post.day, post.channelId, post.message.id);
    } catch (error) {
      if (error instanceof QuestError) {
        unmarked = null;
        shown = null;
        await post.message.delete().catch(() => undefined);
      } else {
        unmarked = post;
      }
      throw error;
    }
    unmarked = null;
    if (kept !== post.message.id) {
      shown = null;
      await post.message.delete().catch(() => undefined);
      return;
    }
    problems.delete("post");
    if (d && d.day === post.day) {
      d.messageId = post.message.id;
      d.messageChannelId = post.channelId;
    }
    console.log(`[shift-quests] update round posted for ${post.day} (${d?.booked.length ?? 0} booked)`);
  }

  /** This bot's own round message of `day` among the channel's latest; null when none, "failed" when it could not look. */
  async function findPosted(channel: Sendable, day: string): Promise<Message | null | "failed"> {
    if (!channel.messages) return "failed";
    const marker = UPDATE_ROUND.dayLine(day);
    try {
      const found = (await channel.messages.fetch({ limit: FIND_LIMIT })) as { values(): Iterable<Message> } | null;
      for (const m of found?.values() ?? []) {
        if (client.user && m.author?.id !== client.user.id) continue;
        if (JSON.stringify(m.components ?? []).includes(marker)) return m;
      }
      return null;
    } catch {
      return "failed";
    }
  }

  /** Tonight's message, once: claim, then send (or find the one a stopped process sent), then mark. */
  async function post(d: RoundData, stage: RoundStage): Promise<void> {
    if (!d.channelId || d.booked.length === 0) return;
    const channel = await target(d.channelId, "post");
    if (!channel || stopped) return;
    const claim = await api.call<string | null>("shift_quest_update_claim", d.day, d.channelId);
    if (claim !== "new" && claim !== "stale") return;
    let message: Message | null = null;
    if (claim === "stale") {
      const found = await findPosted(channel, d.day);
      if (found === "failed") {
        warnOnce("post", "could not read the news channel to recover a stale claim; nothing sent, so nobody is pinged twice");
        return;
      }
      message = found;
    }
    if (!message) {
      const payload = roundPayload(viewOf(d, stage), d, "send");
      message = await channel.send({ ...payload, nonce: roundNonce(d.day), enforceNonce: true });
      shown = { day: d.day, messageId: message.id, sig: cardSignature(payload.components), at: now(), gone: false, message };
    }
    await mark({ day: d.day, channelId: d.channelId, message }, d);
  }

  /** Keeps tonight's message reading as it should now: an edit only when its text changes, at most once a minute. */
  async function keep(d: RoundData, stage: RoundStage): Promise<void> {
    if (!d.messageId || !d.messageChannelId) return;
    const nowMs = now();
    const same = shown?.day === d.day && shown.messageId === d.messageId ? shown : null;
    if (same?.gone) return;
    const payload = roundPayload(viewOf(d, stage), d, "edit");
    const sig = cardSignature(payload.components);
    if (same && same.sig === sig) return;
    if (same && same.at > 0 && nowMs - same.at < EDIT_EVERY_MS) return;
    let message = same?.message;
    try {
      if (!message) {
        const channel = await target(d.messageChannelId, "edit");
        if (!channel?.messages) return;
        message = (await channel.messages.fetch({ message: d.messageId, force: true })) as Message;
        const current = cardSignature(message.components);
        shown = { day: d.day, messageId: d.messageId, sig: current, at: 0, gone: false, message };
        if (current === sig) return;
      }
      // The portrait goes again with every edit (attachments: [] drops the old copy), so the thumbnail never points at
      // a file the message lacks, also on a message an earlier release sent without it.
      await message.edit({ components: payload.components, files: payload.files, attachments: [], flags: payload.flags, allowedMentions: { parse: [] } });
    } catch (error) {
      if (isUnknownMessage(error)) {
        shown = { day: d.day, messageId: d.messageId, sig, at: nowMs, gone: true };
        warnOnce("edit", `the round message for ${d.day} was deleted in Discord; no more edits tonight`);
        return;
      }
      throw error;
    }
    shown = { day: d.day, messageId: d.messageId, sig, at: nowMs, gone: false, message };
    problems.delete("edit");
  }

  /** Booked students sitting at the campfire now, during the window: marked attended by the database. */
  async function attend(d: RoundData): Promise<void> {
    const t = now() / 1000;
    if (t < d.pingAt || t >= d.endAt + LATE_CHECK_S) return;
    const ids = presentBooked(d, options.campfire.present());
    if (ids.length === 0) return;
    const marked = Number(await api.call<number | null>("shift_quest_update_attended", d.day, ids));
    problems.delete("attend");
    for (const b of d.booked) if (ids.includes(b.id)) b.attended = true;
    if (marked > 0) console.log(`[shift-quests] update round ${d.day}: ${marked} more at the campfire`);
  }

  async function tick(): Promise<void> {
    if (stopped || (options.connected && !options.connected())) return;
    const minutes = bangkokMinutes(now());
    if (minutes < AWAKE_FROM_MIN || minutes >= AWAKE_UNTIL_MIN) return;
    if (unmarked) {
      try {
        await mark(unmarked, null);
      } catch (error) {
        warnOnce("post", reasonOf(error));
      }
    }
    let raw: unknown;
    try {
      raw = await api.call<unknown>("shift_quest_update_today");
    } catch (error) {
      if (missingFunction(error)) {
        if (!missing) console.log("[shift-quests] update round off (the database does not have it yet)");
        missing = true;
        return;
      }
      throw error;
    }
    if (missing) {
      missing = false;
      console.log("[shift-quests] update round on");
    }
    problems.delete("read");
    const d = normalizeRound(raw);
    if (!d) return;
    const stage = stageAt(d, now());
    if (!stage) return;
    const jobs: [string, () => Promise<void>][] = [
      ["attend", () => attend(d)],
      ["post", async () => (!unmarked && d.due && !d.messageId && stage !== "done" ? post(d, stage) : undefined)],
      ["edit", () => keep(d, stageAt(d, now()) ?? stage)],
    ];
    for (const [job, run] of jobs) {
      if (stopped) return;
      try {
        await run();
      } catch (error) {
        warnOnce(job, `${job} failed: ${reasonOf(error)}`);
      }
    }
  }

  function poll(): Promise<void> {
    if (stopped) return Promise.resolve();
    if (running) return running;
    running = tick()
      .catch((error) => warnOnce("read", `the round could not be read: ${reasonOf(error)}`))
      .finally(() => {
        running = null;
      });
    return running;
  }

  const first = setTimeout(() => void poll(), FIRST_DELAY_MS);
  first.unref?.();
  const timer = setInterval(() => void poll(), TICK_MS);
  timer.unref?.();

  return {
    poll,
    async stop() {
      stopped = true;
      clearTimeout(first);
      clearInterval(timer);
      await running;
    },
  };
}
