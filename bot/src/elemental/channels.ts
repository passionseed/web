import {
  ChannelType,
  OverwriteType,
  PermissionFlagsBits,
  Routes,
  type Client,
  type Guild,
  type GuildBasedChannel,
  type MessageCreateOptions,
} from "discord.js";

import { ElementalError } from "./api";
import { COPY } from "./copy/teams";
import type { ElementalRuntime, ElementalSettings } from "./context";
import { isSnowflake } from "./ids";
import { ELEMENTS, STAFF_ROLES, TEAM_CHANNEL_STAFF, isElement, roleId, type ElementKey } from "./roles";
import { classifyMembers } from "./staffcheck";
import { closeDeadBoards, syncTeamBoard } from "./teamBoard";
import {
  PANEL_IDS,
  PANEL_MARKS,
  PANEL_POST_KIND,
  guildStaffGuards,
  hasPaidOverwrite,
  isOpenRoom,
  isVoiceLocked,
  panelMessage,
  type PanelState,
  slotName,
  teamRoomNames,
  type NamedTeam,
  type RoomNames,
  type StaffGuards,
} from "./teamRoom";

/**
 * Team channels: one private text channel per live team, named after its
 * project (teamRoom.ts teamRoomNames: a slug of the PII-checked project name,
 * plot suffix on a clash; Big, 2026-12-04), with "fire-07" in the topic, in
 * the element's first category with room. Its pinned panel lets the team
 * make the room Open to every Paid student (teamRoom.ts).
 *
 * Who sees it (the safeguarding rule, AGENTS.md: no private 1:1 space
 * between an adult and a student):
 * - @everyone: denied;
 * - the team's members: the room opens with the first student in the server
 *   (Big, 2026-12-05: 31 teams sat with no room while their teammates had not
 *   connected Discord yet);
 * - Host (required), Helper and Mentor, always as ROLES, never as a person,
 *   and only once at least 2 students are in (STAFF_MIN_STUDENTS): a room
 *   with one student holds that student and the bot, never one student
 *   alone with staff;
 * - the bot;
 * - never the Judge role.
 *
 * Creation and every later edit run on rt.queues.channels (keyed by guild,
 * 429-aware), and each run re-reads the team from SQL, so a retry, a restart
 * or a second request converges on the same channel. E34 (staff team ops)
 * reuses syncTeamChannel after a rename, element change, move or archive.
 *
 * Every sync reads each member's Discord roles first (classifyMembers):
 * someone holding a staff role (Host, Helper, Mentor, Judge, Safety) is
 * staff, never a student, even without the island's is_staff flag, so they
 * never get a member overwrite (a Judge must not see team chat). Only
 * students who are in the server and hold Paid count and get an overwrite.
 * A channel with one of them holds that student and the bot (no staff roles);
 * with none it is locked to staff roles and the bot (or not made yet).
 *
 * Every sync sets the full overwrite list, so it also revokes: an account
 * that was relinked away, or a member who left or stopped being paid, loses
 * its overwrite. SQL flags such a team (reconcile_at, roster_version) and the
 * sweep runs it. What SQL cannot see (someone left the server, or gained or
 * lost a staff role or Paid; the bot has no member events without a
 * privileged intent) the audit finds (auditTeamChannels) and flags the same way.
 *
 * Server permissions the bot's role needs: Manage Channels (create, rename,
 * move), Manage Roles (Discord requires it to change a channel's overwrites,
 * so every sync after creation, e.g. a teammate joining, fails without it),
 * every permission in MEMBER_ALLOW (an overwrite may only grant what the bot
 * holds) and Pin Messages or Manage Messages for the welcome pin.
 *
 * Voice rooms: next to the text channel each team gets a voice channel named
 * after the project as typed, in the same category, made, renamed, moved, synced and
 * locked in the same runs. Every Paid student sees it (Big, 2026-12-06) and
 * may connect unless the team locked it with the panel (unlocked by default;
 * other teams connect only once the team has 2 students in the server); the
 * team's students always may, from the first one. Host, Helper and Mentor
 * may always join (VOICE_STAFF_ALLOW); Judges never see it. With no
 * students it holds no member at all and other teams do not see it. Every bit its overwrites
 * use (Connect, Speak, Use Voice Activity) is in setup-guild.ts BOT_NEEDS,
 * and a sync skips the room while the bot lacks one (botHas).
 */

/** Discord's cap on channels in one category. */
export const CATEGORY_LIMIT = 50;
/** A team's rooms open with this many students in the server (fewer: no room, or locked). */
export const MIN_CHANNEL_MEMBERS = 1;
/** Staff roles see a team's text room, and the room may be Open, only from this many students: never one student alone with staff. */
export const STAFF_MIN_STUDENTS = 2;
/** How often pending teams are looked for again (after a restart, a 403, a full category). */
export const SWEEP_INTERVAL_MS = 3 * 60_000;
/** How often active teams' channels are checked against the server (auditTeamChannels). */
export const AUDIT_INTERVAL_MS = 5 * 60_000;
/** posts kind for the pinned welcome (elemental_bot_post_claim). */
export const WELCOME_POST_KIND = "team_welcome";
/** A welcome claimed but never marked (a crash mid-send) can be taken over after this. */
export const WELCOME_LEASE_SECONDS = 600;

const P = PermissionFlagsBits;
/** What members and the team-channel staff roles may do there. */
export const MEMBER_ALLOW =
  P.ViewChannel |
  P.SendMessages |
  P.ReadMessageHistory |
  P.AttachFiles |
  P.EmbedLinks |
  P.AddReactions |
  P.UseApplicationCommands |
  P.SendMessagesInThreads;
/**
 * The bot's own overwrite. Only permissions it surely holds server-wide
 * (granting one it lacks is a 403); Manage Channels and pinning come from its
 * server role, which the @everyone deny does not touch.
 */
/**
 * What a team's own students may also do in their text room: pin messages
 * (their plan, a link, a decision). Only when the bot holds Pin Messages
 * server-wide (botHas), since an overwrite may only grant what the bot holds.
 * Never to staff, and never to the Paid role of an Open room.
 */
export const STUDENT_EXTRA_ALLOW = P.PinMessages;
export const BOT_ALLOW = P.ViewChannel | P.SendMessages | P.ReadMessageHistory | P.EmbedLinks | P.AttachFiles;
export const EVERYONE_DENY = P.ViewChannel;
/** What a team's students may do in its voice room. */
export const VOICE_MEMBER_ALLOW = P.ViewChannel | P.Connect | P.Speak | P.UseVAD | P.ReadMessageHistory | P.SendMessages;
/**
 * Host, Helper and Mentor may join every team's voice room, locked or not
 * (Big, 2026-12-06, so a team can call staff in: the panel's Call staff
 * button). Big chose no presence guard: an adult may be in a voice room with
 * a single student. Judges never see team rooms.
 */
export const VOICE_STAFF_ALLOW = VOICE_MEMBER_ALLOW;
export const VOICE_EVERYONE_DENY = P.ViewChannel | P.Connect;
/**
 * Every Paid student sees every team's voice room (Big, 2026-12-06): who is
 * in it, never its chat. A locked room adds the Connect deny, which is also
 * how the bot reads a team's lock back (ChannelInfo.lockedRoles).
 */
export const VOICE_VIEW_ALLOW = P.ViewChannel;
export const VOICE_VIEW_DENY = P.SendMessages;
export const VOICE_LOCK_DENY = P.Connect;
/** The bot in a voice room: Discord wants Connect there to manage the channel. */
export const VOICE_BOT_ALLOW = BOT_ALLOW | P.Connect;
/** Every bit a voice room's overwrites use: the bot must hold them all server-wide. */
export const VOICE_NEEDS = VOICE_MEMBER_ALLOW | VOICE_STAFF_ALLOW | VOICE_EVERYONE_DENY | VOICE_BOT_ALLOW | VOICE_VIEW_DENY | VOICE_LOCK_DENY;
/** BigInt(0), not 0n: the root tsconfig targets ES6, where bigint literals do not compile. */
const NONE = BigInt(0);

export interface PlannedOverwrite {
  id: string;
  type: "role" | "member";
  allow: bigint;
  deny: bigint;
}

/** A refusal that waiting will not fix until staff change something (settings, roles, team size). */
export class ChannelPlanError extends Error {
  constructor(
    public readonly code: "no_host_role" | "no_paid_role" | "too_few_members" | "no_category" | "category_full" | "no_bot_user" | "bad_team",
    /** category_full: the element whose categories are all full, for the staff note. */
    public readonly element?: ElementKey,
  ) {
    super(`channel plan: ${code}`);
    this.name = "ChannelPlanError";
  }
}

/** "fire-07": element and plot. The topic, and the name of a team whose project name slugs to nothing. */
export function teamChannelName(element: ElementKey, slot: number): string {
  if (!isElement(element) || !Number.isInteger(slot) || slot < 1 || slot > 999) throw new ChannelPlanError("bad_team");
  return slotName(element, slot);
}

/**
 * A voice room's Paid overwrite: the Paid role, the staff accounts holding
 * Paid that must stay out (teamRoom.ts), and whether the team locked it.
 * Unlocked (the default, Big 2026-12-06): every Paid student may connect.
 * Locked: they still see it, but only the team (and staff) may connect.
 */
export interface OpenRoom {
  paidRoleId: string;
  guards: StaffGuards;
  locked?: boolean;
}

/** Refuses a Paid role that is unset, @everyone, or a staff role: Open would then let the wrong people in. */
export function openRoomPlan(settings: ElementalSettings, guards: StaffGuards): OpenRoom {
  const paid = roleId(settings, "paid");
  const staff = STAFF_ROLES.map((key) => roleId(settings, key));
  const elements = ELEMENTS.map((key) => roleId(settings, key));
  if (!paid || !isSnowflake(paid) || paid === settings.guildId || staff.includes(paid) || elements.includes(paid)) {
    throw new ChannelPlanError("no_paid_role");
  }
  return { paidRoleId: paid, guards };
}

/** Staff role IDs that may see team channels: Host first, then Helper and Mentor; never Judge. */
export function teamStaffRoleIds(settings: ElementalSettings): string[] {
  const judge = roleId(settings, "judge");
  const host = roleId(settings, "host");
  // A Host role equal to the Judge role would let judges in: refuse rather than guess.
  if (!host || host === judge) throw new ChannelPlanError("no_host_role");
  const ids: string[] = [];
  for (const key of TEAM_CHANNEL_STAFF) {
    const id = roleId(settings, key);
    if (id && id !== judge && !ids.includes(id)) ids.push(id);
  }
  return ids;
}

export interface OverwriteInput {
  guildId: string;
  settings: ElementalSettings;
  memberIds: readonly string[];
  botUserId: string;
  /** Voice room only: the Paid role's view (and, unless locked, Connect); absent or null: hidden from other teams. A text channel never opens. */
  open?: OpenRoom | null;
  /** The team's students may pin (STUDENT_EXTRA_ALLOW); only when the bot holds it. */
  pin?: boolean;
}

/**
 * The full overwrite list for a team channel. Throws ChannelPlanError when it
 * would break the safeguarding rule: no Host role, or no student. One student:
 * that student and the bot, no staff roles (never one student alone with staff).
 */
/** Staff roles and the bot only: a channel left with no student in the server. */
export function lockedOverwrites(input: Omit<OverwriteInput, "memberIds">): PlannedOverwrite[] {
  if (!isSnowflake(input.botUserId)) throw new ChannelPlanError("no_bot_user");
  const staff = teamStaffRoleIds(input.settings);
  return [
    { id: input.guildId, type: "role", allow: NONE, deny: EVERYONE_DENY },
    ...staff.map((id): PlannedOverwrite => ({ id, type: "role", allow: MEMBER_ALLOW, deny: NONE })),
    { id: input.botUserId, type: "member", allow: BOT_ALLOW, deny: NONE },
  ];
}

/** The people a member overwrite may name: real ids, never the bot, a role or @everyone. */
function studentIds(input: Omit<OverwriteInput, "open">): string[] {
  const roleIds = new Set([input.guildId, ...Object.values(input.settings.roles)]);
  return [...new Set(input.memberIds)].filter((id) => isSnowflake(id) && id !== input.botUserId && !roleIds.has(id));
}

/** Guard ids that are real, not a student of this team, not the bot, not a role: each once. */
function guardIds(ids: readonly string[], input: OverwriteInput, students: readonly string[]): string[] {
  const roleIds = new Set([input.guildId, ...Object.values(input.settings.roles)]);
  return [...new Set(ids)].filter((id) => isSnowflake(id) && id !== input.botUserId && !roleIds.has(id) && !students.includes(id));
}

/** A team's text channel: always private to the team and its staff (Big, 2026-12-06); input.open is ignored, only the voice room opens. */
export function teamOverwrites(input: Omit<OverwriteInput, "open">): PlannedOverwrite[] {
  if (!isSnowflake(input.botUserId)) throw new ChannelPlanError("no_bot_user");
  const staff = teamStaffRoleIds(input.settings);
  const members = studentIds(input);
  if (members.length < MIN_CHANNEL_MEMBERS) throw new ChannelPlanError("too_few_members");
  // One student: that student and the bot only; staff come with the second.
  const withStaff = members.length >= STAFF_MIN_STUDENTS;
  return [
    { id: input.guildId, type: "role", allow: NONE, deny: EVERYONE_DENY },
    ...(withStaff ? staff.map((id): PlannedOverwrite => ({ id, type: "role", allow: MEMBER_ALLOW, deny: NONE })) : []),
    ...members.map((id): PlannedOverwrite => ({ id, type: "member", allow: input.pin ? MEMBER_ALLOW | STUDENT_EXTRA_ALLOW : MEMBER_ALLOW, deny: NONE })),
    { id: input.botUserId, type: "member", allow: BOT_ALLOW, deny: NONE },
  ];
}

/**
 * The full overwrite list for a team's voice room: @everyone denied; Host,
 * Helper and Mentor (roles, never Judge) may join and talk; the
 * students, from the first one (none: nobody but the bot can connect);
 * the bot. Throws ChannelPlanError without a Host role.
 */
export function voiceOverwrites(input: OverwriteInput): PlannedOverwrite[] {
  if (!isSnowflake(input.botUserId)) throw new ChannelPlanError("no_bot_user");
  return voicePlan(input, teamStaffRoleIds(input.settings));
}

/**
 * A voice room that must hold no students (an archived team, or one person
 * left): as voiceOverwrites with no members. Without a Host role it is still
 * locked, to everyone but the bot.
 */
export function lockedVoiceOverwrites(guildId: string, settings: ElementalSettings, botUserId: string): PlannedOverwrite[] {
  let staff: string[] = [];
  try {
    staff = teamStaffRoleIds(settings);
  } catch {
    // No Host role configured: lock it for everyone but the bot rather than not at all.
  }
  return voicePlan({ guildId, settings, memberIds: [], botUserId }, staff);
}

function voicePlan(input: OverwriteInput, staff: readonly string[]): PlannedOverwrite[] {
  const members = studentIds(input);
  const enough = members.length >= MIN_CHANNEL_MEMBERS;
  // A room no student is in stays hidden; otherwise every Paid student sees it.
  const open = enough ? input.open ?? null : null;
  // Other teams connect only when unlocked and with at least 2 students in the team.
  const connect = Boolean(open && !open.locked && members.length >= STAFF_MIN_STUDENTS);
  const paid = (o: OpenRoom): PlannedOverwrite =>
    connect
      ? { id: o.paidRoleId, type: "role", allow: VOICE_MEMBER_ALLOW, deny: NONE }
      : { id: o.paidRoleId, type: "role", allow: VOICE_VIEW_ALLOW, deny: VOICE_VIEW_DENY | (o.locked ? VOICE_LOCK_DENY : NONE) };
  return [
    { id: input.guildId, type: "role", allow: NONE, deny: VOICE_EVERYONE_DENY },
    ...staff.map((id): PlannedOverwrite => ({ id, type: "role", allow: VOICE_STAFF_ALLOW, deny: NONE })),
    ...(open ? [paid(open)] : []),
    ...(enough ? members.map((id): PlannedOverwrite => ({ id, type: "member", allow: VOICE_MEMBER_ALLOW, deny: NONE })) : []),
    // Judge-only or Safety-only staff holding Paid never see it.
    ...(open ? guardIds(open.guards.hide, input, members).map((id): PlannedOverwrite => ({ id, type: "member", allow: NONE, deny: VOICE_EVERYONE_DENY })) : []),
    { id: input.botUserId, type: "member", allow: VOICE_BOT_ALLOW, deny: NONE },
  ];
}

export interface ChannelInfo {
  id: string;
  name: string;
  parentId: string | null;
  kind: "category" | "text" | "voice" | "other";
  /** A text channel's topic; undefined when the port does not say. */
  topic?: string | null;
  /** Role ids with an overwrite on it (Open: the Paid role's); undefined when the port does not say. */
  roleOverwrites?: string[];
  /** Role ids whose overwrite allows Connect (voice rooms: staff may join); undefined when the port does not say. */
  connectRoles?: string[];
  /** Role ids whose overwrite denies Connect (voice rooms: the Paid role's when the team locked it); undefined when the port does not say. */
  lockedRoles?: string[];
}

/** The element's categories that exist, in settings order. */
export function elementCategoryIds(settings: ElementalSettings, element: ElementKey): string[] {
  return settings.elementCategories[element] ?? [];
}

/**
 * The element's first category with room for `room` more channels (a new
 * team asks for 2: its text channel and its voice room), else the first with
 * room for one, so a text channel is never refused for want of its voice room.
 */
export function pickCategory(settings: ElementalSettings, element: ElementKey, channels: readonly ChannelInfo[], room = 1): string {
  const categories = elementCategoryIds(settings, element);
  if (categories.length === 0) throw new ChannelPlanError("no_category");
  const counts = new Map<string, number>();
  for (const c of channels) if (c.parentId) counts.set(c.parentId, (counts.get(c.parentId) ?? 0) + 1);
  const free = (n: number) => categories.find((id) => (counts.get(id) ?? 0) + n <= CATEGORY_LIMIT);
  const found = free(Math.max(1, room)) ?? free(1);
  if (!found) throw new ChannelPlanError("category_full", element);
  return found;
}

/**
 * Where a team's voice room belongs: its text channel's category while that
 * has room, else where the room already is (if it is the element's), else
 * the element's first category with room.
 */
export function voiceCategory(
  settings: ElementalSettings,
  element: ElementKey,
  channels: readonly ChannelInfo[],
  textParentId: string | null,
  current?: ChannelInfo,
): string {
  const categories = elementCategoryIds(settings, element);
  if (textParentId && categories.includes(textParentId)) {
    if (current?.parentId === textParentId) return textParentId;
    const used = channels.filter((c) => c.parentId === textParentId && c.id !== current?.id).length;
    if (used < CATEGORY_LIMIT) return textParentId;
  }
  if (current?.parentId && categories.includes(current.parentId)) return current.parentId;
  return pickCategory(settings, element, channels.filter((c) => c.id !== current?.id));
}

// ---------------------------------------------------------------------------
// The Discord side, behind a small port so tests (and E34) can fake it.
// ---------------------------------------------------------------------------

export interface ChannelEdit {
  name?: string;
  /** Text channels only. */
  topic?: string;
  parentId?: string;
  overwrites?: PlannedOverwrite[];
  reason: string;
}

export interface GuildChannelPort {
  /** The bot's own user id (for its overwrite), or null before ready. */
  botUserId(): string | null;
  /** Every channel in the server (not threads). */
  list(): Promise<ChannelInfo[]>;
  createText(input: { name: string; topic?: string; parentId: string; overwrites: PlannedOverwrite[]; reason: string }): Promise<ChannelInfo>;
  createVoice(input: { name: string; parentId: string; overwrites: PlannedOverwrite[]; reason: string }): Promise<ChannelInfo>;
  edit(channelId: string, input: ChannelEdit): Promise<void>;
  /**
   * Whether the bot holds every one of these permissions server-wide.
   * Optional: without it the bot is taken to hold them.
   */
  botHas?(permissions: bigint): Promise<boolean>;
  send(channelId: string, payload: MessageCreateOptions): Promise<{ id: string }>;
  pin(channelId: string, messageId: string): Promise<void>;
  /**
   * The member (person) overwrites on a channel, from the gateway cache, or
   * null when the channel is not there. Optional: without it the audit skips.
   * With `studentExtra`, a text-room student's overwrite (one allowing Attach
   * Files) that lacks those bits is left out, so the audit re-syncs the room.
   */
  memberOverwriteIds?(channelId: string, studentExtra?: bigint): Promise<string[] | null>;
  /** The people (not bots) connected to a voice room now, from the voice-state cache; null when it is not there. */
  voiceMembers?(channelId: string): Promise<string[] | null>;
  /** Disconnects one person, only while they are still in that voice room (Move Members). */
  disconnect?(channelId: string, userId: string, reason: string): Promise<void>;
  /** The bot's own pinned messages in a text channel, with their button custom ids. */
  pinnedByBot?(channelId: string): Promise<{ id: string; content: string; customIds: string[] }[]>;
  editMessage?(channelId: string, messageId: string, payload: { content: string; components: unknown[] }): Promise<void>;
}

const KINDS: Partial<Record<ChannelType, ChannelInfo["kind"]>> = {
  [ChannelType.GuildCategory]: "category",
  [ChannelType.GuildText]: "text",
  [ChannelType.GuildVoice]: "voice",
};

function infoOf(c: GuildBasedChannel): ChannelInfo {
  const info: ChannelInfo = { id: c.id, name: c.name, parentId: c.parentId ?? null, kind: KINDS[c.type] ?? "other" };
  if (c.type === ChannelType.GuildText) info.topic = c.topic ?? null;
  if (!c.isThread() && "permissionOverwrites" in c) {
    const roles = [...c.permissionOverwrites.cache.values()].filter((o) => o.type === OverwriteType.Role);
    info.roleOverwrites = roles.map((o) => o.id);
    info.connectRoles = roles.filter((o) => o.allow.has(P.Connect)).map((o) => o.id);
    info.lockedRoles = roles.filter((o) => o.deny.has(P.Connect)).map((o) => o.id);
  }
  return info;
}

function toDiscord(o: PlannedOverwrite) {
  return { id: o.id, type: o.type === "role" ? OverwriteType.Role : OverwriteType.Member, allow: o.allow, deny: o.deny };
}

/** The real port: discord.js, errors (429s included) thrown as-is for the queue's retry. */
export function discordGuildPort(client: Client, guildId: string): GuildChannelPort {
  let guild: Guild | null = null;
  async function g(): Promise<Guild> {
    guild ??= client.guilds.cache.get(guildId) ?? (await client.guilds.fetch(guildId));
    return guild;
  }
  async function textChannel(channelId: string) {
    const gd = await g();
    const channel = gd.channels.cache.get(channelId) ?? (await gd.channels.fetch(channelId));
    if (!channel || !channel.isTextBased() || channel.isThread()) throw new ChannelPlanError("bad_team");
    return channel;
  }
  return {
    botUserId: () => client.user?.id ?? null,
    async list() {
      const gd = await g();
      const cached = [...gd.channels.cache.values()];
      const all = cached.length > 0 ? cached : [...(await gd.channels.fetch()).values()].filter((c): c is NonNullable<typeof c> => Boolean(c));
      return all.filter((c) => !c.isThread()).map(infoOf);
    },
    async createText(input) {
      const gd = await g();
      const made = await gd.channels.create({
        name: input.name,
        type: ChannelType.GuildText,
        ...(input.topic !== undefined ? { topic: input.topic } : {}),
        parent: input.parentId,
        permissionOverwrites: input.overwrites.map(toDiscord),
        reason: input.reason,
      });
      return infoOf(made);
    },
    async createVoice(input) {
      const gd = await g();
      const made = await gd.channels.create({
        name: input.name,
        type: ChannelType.GuildVoice,
        parent: input.parentId,
        permissionOverwrites: input.overwrites.map(toDiscord),
        reason: input.reason,
      });
      return infoOf(made);
    },
    async botHas(permissions) {
      const gd = await g();
      const me = gd.members.me ?? (await gd.members.fetchMe());
      return me.permissions.has(permissions);
    },
    async edit(channelId, input) {
      const gd = await g();
      await gd.channels.edit(channelId, {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.topic !== undefined ? { topic: input.topic } : {}),
        ...(input.parentId !== undefined ? { parent: input.parentId, lockPermissions: false } : {}),
        ...(input.overwrites ? { permissionOverwrites: input.overwrites.map(toDiscord) } : {}),
        reason: input.reason,
      });
    },
    async send(channelId, payload) {
      const channel = await textChannel(channelId);
      const message = await channel.send(payload);
      return { id: message.id };
    },
    async pin(channelId, messageId) {
      const channel = await textChannel(channelId);
      await channel.messages.pin(messageId);
    },
    async voiceMembers(channelId) {
      const gd = await g();
      const channel = gd.channels.cache.get(channelId) ?? (await gd.channels.fetch(channelId).catch(() => null));
      if (!channel || channel.type !== ChannelType.GuildVoice) return null;
      return [...channel.members.values()].filter((m) => !m.user.bot).map((m) => m.id);
    },
    async disconnect(channelId, userId, reason) {
      const gd = await g();
      const state = gd.voiceStates.cache.get(userId);
      if (state?.channelId !== channelId) return;
      await state.disconnect(reason);
    },
    async pinnedByBot(channelId) {
      const channel = await textChannel(channelId);
      const me = client.user?.id;
      const pins = await channel.messages.fetchPins();
      return pins.items
        .map((p) => p.message)
        .filter((m) => m.author.id === me)
        .map((m) => ({
          id: m.id,
          content: m.content,
          customIds: m.components.flatMap((row) =>
            "components" in row ? row.components.map((c) => ("customId" in c && typeof c.customId === "string" ? c.customId : "")).filter(Boolean) : [],
          ),
        }));
    },
    async editMessage(channelId, messageId, payload) {
      const channel = await textChannel(channelId);
      await channel.messages.edit(messageId, payload as never);
    },
    async memberOverwriteIds(channelId, studentExtra) {
      const gd = await g();
      const channel = gd.channels.cache.get(channelId) ?? (await gd.channels.fetch(channelId).catch(() => null));
      if (!channel || channel.isThread() || !("permissionOverwrites" in channel)) return null;
      return [...channel.permissionOverwrites.cache.values()]
        .filter((o) => o.type === OverwriteType.Member)
        .filter((o) => !studentExtra || !o.allow.has(P.AttachFiles) || o.allow.has(studentExtra))
        .map((o) => o.id);
    },
  };
}

/** Tests (and E34's tests) swap the Discord side for a fake, per runtime. */
const PORTS = new WeakMap<ElementalRuntime, (guildId: string) => GuildChannelPort>();

export function setChannelPortFactory(rt: ElementalRuntime, factory: ((guildId: string) => GuildChannelPort) | null): void {
  if (factory) PORTS.set(rt, factory);
  else PORTS.delete(rt);
}

export function channelPort(rt: ElementalRuntime, guildId: string): GuildChannelPort {
  const factory = PORTS.get(rt);
  return factory ? factory(guildId) : discordGuildPort(rt.client, guildId);
}

// ---------------------------------------------------------------------------
// The team as SQL returns it (elemental__team_json) and the sync itself
// ---------------------------------------------------------------------------

export interface TeamInvite {
  discord_user_id: string;
  state: "pending" | "accepted" | "declined" | "cancelled" | "expired" | string;
  is_creator: boolean;
  expires_at: string;
}

export interface TeamJson {
  team_id: string;
  edition: string;
  status: "pending" | "channel_pending" | "active" | "archived";
  slot: number | null;
  element: ElementKey;
  project_name: string;
  channel_id: string | null;
  lit: boolean;
  /** Empty unless the team is live. */
  member_ids: string[];
  invites: TeamInvite[];
  /** Set when the team's people changed after its channel was made; passed back to clear it. */
  reconcile_at?: string | null;
  /** Bumped on every roster change; passed back so a change during the sync keeps the team flagged. */
  roster_version?: number;
  /** The bot's creation record says it made channel_id for this team. */
  channel_created?: boolean;
  /** The team's voice room, next to channel_id; null until the bot made it. */
  voice_channel_id?: string | null;
  voice_created?: boolean;
}

export function isLive(status: unknown): boolean {
  return status === "channel_pending" || status === "active";
}

export type SyncOutcome = "created" | "linked" | "synced" | "skipped";

function welcomeText(rt: ElementalRuntime, team: TeamJson & { slot: number }): string {
  return COPY.welcome({
    slot: team.slot,
    element: team.element,
    project: team.project_name,
    memberIds: team.member_ids,
    // Team boards off: no board is made or linked for them (teamBoard.ts).
    canvasLink: rt.env?.teamBoards === false,
  });
}

/** Posts and pins the welcome once per team (elemental_posts claim). A failed pin is not a failure. */
async function ensureWelcome(rt: ElementalRuntime, guildId: string, port: GuildChannelPort, team: TeamJson & { slot: number }, channelId: string) {
  const claimed = await rt.api.call<boolean>("elemental_bot_post_claim", guildId, WELCOME_POST_KIND, team.team_id, WELCOME_LEASE_SECONDS);
  if (!claimed) return;
  let messageId: string;
  try {
    const sent = await port.send(channelId, {
      content: welcomeText(rt, team),
      // Pings the team once, in their own channel; nobody else.
      allowedMentions: { parse: [], users: team.member_ids.slice(0, 5) },
    });
    messageId = sent.id;
  } catch (error) {
    await rt.api.call("elemental_bot_post_mark", guildId, WELCOME_POST_KIND, team.team_id, "failed", null).catch(() => undefined);
    throw error;
  }
  await rt.api.call("elemental_bot_post_mark", guildId, WELCOME_POST_KIND, team.team_id, "sent", messageId);
  try {
    await port.pin(channelId, messageId);
  } catch (error) {
    console.warn(`[elemental] team ${team.slot} welcome not pinned: ${(error as { status?: number })?.status ?? (error as Error)?.name ?? "error"}`);
  }
}

/** Posts and pins the team's control panel once per team (elemental_posts claim), as ensureWelcome. */
async function ensurePanel(rt: ElementalRuntime, guildId: string, port: GuildChannelPort, team: TeamJson & { slot: number }, channelId: string, state: PanelState) {
  const claimed = await rt.api.call<boolean>("elemental_bot_post_claim", guildId, PANEL_POST_KIND, team.team_id, WELCOME_LEASE_SECONDS);
  if (!claimed) return;
  let messageId: string;
  try {
    const sent = await port.send(channelId, { ...panelMessage(state), allowedMentions: { parse: [] } });
    messageId = sent.id;
  } catch (error) {
    await rt.api.call("elemental_bot_post_mark", guildId, PANEL_POST_KIND, team.team_id, "failed", null).catch(() => undefined);
    throw error;
  }
  await rt.api.call("elemental_bot_post_mark", guildId, PANEL_POST_KIND, team.team_id, "sent", messageId);
  try {
    await port.pin(channelId, messageId);
  } catch (error) {
    console.warn(`[elemental] team ${team.slot} panel not pinned: ${(error as { status?: number })?.status ?? (error as Error)?.name ?? "error"}`);
  }
}

/** Text channels whose pinned panel this run of the bot has already checked (refreshPanel). */
const PANELS_CHECKED = new WeakMap<ElementalRuntime, Set<string>>();

export function panelChecked(rt: ElementalRuntime, channelId: string): boolean {
  return PANELS_CHECKED.get(rt)?.has(channelId) ?? false;
}

/**
 * Brings an older pinned panel up to date, in place: the bot's own pinned
 * message carrying a panel button (PANEL_MARKS), edited when its buttons
 * differ from PANEL_IDS (the old text toggle, no voice buttons) or it shows
 * another state. The audit calls it once per channel per run of the bot; a
 * channel with no such pin is left alone.
 */
export async function refreshPanel(rt: ElementalRuntime, port: GuildChannelPort, channelId: string, state: PanelState): Promise<void> {
  if (!port.pinnedByBot || !port.editMessage || panelChecked(rt, channelId)) return;
  const panel = (await port.pinnedByBot(channelId)).find((m) => PANEL_MARKS.some((id) => m.customIds.includes(id)));
  const want = panelMessage(state);
  const sameIds = panel && panel.customIds.length === PANEL_IDS.length && PANEL_IDS.every((id) => panel.customIds.includes(id));
  if (panel && (panel.content !== want.content || !sameIds)) {
    await port.editMessage(channelId, panel.id, { content: want.content, components: want.components.map((r) => r.toJSON()) });
  }
  let checked = PANELS_CHECKED.get(rt);
  if (!checked) PANELS_CHECKED.set(rt, (checked = new Set()));
  checked.add(channelId);
}

interface IslandRow {
  team_id: string;
  slot: number | null;
  element: string;
  project_name: string;
  status: string;
}

/** The edition's live teams with a plot, for name clashes; null when SQL cannot say (names then go unsuffixed). */
export async function liveNamedTeams(rt: ElementalRuntime, settings: ElementalSettings): Promise<NamedTeam[] | null> {
  try {
    const rows = await rt.api.rows<IslandRow>("elemental_bot_island_state", settings.edition);
    return rows
      .filter((r) => isLive(r.status) && typeof r.slot === "number" && isElement(r.element) && typeof r.project_name === "string")
      .map((r) => ({ team_id: r.team_id, slot: r.slot as number, element: r.element as ElementKey, project_name: r.project_name }));
  } catch (error) {
    console.warn(`[elemental] team names: island state not read (${logFailure(error)}); names unsuffixed this run`);
    return null;
  }
}

/** Names of server channels that are not team rooms (outside every element category): a team name may not take one. */
export function reservedNames(settings: ElementalSettings, channels: readonly ChannelInfo[]): Set<string> {
  const teamCategories = new Set(Object.values(settings.elementCategories ?? {}).flat());
  return new Set(channels.filter((c) => c.kind !== "category" && !(c.parentId && teamCategories.has(c.parentId))).map((c) => c.name));
}

/** The names this team's rooms should carry now. */
export function roomNamesFor(settings: ElementalSettings, team: NamedTeam, live: readonly NamedTeam[] | null, channels: readonly ChannelInfo[]): RoomNames {
  return teamRoomNames(team, live ?? [], reservedNames(settings, channels));
}

/**
 * What the bot last asked Discord to call a room (and its topic), per channel
 * id. Discord may normalise a name its own way; once asked, the sync and the
 * audit take the room as named, so a name Discord rewrites never loops into a
 * rename every few minutes (name and topic edits share a 2-per-10-minutes
 * limit, and a 429 there would hold the guild's channel queue). In memory:
 * after a restart a room is asked at most once more.
 */
const ASKED = new Map<string, string>();

/** Whether `field` of this room still needs `want` (it differs, and the bot has not asked for it yet). */
export function needs(channel: ChannelInfo, field: "name" | "topic", want: string): boolean {
  const have = field === "name" ? channel.name : channel.topic;
  if (field === "topic" && have === undefined) return false; // the port does not say
  return have !== want && ASKED.get(`${channel.id}:${field}`) !== want;
}

function asked(channelId: string, field: "name" | "topic", value: string): void {
  ASKED.set(`${channelId}:${field}`, value);
}

export interface SyncOptions {
  /** Set by the panel's voice buttons; otherwise the voice room keeps its lock (isVoiceLocked), unlocked by default. The text channel never opens. */
  voiceOpen?: boolean;
}

/**
 * Brings one team's Discord channel in line with SQL. Re-reads the team, so
 * it is safe to repeat:
 * - archived, pending or unknown team: nothing;
 * - live with a channel that exists: name (from the project name), topic,
 *   category and overwrites set again (always private: a Paid overwrite
 *   left from the old text Open is dropped);
 * - live without one (channel_pending, or the channel was deleted): reuse a
 *   channel of the right name in the element's categories (made before a
 *   crash), else create it (private); then _team_set_channel, the pinned
 *   welcome and the pinned panel;
 * - either way, then the voice room next to it (syncVoiceRoom).
 */
export async function syncTeamChannel(
  rt: ElementalRuntime,
  guildId: string,
  teamId: string,
  port: GuildChannelPort = channelPort(rt, guildId),
  options: SyncOptions = {},
): Promise<SyncOutcome> {
  const settings = await rt.settings.get(guildId);
  if (!settings) return "skipped";
  const team = await rt.api.call<TeamJson | null>("elemental_bot_team_get", guildId, teamId);
  if (!team || !isLive(team.status) || typeof team.slot !== "number") return "skipped";
  const live = team as TeamJson & { slot: number };

  const botUserId = port.botUserId();
  if (!botUserId) throw new ChannelPlanError("no_bot_user");
  teamChannelName(live.element, live.slot); // throws bad_team on a bad element or plot
  // A staff role holder is staff, never a student, with or without is_staff;
  // only students in the server with Paid count (throws when roles cannot be read: the sweep retries).
  const people = await classifyMembers(rt, guildId, settings, live.member_ids);
  if (people.staff.length) console.error(`[elemental] team channel: ${people.staff.length} member(s) hold a staff role and get no member overwrite`);
  if (people.absent.length || people.unpaid.length) {
    console.warn(`[elemental] team channel: ${people.absent.length} member(s) not in the server, ${people.unpaid.length} without Paid; not counted`);
  }
  const students = people.students;
  const seen = live.reconcile_at ?? null;
  // The roster this sync applies; SQL keeps the team flagged if it moved meanwhile.
  const version = typeof live.roster_version === "number" ? live.roster_version : null;
  const channels = await port.list();
  const names = roomNamesFor(settings, live, await liveNamedTeams(rt, settings), channels);
  const name = names.text;
  const categories = elementCategoryIds(settings, live.element);
  const reason = COPY.auditReason(live.slot);

  const pin = port.botHas ? await port.botHas(STUDENT_EXTRA_ALLOW) : false;
  const current = live.channel_id ? channels.find((c) => c.id === live.channel_id) : undefined;
  if (current) {
    const voiceRoom = live.voice_channel_id ? channels.find((c) => c.id === live.voice_channel_id) : undefined;
    const wantVoiceOpen = options.voiceOpen ?? !isVoiceLocked(settings, voiceRoom);
    let overwrites: PlannedOverwrite[];
    try {
      overwrites = teamOverwrites({ guildId, settings, memberIds: students, botUserId, pin });
    } catch (error) {
      if (!(error instanceof ChannelPlanError && error.code === "too_few_members")) throw error;
      // No student left in the server: the channel keeps staff and the bot only until someone comes back or staff archive the team.
      console.error("[elemental] team channel locked: no students left (staff: /el team-move-member or /el team-archive)");
      overwrites = lockedOverwrites({ guildId, settings, botUserId });
    }
    const parentOk = current.parentId !== null && categories.includes(current.parentId);
    const parentId = parentOk ? current.parentId! : pickCategory(settings, live.element, channels, 2);
    const rename = needs(current, "name", name);
    const retopic = needs(current, "topic", names.topic);
    await port.edit(current.id, {
      // Name and topic edits share Discord's 2-per-10-minutes limit: only when they differ.
      ...(rename ? { name } : {}),
      ...(retopic ? { topic: names.topic } : {}),
      ...(parentOk ? {} : { parentId }),
      overwrites,
      reason,
    });
    if (rename) asked(current.id, "name", name);
    if (retopic) asked(current.id, "topic", names.topic);
    // Always: it records the roster version applied, and clears the flag only if nothing moved.
    await rt.api.call("elemental_bot_team_set_channel", guildId, live.team_id, current.id, seen, version, false);
    await ensureWelcome(rt, guildId, port, live, current.id);
    // The voice room's lock (teamRoom.ts PanelState): kept as it was, or set by the voice buttons.
    const voiceOpen = await voiceAccess(rt, guildId, settings, wantVoiceOpen, options.voiceOpen === true);
    await ensurePanel(rt, guildId, port, live, current.id, { voiceOpen: voiceConnects(voiceOpen, students) });
    await syncVoiceRoom(rt, guildId, port, settings, live, students, botUserId, channels, { ...current, ...(rename ? { name } : {}), parentId }, names.voice, voiceOpen);
    // The team's private board lets in the same people as the channel (never throws).
    await syncTeamBoard(rt, guildId, settings, { team_id: live.team_id, slot: live.slot, channel_id: current.id }, students);
    return "synced";
  }
  const overwrites = teamOverwrites({ guildId, settings, memberIds: students, botUserId, pin });

  let outcome: SyncOutcome = "linked";
  let channel = await unownedNamed(rt, guildId, live, channels, "text", name, categories);
  if (channel) {
    await port.edit(channel.id, { overwrites, ...(channel.topic !== names.topic ? { topic: names.topic } : {}), reason });
  } else {
    channel = await port.createText({ name, topic: names.topic, parentId: pickCategory(settings, live.element, channels, 2), overwrites, reason });
    outcome = "created";
  }
  // created: the creation record /el dryrun-cleanup needs before it deletes anything.
  await rt.api.call("elemental_bot_team_set_channel", guildId, live.team_id, channel.id, seen, version, outcome === "created");
  await ensureWelcome(rt, guildId, port, live, channel.id);
  // A new team's voice room starts unlocked (Big, 2026-12-06).
  const voiceOpen = await voiceAccess(rt, guildId, settings, true, false);
  await ensurePanel(rt, guildId, port, live, channel.id, { voiceOpen: voiceConnects(voiceOpen, students) });
  await syncVoiceRoom(rt, guildId, port, settings, live, students, botUserId, channels, channel, names.voice, voiceOpen);
  await syncTeamBoard(rt, guildId, settings, { team_id: live.team_id, slot: live.slot, channel_id: channel.id }, students);
  return outcome;
}

/**
 * The Paid overwrite for a team's voice room, unlocked or locked. Without the
 * Paid role or the staff guards it cannot be planned: asked by a button, that
 * throws (the person is told); otherwise the room is left hidden from other
 * teams rather than shown without guards, and the audit tries again.
 */
async function voiceAccess(rt: ElementalRuntime, guildId: string, settings: ElementalSettings, open: boolean, asked: boolean): Promise<OpenRoom | null> {
  try {
    return { ...openRoomPlan(settings, await guildStaffGuards(rt, guildId, settings)), locked: !open };
  } catch (error) {
    if (asked) throw error;
    console.error(`[elemental] team voice room hidden from other teams: Paid view not possible (${logFailure(error)})`);
    return null;
  }
}

/** What the panel shows: other teams may connect (unlocked, Paid plan made, at least 2 students). */
function voiceConnects(open: OpenRoom | null, students: readonly string[]): boolean {
  return Boolean(open && !open.locked && students.length >= STAFF_MIN_STUDENTS);
}

/**
 * The voice buttons: lock or unlock the team's voice room, on the guild's
 * channel queue (never interleaved with another sync of the guild). Rejects
 * on failure, so the person is told; the audit catches up anything partial.
 */
export function setTeamVoiceOpen(rt: ElementalRuntime, guildId: string, teamId: string, voiceOpen: boolean, port?: GuildChannelPort): Promise<SyncOutcome> {
  return rt.queues.channels.run(guildId, () => syncTeamChannel(rt, guildId, teamId, port ?? channelPort(rt, guildId), { voiceOpen }));
}

/**
 * A channel of this kind and name in the element's categories that no other
 * team owns (one made before a crash). A same-named channel can still belong
 * to another team, e.g. one re-slotted whose rename has not run yet: taking
 * it over would replace that team's overwrites and show its history to this team.
 */
async function unownedNamed(
  rt: ElementalRuntime,
  guildId: string,
  team: TeamJson,
  channels: readonly ChannelInfo[],
  kind: "text" | "voice",
  name: string,
  categories: readonly string[],
): Promise<ChannelInfo | undefined> {
  const found = channels.find((c) => c.kind === kind && c.name === name && c.parentId !== null && categories.includes(c.parentId));
  if (!found) return undefined;
  const owner = await rt.api.call<TeamJson | null>("elemental_bot_team_get", guildId, null, null, found.id);
  return owner && owner.team_id !== team.team_id ? undefined : found;
}

/**
 * The team's voice room, after its text channel (as it is now: category):
 * rename (to the project name as typed), move and set its overwrites (Open
 * when its own lock says so), or reuse a same-named room no team owns, or
 * create it; then elemental_bot_team_set_voice. With no students it is
 * kept, locked to the bot (staff View only).
 * A plan error (a full category, no Host role) is logged and left to the
 * audit; Discord errors are thrown, so the queue retries a 429 or 5xx.
 */
async function syncVoiceRoom(
  rt: ElementalRuntime,
  guildId: string,
  port: GuildChannelPort,
  settings: ElementalSettings,
  live: TeamJson & { slot: number },
  students: readonly string[],
  botUserId: string,
  before: readonly ChannelInfo[],
  text: ChannelInfo,
  name: string,
  open: OpenRoom | null,
): Promise<void> {
  if (port.botHas && !(await port.botHas(VOICE_NEEDS))) {
    console.error("[elemental] team voice rooms skipped: the bot lacks Connect, Speak or Use Voice Activity (runbook D)");
    return;
  }
  const channels = [...before.filter((c) => c.id !== text.id), text];
  const reason = COPY.auditReason(live.slot);
  try {
    const overwrites = voiceOverwrites({ guildId, settings, memberIds: students, botUserId, open });
    const current = live.voice_channel_id ? channels.find((c) => c.id === live.voice_channel_id) : undefined;
    if (current) {
      const parentId = voiceCategory(settings, live.element, channels, text.parentId, current);
      const rename = needs(current, "name", name);
      await port.edit(current.id, {
        ...(rename ? { name } : {}),
        ...(current.parentId !== parentId ? { parentId } : {}),
        overwrites,
        reason,
      });
      if (rename) asked(current.id, "name", name);
      return;
    }
    const categories = elementCategoryIds(settings, live.element);
    const found = await unownedNamed(rt, guildId, live, channels, "voice", name, categories);
    let room: ChannelInfo;
    if (found) {
      const parentId = voiceCategory(settings, live.element, channels, text.parentId, found);
      await port.edit(found.id, { ...(found.parentId !== parentId ? { parentId } : {}), overwrites, reason });
      room = found;
    } else {
      room = await port.createVoice({ name, parentId: voiceCategory(settings, live.element, channels, text.parentId), overwrites, reason });
    }
    // created: the creation record /el dryrun-cleanup needs before it deletes the room.
    await rt.api.call("elemental_bot_team_set_voice", guildId, live.team_id, room.id, !found);
  } catch (error) {
    if (!(error instanceof ChannelPlanError)) throw error;
    console.error(`[elemental] team voice room not made (${error.code}); the audit tries again`);
  }
}

/** Waiting (not yet started) syncs per runtime, so a burst of joins makes one run, not five. */
const WAITING = new WeakMap<ElementalRuntime, Map<string, Promise<SyncOutcome | "failed">>>();

function logFailure(error: unknown): string {
  if (error instanceof ChannelPlanError || error instanceof ElementalError) return error.code;
  const e = error as { status?: number; name?: string } | null;
  return e?.status ? `http ${e.status}` : e?.name ?? "error";
}

/**
 * Queues syncTeamChannel on the guild's channel queue (429s wait their
 * retry_after, 5xx back off). Never rejects: a failure is logged by code and
 * the team stays channel_pending for the next sweep.
 */
export function enqueueTeamChannel(rt: ElementalRuntime, guildId: string, teamId: string, port?: GuildChannelPort): Promise<SyncOutcome | "failed"> {
  let waiting = WAITING.get(rt);
  if (!waiting) WAITING.set(rt, (waiting = new Map()));
  const key = `${guildId}:${teamId}`;
  const queued = waiting.get(key);
  if (queued) return queued;
  const map = waiting;
  const run = rt.queues.channels
    .run(guildId, () => {
      map.delete(key);
      return syncTeamChannel(rt, guildId, teamId, port ?? channelPort(rt, guildId));
    })
    .catch((error: unknown): "failed" => {
      map.delete(key);
      console.error(`[elemental] team channel failed (${logFailure(error)}); the sweep tries again`);
      if (error instanceof ChannelPlanError && error.code === "category_full" && error.element) void noteCategoryFull(rt, guildId, error.element);
      return "failed";
    });
  map.set(key, run);
  return run;
}

/** Elements whose full-category note this process already sent, per runtime ("guild:element"). */
const CATEGORY_FULL_NOTED = new WeakMap<ElementalRuntime, Set<string>>();

/**
 * One staff note (mirror channel, else #reports, pinging Host) the first time
 * an element's categories are all full, so staff add a category instead of
 * the team waiting unseen (2026-12-05: a water team waited about 2 hours
 * while the sweep logged category_full every 3 minutes). Once per element per
 * process; a failed send is logged and tried again on the next failure.
 */
export async function noteCategoryFull(rt: ElementalRuntime, guildId: string, element: ElementKey): Promise<boolean> {
  let noted = CATEGORY_FULL_NOTED.get(rt);
  if (!noted) CATEGORY_FULL_NOTED.set(rt, (noted = new Set()));
  const key = `${guildId}:${element}`;
  if (noted.has(key)) return false;
  noted.add(key);
  try {
    const settings = await rt.settings.get(guildId);
    const channelId = settings ? (settings.channels.mirror ?? settings.channels.reports ?? null) : null;
    if (!settings || !channelId) throw new ElementalError("no_staff_channel");
    const host = roleId(settings, "host");
    const content = `${host ? `<@&${host}> ` : ""}${COPY.categoryFull(element)}`;
    await rt.client.rest.post(Routes.channelMessages(channelId), {
      body: { content, allowed_mentions: { parse: [], roles: host ? [host] : [] } },
    });
    return true;
  } catch (error) {
    noted.delete(key);
    console.error(`[elemental] category-full note not sent (${logFailure(error)})`);
    return false;
  }
}

/** A team just went live (accept or staff create): queue its channel and tell listeners. */
export function onTeamLive(rt: ElementalRuntime, guildId: string, edition: string, team: TeamJson): Promise<SyncOutcome | "failed"> {
  if (typeof team.slot === "number" && isElement(team.element)) {
    void rt.events.emit("team.activated", { guildId, edition, teamId: team.team_id, slot: team.slot, element: team.element });
  }
  return enqueueTeamChannel(rt, guildId, team.team_id);
}

interface PendingRow {
  team_id: string;
  slot: number;
  element: string;
}

/**
 * Re-queues every channel_pending team, and every active team SQL flagged
 * for a reconcile (reconcile_at), of every guild (start, then every few minutes).
 */
export async function sweepPendingTeams(rt: ElementalRuntime, port?: (guildId: string) => GuildChannelPort): Promise<number> {
  let queued = 0;
  for (const guildId of rt.env.guildIds) {
    let rows: PendingRow[];
    try {
      rows = await rt.api.rows<PendingRow>("elemental_bot_teams_channel_pending", guildId);
    } catch (error) {
      if (!(error instanceof ElementalError && error.code === "unknown_guild")) {
        console.error(`[elemental] pending team sweep failed (${logFailure(error)})`);
      }
      continue;
    }
    for (const row of rows) {
      void enqueueTeamChannel(rt, guildId, row.team_id, port?.(guildId));
      queued += 1;
    }
  }
  return queued;
}

interface ChannelTeamRow {
  team_id: string;
  channel_id: string;
  /** NULL until the bot made the team's voice room. */
  voice_channel_id: string | null;
  member_ids: string[];
}

/** The member overwrites a sync would set now: the students, or none when there are none (locked); plus an Open room's staff guards. */
export function expectedMemberIds(students: readonly string[], botUserId: string, guards: readonly string[] = []): Set<string> {
  const ids = students.filter((id) => id !== botUserId);
  if (ids.length < MIN_CHANNEL_MEMBERS) return new Set();
  return new Set([...ids, ...guards.filter((id) => id !== botUserId)]);
}

function sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((x) => b.has(x));
}

/**
 * The bot gets no member events (no privileged intent), so it cannot hear a
 * staff role change or someone leaving the server. Every AUDIT_INTERVAL_MS
 * this reads the roles of each active team's members (one GET each, as every
 * sync does) and compares the students it would let in with the member
 * overwrites on the channel and on its voice room (an Open room also holds
 * its staff guards). A team that differs (someone left, gained or lost a
 * staff role or Paid, or came back), whose rooms do not carry the names its
 * project name gives (a rename, a clash that appeared or went away, or a
 * room from before named rooms), or has no voice room yet (a team from
 * before voice rooms, or one whose room was deleted), gets the same
 * reconcile flag SQL sets on a roster change
 * (elemental_bot_team_flag_reconcile), and its sync is queued. A team whose
 * roles cannot be read is skipped until next time. While the bot lacks the
 * voice permissions, voice rooms are left out of the check.
 * Returns how many teams it flagged.
 */
export async function auditTeamChannels(rt: ElementalRuntime, port?: (guildId: string) => GuildChannelPort): Promise<number> {
  let flagged = 0;
  for (const guildId of rt.env.guildIds) {
    const settings = await rt.settings.get(guildId).catch(() => null);
    if (!settings) continue;
    const guild = port?.(guildId) ?? channelPort(rt, guildId);
    const botUserId = guild.botUserId();
    if (!guild.memberOverwriteIds || !botUserId) continue;
    let rows: ChannelTeamRow[];
    let voice: boolean;
    let pin: boolean;
    let channels: ChannelInfo[];
    try {
      rows = await rt.api.rows<ChannelTeamRow>("elemental_bot_teams_with_rooms", guildId);
      voice = guild.botHas ? await guild.botHas(VOICE_NEEDS) : true;
      pin = guild.botHas ? await guild.botHas(STUDENT_EXTRA_ALLOW) : false;
      channels = await guild.list();
    } catch (error) {
      if (!(error instanceof ElementalError && error.code === "unknown_guild")) {
        console.error(`[elemental] channel audit failed (${logFailure(error)})`);
      }
      continue;
    }
    const live = await liveNamedTeams(rt, settings);
    const byId = new Map(channels.map((c) => [c.id, c]));
    let staffRoles: string[] = [];
    try {
      staffRoles = teamStaffRoleIds(settings);
    } catch {
      // No Host role: the sync refuses too, nothing to compare.
    }
    const inStep = async (channelId: string | null, expected: ReadonlySet<string>) => {
      // Rooms from before student pinning come back short a student, so they re-sync once.
      const actual = channelId ? await guild.memberOverwriteIds!(channelId, pin ? STUDENT_EXTRA_ALLOW : undefined) : null;
      return actual !== null && sameSet(expected, new Set(actual.filter((id) => id !== botUserId)));
    };
    // Archived teams' boards lose everyone (never throws).
    await closeDeadBoards(rt, guildId);
    for (const row of rows) {
      try {
        const people = await classifyMembers(rt, guildId, settings, row.member_ids ?? []);
        // Boards also pick up people who signed in with Discord since the last run (never throws).
        // audit: skipped while the board is known and its editors/viewers have not changed.
        await syncTeamBoard(rt, guildId, settings, { team_id: row.team_id, channel_id: row.channel_id }, people.students, { audit: true });
        const text = byId.get(row.channel_id);
        const room = row.voice_channel_id ? byId.get(row.voice_channel_id) : undefined;
        // Only the voice room opens. A text channel still holding the Paid overwrite (the old text Open) is out of step: the sync drops it.
        const textOpen = hasPaidOverwrite(settings, text);
        const voiceOpen = isOpenRoom(settings, room);
        // Every voice room with a student carries the Paid overwrite (seen by all, locked or not); rooms from before 2026-12-06 re-sync once and open.
        const paidSeen = hasPaidOverwrite(settings, room);
        const paidOk = !room || people.students.length < MIN_CHANNEL_MEMBERS || paidSeen;
        const guards = paidSeen ? await guildStaffGuards(rt, guildId, settings) : null;
        const textExpected = expectedMemberIds(people.students, botUserId, []);
        const voiceExpected = expectedMemberIds(people.students, botUserId, guards ? guards.hide : []);
        // Voice rooms from before staff could join (2026-12-06) lack Connect on a staff role: re-sync once.
        const staffJoin = !room?.connectRoles || staffRoles.every((id) => room.connectRoles!.includes(id));
        // Older pinned panels (the text toggle, no voice buttons) are redrawn, once per channel per run of the bot (never throws).
        if (text && !panelChecked(rt, row.channel_id)) {
          void rt.queues.channels
            .run(guildId, () => refreshPanel(rt, guild, row.channel_id, { voiceOpen }))
            .catch((error: unknown) => console.warn(`[elemental] team panel not refreshed (${logFailure(error)})`));
        }
        const named = live?.find((t) => t.team_id === row.team_id);
        const names = named ? roomNamesFor(settings, named, live, channels) : null;
        const namesOk =
          !names || !text || (!needs(text, "name", names.text) && !needs(text, "topic", names.topic) && (!voice || !room || !needs(room, "name", names.voice)));
        if (namesOk && !textOpen && (!voice || (staffJoin && paidOk)) && (await inStep(row.channel_id, textExpected)) && (!voice || (await inStep(row.voice_channel_id, voiceExpected)))) continue;
        if (await rt.api.call<boolean>("elemental_bot_team_flag_reconcile", guildId, row.team_id)) {
          flagged += 1;
          void enqueueTeamChannel(rt, guildId, row.team_id, port?.(guildId));
        }
      } catch (error) {
        console.error(`[elemental] channel audit: team skipped (${logFailure(error)})`);
      }
    }
  }
  if (flagged) console.warn(`[elemental] channel audit: ${flagged} team channel(s) out of step with the server; re-syncing`);
  return flagged;
}
