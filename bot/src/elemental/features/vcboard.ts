import { ButtonStyle, ComponentType, Events, Routes, type RESTPostAPIChannelMessageJSONBody, type VoiceState } from "discord.js";

import { isLive, type TeamJson } from "../channels";
import { notify, settingsFast, type ComponentOrModal, type ElCtx, type ElementalFeature, type ElementalRuntime, type ElementalSettings } from "../context";
import { VCBOARD } from "../copy/vcBoard";
import { cid, isSnowflake, isUuid } from "../ids";
import { canTakeCall } from "../teamRoom";
import { teamCanvasUrl } from "./canvas";

/**
 * Whiteboard in the voice room (Big, 2026-12-06): when a Host, Helper or
 * Mentor joins a team's voice room, the bot posts one line in that room's
 * built-in chat, mentioning them (never a ping), with one button. A normal
 * message cannot be shown to one person only, so the link itself goes in the
 * button's private answer: a Host, Helper or Mentor who presses gets the
 * team's whiteboard link; anyone else gets a refusal and never sees it.
 *
 * - Trigger: a voice state change into a team voice room
 *   (elemental_teams.discord_voice_channel_id of a live team), by a member
 *   holding Host, Helper or Mentor (teamRoom.ts canTakeCall). Students, bots,
 *   moves within the same channel and every other channel are ignored.
 * - The answer holds two links: the whiteboard, and the same board opened
 *   ready to place a comment (?comment=1, app/whiteboard/[id]).
 * - The whiteboard is the bot's canvas pin in the team's text channel
 *   (canvas.ts teamCanvasUrl): the team board, or a later /canvas link.
 * - No spam: one line per (staff member, team) at a time, in memory. When
 *   the staff member leaves, the line is deleted LINE_KEEP_MS later; joining
 *   again before then keeps the old line and posts nothing.
 * - A line the bot cannot post (no View Channel or Send Messages in the voice
 *   chat) logs ids and a code only and still counts, so a rejoin does not
 *   retry it at once. Logs never carry a name or any message text.
 *
 * el|vcboard|<team uuid> is the button; it re-reads the team on every press.
 */

export const VCBOARD_ACTION = "vcboard";
export const TEAM_GET_FN = "elemental_bot_team_get";
/** How long a line stays after its staff member leaves; a rejoin within it posts nothing new. */
export const LINE_KEEP_MS = 10 * 60_000;

/** One voice state change, as the listener reads it. */
export interface VoiceMove {
  guildId: string;
  userId: string;
  isBot: boolean;
  roleIds: readonly string[];
  from: string | null;
  to: string | null;
}

/** The channel a Host, Helper or Mentor just joined, or null for anyone else or no join. */
export function staffJoined(move: VoiceMove, settings: ElementalSettings): string | null {
  if (move.isBot || !move.to || move.to === move.from) return null;
  return canTakeCall(move.roleIds, settings) ? move.to : null;
}

/** Whether channelId is this live team's voice room. */
export function isTeamVoiceRoom(team: Pick<TeamJson, "status" | "voice_channel_id"> | null | undefined, channelId: string): boolean {
  return Boolean(team && isLive(team.status) && team.voice_channel_id && team.voice_channel_id === channelId);
}

/** The board opened ready to place a comment (app/whiteboard/[id] ?comment=1). */
export function commentUrl(boardUrl: string): string {
  const url = new URL(boardUrl);
  url.searchParams.set("comment", "1");
  return url.toString();
}

/** Who may open the link: Host, Helper or Mentor (never Judge, Safety alone or students). */
export function canOpenBoard(memberRoleIds: readonly string[], settings: ElementalSettings): boolean {
  return canTakeCall(memberRoleIds, settings);
}

/** The line and its button. Mentions never ping. */
export function lineBody(staffId: string, teamId: string): RESTPostAPIChannelMessageJSONBody {
  return {
    content: VCBOARD.line(staffId),
    components: [
      {
        type: ComponentType.ActionRow,
        components: [{ type: ComponentType.Button, custom_id: cid(VCBOARD_ACTION, teamId), label: VCBOARD.button, style: ButtonStyle.Primary }],
      },
    ],
    allowed_mentions: { parse: [] },
  };
}

export interface LinePorts {
  settings(guildId: string): Promise<ElementalSettings | null>;
  teamOfVoice(guildId: string, channelId: string): Promise<TeamJson | null>;
  /** Posts in the channel; resolves to the message id. */
  post(channelId: string, body: RESTPostAPIChannelMessageJSONBody): Promise<string>;
  remove(channelId: string, messageId: string): Promise<void>;
}

export interface LineTimers {
  set(run: () => void, ms: number): unknown;
  clear(handle: unknown): void;
}

const REAL_TIMERS: LineTimers = {
  set: (run, ms) => {
    const handle = setTimeout(run, ms);
    (handle as { unref?: () => void }).unref?.();
    return handle;
  },
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

interface Line {
  channelId: string;
  /** Null while posting, or when the post failed. */
  messageId: string | null;
  /** Set while the staff member is out of the room. */
  timer: unknown;
}

export type MoveOutcome = "posted" | "kept" | "failed" | "ignored";

function code(error: unknown): string {
  const e = error as { code?: unknown; status?: number; name?: string } | null;
  return String(e?.code ?? e?.status ?? e?.name ?? "error");
}

/** The lines the bot has up, per (guild, staff member, team). */
export class RoomLines {
  private readonly lines = new Map<string, Line>();

  constructor(
    private readonly ports: LinePorts,
    private readonly keepMs: number = LINE_KEEP_MS,
    private readonly timers: LineTimers = REAL_TIMERS,
  ) {}

  /** How many lines are tracked (tests). */
  get size(): number {
    return this.lines.size;
  }

  async onMove(move: VoiceMove): Promise<MoveOutcome> {
    if (move.from && move.from !== move.to) this.left(move.guildId, move.userId, move.from);
    if (move.isBot || !move.to || move.to === move.from) return "ignored";

    const settings = await this.ports.settings(move.guildId);
    if (!settings || !staffJoined(move, settings)) return "ignored";
    const team = await this.ports.teamOfVoice(move.guildId, move.to);
    if (!team || !isTeamVoiceRoom(team, move.to)) return "ignored";

    const key = `${move.guildId}|${move.userId}|${team.team_id}`;
    const existing = this.lines.get(key);
    if (existing) {
      if (existing.timer !== null) this.timers.clear(existing.timer);
      existing.timer = null;
      return "kept";
    }
    // Held before the post, so a second join while it is in flight posts nothing.
    const line: Line = { channelId: move.to, messageId: null, timer: null };
    this.lines.set(key, line);
    try {
      line.messageId = await this.ports.post(move.to, lineBody(move.userId, team.team_id));
      return "posted";
    } catch (error) {
      console.warn(`[elemental] vc whiteboard line not posted (guild ${move.guildId}, channel ${move.to}, ${code(error)})`);
      return "failed";
    }
  }

  /** The staff member left channelId: each of their lines there goes keepMs later. */
  private left(guildId: string, userId: string, channelId: string): void {
    const prefix = `${guildId}|${userId}|`;
    for (const [key, line] of this.lines) {
      if (!key.startsWith(prefix) || line.channelId !== channelId || line.timer !== null) continue;
      line.timer = this.timers.set(() => this.drop(key, line), this.keepMs);
    }
  }

  private drop(key: string, line: Line): void {
    if (this.lines.get(key) !== line) return;
    this.lines.delete(key);
    if (!line.messageId) return;
    this.ports.remove(line.channelId, line.messageId).catch((error: unknown) => {
      console.warn(`[elemental] vc whiteboard line not deleted (channel ${line.channelId}, ${code(error)})`);
    });
  }

  /** Stops every timer; lines already posted stay in Discord. */
  stop(): void {
    for (const line of this.lines.values()) if (line.timer !== null) this.timers.clear(line.timer);
    this.lines.clear();
  }
}

interface Rest {
  post(route: string, options?: unknown): Promise<unknown>;
  delete(route: string, options?: unknown): Promise<unknown>;
}

function discordPorts(rt: ElementalRuntime): LinePorts {
  const rest = () => rt.client.rest as unknown as Rest;
  return {
    settings: (guildId) => settingsFast(rt, guildId),
    teamOfVoice: (guildId, channelId) => rt.api.call<TeamJson | null>(TEAM_GET_FN, guildId, null, null, channelId),
    post: async (channelId, body) => {
      const id = ((await rest().post(Routes.channelMessages(channelId), { body })) as { id?: unknown } | null)?.id;
      if (!isSnowflake(id)) throw new Error("no_message_id");
      return id;
    },
    remove: async (channelId, messageId) => {
      await rest().delete(Routes.channelMessage(channelId, messageId));
    },
  };
}

/** The listener's view of one voice state change. */
export function voiceMove(oldState: VoiceState, newState: VoiceState): VoiceMove | null {
  const guildId = newState.guild?.id ?? oldState.guild?.id;
  if (!guildId) return null;
  const member = newState.member ?? oldState.member;
  return {
    guildId,
    userId: newState.id,
    isBot: Boolean(member?.user?.bot),
    roleIds: member ? [...member.roles.cache.keys()] : [],
    from: oldState.channelId ?? null,
    to: newState.channelId ?? null,
  };
}

async function runOpen(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  if (!canOpenBoard(ctx.memberRoleIds, ctx.settings)) {
    await notify(i, VCBOARD.notStaff);
    return;
  }
  const [teamId] = args;
  const team = isUuid(teamId) ? await ctx.api.call<TeamJson | null>(TEAM_GET_FN, ctx.guildId, teamId) : null;
  if (!team || !isLive(team.status) || !team.channel_id) {
    await notify(i, VCBOARD.noTeam);
    return;
  }
  let url: string | null;
  try {
    url = await teamCanvasUrl(ctx.rt, team.channel_id);
  } catch (error) {
    console.warn(`[elemental] vc whiteboard link not read (${code(error)})`);
    await notify(i, VCBOARD.failed);
    return;
  }
  await notify(i, url ? VCBOARD.link(team.slot, { board: url, comment: commentUrl(url) }) : VCBOARD.none);
}

export const feature: ElementalFeature = {
  name: "vcboard",
  actions: {
    [VCBOARD_ACTION]: { ack: "ephemeral", run: runOpen },
  },
  start(rt) {
    if (typeof rt.client?.on !== "function") return;
    const lines = new RoomLines(discordPorts(rt));
    const onVoice = (oldState: VoiceState, newState: VoiceState) => {
      const move = voiceMove(oldState, newState);
      if (!move || !rt.env.guildIds.includes(move.guildId)) return;
      lines.onMove(move).catch((error: unknown) => console.warn(`[elemental] vc whiteboard skipped (${code(error)})`));
    };
    rt.client.on(Events.VoiceStateUpdate, onVoice);
    return () => {
      rt.client.off(Events.VoiceStateUpdate, onVoice);
      lines.stop();
    };
  },
};
