import { AttachmentBuilder, ChannelType, type Client } from "discord.js";

import { ENCOUNTER_BLOCK_MINUTES, ENCOUNTER_ODDS, type EncounterOpen } from "@/lib/shift-island/encounter";
import { treeItem } from "@/lib/shift-island/tree-style";

import { QuestDbError, QuestError, type QuestApi } from "./api";
import { ENCOUNTER } from "./copy";
import { missingFunction } from "./daily";
import { cid } from "./ids";
import { TREE } from "./island/copy";
import { arrivalGif, revealGif } from "./island/encounter-gif";
import { ButtonStyle, button, buttonRows, renderView, type View, type ViewPayload } from "./ui";
import { islandLinkButton } from "./weblink";

/**
 * P'Seed's encounter in Discord (20261130160000_shift_quest_encounter).
 *
 * Founder decision, 2026-11-30: time together in voice earns a free gacha,
 * "P'Seed's encounter", with island cosmetics for the team. Every 30 minutes a
 * student spends in a voice channel with someone (the together tracker's
 * totals, together.ts) earns one encounter, at most 2 a Bangkok day, only in
 * an active season; staff never do. The database decides all of it.
 *
 * Every 2 minutes the bot asks shift_quest_encounter_grant(), which creates
 * what is due and answers only the encounters it just created (each exactly
 * once, so a retry or a restart never pings twice). For those it posts one
 * message per voice channel, in that channel's own text chat, mentioning only
 * the students who earned one (allowedMentions.users: never a role, @everyone
 * or @here), with the arrival GIF and one เปิดกล่อง button. When the bot
 * cannot post there (no permission, the student already left voice), it falls
 * back to the campfire room's chat, then the news channel. A message that
 * cannot go anywhere is only logged by its code: the encounter still waits on
 * the island, and any encounter message's button opens it.
 *
 * The button (handlers/encounter.ts) opens the presser's own oldest waiting
 * encounter, in the database; anyone else is told kindly that it is not their
 * turn yet. The reveal is a private reply: nobody sees what someone else got.
 *
 * Before the migration the function is missing (SQLSTATE 42883): the loop logs
 * that once and keeps checking. SHIFT_ENCOUNTERS=off switches the loop off.
 */

/** One check every 2 minutes (the together tracker flushes every 5). */
const TICK_MS = 2 * 60_000;
/** At most this many students mentioned in one message. */
export const MAX_MENTIONS = 40;
/** Attachment names. */
export const ARRIVAL_GIF = "pseed-encounter.gif";
export const REVEAL_GIF = "pseed-reveal.gif";

const SNOWFLAKE = /^[0-9]{5,25}$/;

export interface Granted {
  id: string;
  user: string;
}

export interface GrantAnswer {
  encounters: Granted[];
  newsChannelId: string | null;
  coworkingChannelId: string | null;
}

function record(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}

const snowflake = (v: unknown): string | null => (typeof v === "string" && SNOWFLAKE.test(v) ? v : null);

/** shift_quest_encounter_grant's answer with every field checked; entries without a Discord id are dropped. */
export function grantFrom(raw: unknown): GrantAnswer {
  const r = record(raw);
  const encounters: Granted[] = [];
  for (const item of Array.isArray(r.encounters) ? r.encounters : []) {
    const e = record(item);
    const user = snowflake(e.user);
    if (typeof e.id === "string" && user) encounters.push({ id: e.id, user });
  }
  return { encounters, newsChannelId: snowflake(r.news_channel_id), coworkingChannelId: snowflake(r.coworking_channel_id) };
}

/** One message to send: where to try, in order, and whom it mentions. */
export interface Room {
  channels: string[];
  users: string[];
}

/**
 * The messages for one grant: the students grouped by the voice channel they
 * sit in now (voiceOf), each group tried in its own channel first, then the
 * campfire room, then the news channel; a student not in voice any more goes
 * straight to the fallbacks. Each student once (two encounters, one mention),
 * at most MAX_MENTIONS per message. Groups with nowhere to go are dropped.
 */
export function roomsFor(grant: GrantAnswer, voiceOf: (user: string) => string | null): Room[] {
  const fallbacks = [grant.coworkingChannelId, grant.newsChannelId].filter((c): c is string => !!c);
  const groups = new Map<string, string[]>();
  const seen = new Set<string>();
  for (const { user } of grant.encounters) {
    if (seen.has(user)) continue;
    seen.add(user);
    const key = voiceOf(user) ?? "";
    groups.set(key, [...(groups.get(key) ?? []), user]);
  }
  const rooms: Room[] = [];
  for (const [voice, users] of groups) {
    const channels = [...new Set([...(voice ? [voice] : []), ...fallbacks])];
    if (!channels.length) continue;
    for (let i = 0; i < users.length; i += MAX_MENTIONS) rooms.push({ channels, users: users.slice(i, i + MAX_MENTIONS) });
  }
  return rooms;
}

/** The arrival card: the GIF, the mentions, why, the button, the odds. */
export function arrivalView(users: readonly string[]): View {
  return {
    tone: "season",
    title: ENCOUNTER.arrivalTitle,
    blocks: [
      { kind: "image", name: ARRIVAL_GIF, alt: ENCOUNTER.arrivalAlt },
      { kind: "text", text: users.map((u) => `<@${u}>`).join(" ") },
      { kind: "text", text: ENCOUNTER.arrival(ENCOUNTER_BLOCK_MINUTES) },
      { kind: "subtext", text: `${ENCOUNTER.odds(ENCOUNTER_ODDS)}\n${ENCOUNTER.onlyYou}` },
    ],
    rows: buttonRows([button(cid("enc_open"), ENCOUNTER.open, ButtonStyle.Success)]),
    files: [new AttachmentBuilder(arrivalGif().gif, { name: ARRIVAL_GIF, description: ENCOUNTER.arrivalAlt })],
  };
}

/** A sent arrival may ping exactly its students, nobody else. */
export function arrivalPayload(users: readonly string[]): ViewPayload {
  return renderView(arrivalView(users), {
    ephemeral: false,
    action: "encounter_post",
    allowedMentions: { users: [...users], parse: [] },
  });
}

/** A look's name with its part of the tree (สีใบ หยก), or the id for one the catalog lost. */
export function lookName(itemId: string): string {
  const item = treeItem(itemId);
  return item ? `${TREE.slots[item.slot]} ${item.name}` : itemId;
}

/**
 * The private answer to เปิดกล่อง: the reveal GIF and what the team got, or a
 * kind line for every other state. Never a loss: 'kept' says P'Seed keeps it.
 */
export function openView(result: EncounterOpen): View {
  const web = islandLinkButton();
  if (result.state === "opened") {
    const name = lookName(result.item);
    const alt = ENCOUNTER.revealAlt(name);
    let files: AttachmentBuilder[] = [];
    try {
      files = [new AttachmentBuilder(revealGif(result.rarity, result.item).gif, { name: REVEAL_GIF, description: alt })];
    } catch (error) {
      console.error(`[shift-quests] encounter reveal not drawn (${(error as Error)?.name ?? "unknown"})`);
    }
    return {
      tone: "season",
      title: ENCOUNTER.openedTitle(ENCOUNTER.rarity[result.rarity]),
      blocks: [
        ...(files.length ? [{ kind: "image" as const, name: REVEAL_GIF, alt }] : []),
        { kind: "text", text: `${ENCOUNTER.opened(name)}\n${ENCOUNTER.wear}` },
        ...(result.left > 0 ? [{ kind: "subtext" as const, text: ENCOUNTER.more(result.left) }] : []),
      ],
      rows: buttonRows([
        ...(web ? [web] : []),
        ...(result.left > 0 ? [button(cid("enc_open"), ENCOUNTER.open, ButtonStyle.Success)] : []),
      ]),
      files,
    };
  }
  const text =
    result.state === "noplot" ? ENCOUNTER.noPlot : result.state === "kept" ? ENCOUNTER.kept : result.state === "staff" ? ENCOUNTER.staff : ENCOUNTER.notYours;
  return { tone: "island", blocks: [{ kind: "text", text }], rows: web && result.state !== "none" ? buttonRows([web]) : [] };
}

/** A channel the bot can post in: a text channel or a voice channel's own chat. */
interface Postable {
  send(payload: unknown): Promise<unknown>;
}

export interface EncounterLoop {
  /** One check now (tests, and the timer). Never throws: failures are logged by code. */
  poll(): Promise<void>;
  stop(): Promise<void>;
}

export interface EncounterOptions {
  guildId: string;
  connected?: () => boolean;
  /** The voice channel a student sits in now (default: the gateway's voice cache). For the tests. */
  voiceOf?: (user: string) => string | null;
  /** A channel to post in, or null (default: the client's channel, if it can take messages). For the tests. */
  channel?: (id: string) => Promise<Postable | null>;
  /** False switches the loop off (SHIFT_ENCOUNTERS=off). */
  enabled?: boolean;
}

function codeOf(error: unknown): string {
  if (error instanceof QuestError) return `sq:${error.code}`;
  if (error instanceof QuestDbError) return `SQLSTATE ${error.sqlstate}`;
  const code = (error as { code?: unknown })?.code;
  return typeof code === "number" || typeof code === "string" ? `discord ${code}` : ((error as Error)?.name ?? "unknown");
}

/** Whether SHIFT_ENCOUNTERS leaves the encounter on (anything but "off"). */
export function encountersEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env.SHIFT_ENCOUNTERS ?? "").trim().toLowerCase() !== "off";
}

export function startEncounters(client: Client, api: QuestApi, options: EncounterOptions): EncounterLoop {
  let stopped = options.enabled === false;
  let running: Promise<void> | null = null;
  let missing = false;
  let problem: string | null = null;

  const voiceOf =
    options.voiceOf ??
    ((user: string) => client.guilds?.cache?.get(options.guildId)?.voiceStates.cache.get(user)?.channelId ?? null);
  const channelOf =
    options.channel ??
    (async (id: string): Promise<Postable | null> => {
      const channel = await client.channels.fetch(id).catch(() => null);
      if (!channel) return null;
      const ok =
        channel.type === ChannelType.GuildVoice ||
        channel.type === ChannelType.GuildText ||
        channel.type === ChannelType.GuildAnnouncement;
      return ok && "send" in channel ? (channel as unknown as Postable) : null;
    });

  function warn(reason: string): void {
    if (reason !== problem) console.warn(`[shift-quests] encounter: ${reason}`);
    problem = reason;
  }

  /** Tries the room's channels in order; true once one took the message. */
  async function post(room: Room): Promise<boolean> {
    const payload = arrivalPayload(room.users);
    for (const id of room.channels) {
      try {
        const channel = await channelOf(id);
        if (!channel) continue;
        await channel.send(payload);
        return true;
      } catch (error) {
        warn(`not posted in a channel (${codeOf(error)}), trying the next`);
      }
    }
    return false;
  }

  async function check(): Promise<void> {
    if (stopped || (options.connected && !options.connected())) return;
    let grant: GrantAnswer;
    try {
      grant = grantFrom(await api.call<unknown>("shift_quest_encounter_grant"));
    } catch (error) {
      if (missingFunction(error)) {
        if (!missing) console.log("[shift-quests] encounter off (the database does not have it yet)");
        missing = true;
        return;
      }
      warn(`grant failed (${codeOf(error)})`);
      return;
    }
    if (missing) console.log("[shift-quests] encounter on");
    missing = false;
    if (!grant.encounters.length) return;
    for (const room of roomsFor(grant, voiceOf)) {
      if (!(await post(room))) warn("an encounter message had nowhere to go (it still waits on the island)");
    }
  }

  function poll(): Promise<void> {
    if (running) return running;
    running = check()
      .catch((error) => warn(`check failed (${codeOf(error)})`))
      .finally(() => {
        running = null;
      });
    return running;
  }

  const timer = stopped ? null : setInterval(() => void poll(), TICK_MS);
  timer?.unref?.();

  return {
    poll,
    async stop() {
      stopped = true;
      if (timer) clearInterval(timer);
      await running;
    },
  };
}
