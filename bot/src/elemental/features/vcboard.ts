import { Events, Routes, escapeMarkdown, type RESTPostAPIChannelMessageJSONBody, type VoiceState } from "discord.js";

import { isLive, type TeamJson } from "../channels";
import { settingsFast, type ElementalFeature, type ElementalRuntime, type ElementalSettings } from "../context";
import { VCBOARD, type StaffDmCopy } from "../copy/vcBoard";
import { isSnowflake, isUuid } from "../ids";
import { canTakeCall } from "../teamRoom";
import { teamCanvasUrl } from "./canvas";

/**
 * Staff links by DM (Big, 2026-12-06: "dm is ok"): when a Host, Helper or
 * Mentor joins a team's voice room, the bot DMs that staff member the team's
 * name, its whiteboard link and its staff notes page. Nothing is posted in
 * the voice room.
 *
 * Safeguarding: this is the only file in bot/src/elemental that may DM
 * (core.test.ts "no direct messages" names it), and it DMs only a member who
 * holds Host, Helper or Mentor right now (staffJoined), never a student,
 * Judge or Safety-only account. Students are minors; staff are adults.
 *
 * - Trigger: a voice state change into a live team's voice room
 *   (elemental_teams.discord_voice_channel_id). Bots, moves within the same
 *   channel and every other channel are ignored.
 * - Whiteboard: the bot's canvas pin in the team's text channel
 *   (canvas.ts teamCanvasUrl), the same link the team sees pinned.
 * - Notes: only with ELEMENTAL_TEAM_NOTES_LIVE=1 (env.ts teamNotesLive), so no
 *   DM links the page before it is live; off, the DM has no notes line and
 *   nothing is read. On: teamNotesUrl(elemental_teams.hackathon_team_id),
 *   read with elemental_bot_team_hackathon_id. A team made in Discord has none, and a
 *   database without that function yet gives none: the DM says so.
 * - No spam: one DM per (staff member, team) per DM_EVERY_MS, in memory,
 *   counted even when the DM fails, so a rejoin does not retry at once.
 * - Closed DMs (Discord 50007) log ids only and nothing else happens. Logs
 *   never carry a name, a project name or any message text.
 */

export const TEAM_GET_FN = "elemental_bot_team_get";
export const TEAM_HACKATHON_ID_FN = "elemental_bot_team_hackathon_id";
/** At most one DM per staff member and team this often. */
export const DM_EVERY_MS = 10 * 60_000;
/** Discord: "Cannot send messages to this user" (DMs closed). */
export const DM_CLOSED = "50007";

/** The staff notes page for a team (built on the web; contract from the lead thread, 2026-12-06). */
export function teamNotesUrl(hackathonTeamId: string): string {
  return `https://www.passionseed.org/hackathon/elemental/team-notes/${hackathonTeamId}`;
}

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

/** The DM. Mentions never ping; the project name cannot break the formatting. */
export function dmBody(dm: StaffDmCopy): RESTPostAPIChannelMessageJSONBody {
  return { content: VCBOARD.dm({ ...dm, project: escapeMarkdown(dm.project) }), allowed_mentions: { parse: [] } };
}

export interface DmPorts {
  settings(guildId: string): Promise<ElementalSettings | null>;
  teamOfVoice(guildId: string, channelId: string): Promise<TeamJson | null>;
  boardUrl(teamChannelId: string): Promise<string | null>;
  hackathonTeamId(guildId: string, teamId: string): Promise<string | null>;
  dm(userId: string, body: RESTPostAPIChannelMessageJSONBody): Promise<void>;
}

export interface StaffDmOptions {
  /** ELEMENTAL_TEAM_NOTES_LIVE=1: include the team notes link. */
  notesLive?: boolean;
  everyMs?: number;
  now?: () => number;
}

export type DmOutcome = "sent" | "debounced" | "closed" | "failed" | "ignored";

function code(error: unknown): string {
  const e = error as { code?: unknown; status?: number; name?: string } | null;
  return String(e?.code ?? e?.status ?? e?.name ?? "error");
}

/** Sends the staff DMs and remembers when, per (guild, staff member, team). */
export class StaffDms {
  private readonly sent = new Map<string, number>();
  private readonly notesLive: boolean;
  private readonly everyMs: number;
  private readonly now: () => number;

  constructor(
    private readonly ports: DmPorts,
    options: StaffDmOptions = {},
  ) {
    this.notesLive = options.notesLive === true;
    this.everyMs = options.everyMs ?? DM_EVERY_MS;
    this.now = options.now ?? Date.now;
  }

  /** How many (staff member, team) pairs are remembered (tests). */
  get size(): number {
    return this.sent.size;
  }

  async onMove(move: VoiceMove): Promise<DmOutcome> {
    if (move.isBot || !move.to || move.to === move.from) return "ignored";
    const settings = await this.ports.settings(move.guildId);
    // Safeguarding: only Host, Helper or Mentor ever get past here.
    if (!settings || !staffJoined(move, settings)) return "ignored";
    const team = await this.ports.teamOfVoice(move.guildId, move.to);
    if (!team || !isTeamVoiceRoom(team, move.to)) return "ignored";

    const at = this.now();
    for (const [k, t] of this.sent) if (at - t >= this.everyMs) this.sent.delete(k);
    const key = `${move.guildId}|${move.userId}|${team.team_id}`;
    if (this.sent.has(key)) return "debounced";
    this.sent.set(key, at);

    const [boardUrl, notesUrl] = await Promise.all([
      this.board(team),
      this.notesLive ? this.notes(move.guildId, team.team_id) : Promise.resolve(undefined),
    ]);
    try {
      await this.ports.dm(move.userId, dmBody({ project: team.project_name, slot: team.slot, boardUrl, notesUrl }));
      return "sent";
    } catch (error) {
      const c = code(error);
      if (c === DM_CLOSED) {
        console.warn(`[elemental] staff dm closed (guild ${move.guildId}, user ${move.userId})`);
        return "closed";
      }
      console.warn(`[elemental] staff dm not sent (guild ${move.guildId}, user ${move.userId}, ${c})`);
      return "failed";
    }
  }

  private async board(team: TeamJson): Promise<string | null> {
    if (!team.channel_id) return null;
    try {
      return await this.ports.boardUrl(team.channel_id);
    } catch (error) {
      console.warn(`[elemental] staff dm: whiteboard link not read (${code(error)})`);
      return null;
    }
  }

  private async notes(guildId: string, teamId: string): Promise<string | null> {
    try {
      const id = await this.ports.hackathonTeamId(guildId, teamId);
      return isUuid(id) ? teamNotesUrl(id) : null;
    } catch (error) {
      console.warn(`[elemental] staff dm: notes link not read (${code(error)})`);
      return null;
    }
  }

  stop(): void {
    this.sent.clear();
  }
}

interface Rest {
  post(route: string, options?: unknown): Promise<unknown>;
}

function discordPorts(rt: ElementalRuntime): DmPorts {
  const rest = () => rt.client.rest as unknown as Rest;
  return {
    settings: (guildId) => settingsFast(rt, guildId),
    teamOfVoice: (guildId, channelId) => rt.api.call<TeamJson | null>(TEAM_GET_FN, guildId, null, null, channelId),
    boardUrl: (teamChannelId) => teamCanvasUrl(rt, teamChannelId),
    hackathonTeamId: (guildId, teamId) => rt.api.call<string | null>(TEAM_HACKATHON_ID_FN, guildId, teamId),
    // Staff only: StaffDms.onMove checked the role first.
    dm: async (userId, body) => {
      const id = ((await rest().post(Routes.userChannels(), { body: { recipient_id: userId } })) as { id?: unknown } | null)?.id;
      if (!isSnowflake(id)) throw new Error("no_dm_channel");
      await rest().post(Routes.channelMessages(id), { body });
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

export const feature: ElementalFeature = {
  name: "vcboard",
  start(rt) {
    if (typeof rt.client?.on !== "function") return;
    const dms = new StaffDms(discordPorts(rt), { notesLive: rt.env.teamNotesLive === true });
    const onVoice = (oldState: VoiceState, newState: VoiceState) => {
      const move = voiceMove(oldState, newState);
      if (!move || !rt.env.guildIds.includes(move.guildId)) return;
      dms.onMove(move).catch((error: unknown) => console.warn(`[elemental] staff dm skipped (${code(error)})`));
    };
    rt.client.on(Events.VoiceStateUpdate, onVoice);
    return () => {
      rt.client.off(Events.VoiceStateUpdate, onVoice);
      dms.stop();
    };
  },
};
