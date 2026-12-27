import {
  ApplicationCommandOptionType,
  ButtonStyle,
  ChannelType,
  ComponentType,
  OverwriteType,
  PermissionFlagsBits,
  type ChatInputCommandInteraction,
  type Guild,
  type GuildBasedChannel,
  type MessageCreateOptions,
} from "discord.js";

import { atBangkok, bangkokDay, isBangkokDay } from "../../../../lib/elemental/core/index";
import type { ChannelInfo, PlannedOverwrite } from "../channels";
import { notify, say, type ComponentOrModal, type ElCtx, type ElementalFeature, type ElementalRuntime, type ElementalSettings } from "../context";
import { JUDGE } from "../copy/judgeRooms";
import { cid, isSnowflake } from "../ids";
import { holds, isStaff } from "../roles";

/**
 * Judge rooms for the qualifying pitch (Angpao, 2026-12-07; per-team queue 2026-12-08).
 *
 * - /el judge-rooms schedule:<csv> (Host): one line per team, "room,time,
 *   channel_id,name" (channel_id: the team's own text channel; MISSING when
 *   the team has none). Builds the "Judging" category and one locked judge
 *   voice room per room in the file, and posts a panel in each judge room's
 *   chat: the room's list of teams and four buttons, Start, Next, List and
 *   Select. Safe to run again: who has already pitched is kept (matched by
 *   team channel), and the old panel is replaced.
 * - Each team gets its own waiting room ("⏳ 1-03 Apollo"), opened by the
 *   clock 5 minutes before its time, never by the judge, so a late room never
 *   delays a team's room. Only that team (and Judge, Host, Staff) may see and
 *   join it; a team with no channel gets one any Paid student may join. When
 *   it opens, the team is tagged once in its own chat.
 * - Start / Next (Judge, Host or Staff, in the judge room's chat): disconnect
 *   everyone in the judge room who holds no staff role, then move everyone in
 *   the next team's waiting room in. The team's waiting room closes 5 minutes
 *   after that call; until then, anyone of the team who joins it late is
 *   moved in too. A team that was in the room for under 2 minutes when Next
 *   was pressed counts as not pitched and goes back in the queue.
 * - Select: the judge picks a team; Next calls it. Its waiting room opens
 *   again (the team is tagged), so a team cut off by a mistaken Next can come
 *   back.
 * - List: the queue, with how many people are in each open waiting room.
 *
 * State lives in Discord, not the database: the newest panel in a judge
 * room's chat holds the list, who pitched and when, and who is next, so a bot
 * restart picks up where it was. Counts only in replies and logs, never a
 * student's name.
 */

const P = PermissionFlagsBits;
/** BigInt(0), not 0n: the root tsconfig targets ES6. */
const NONE = BigInt(0);

export const MAX_ROOMS = 10;
export const OPEN_BEFORE_MS = 5 * 60_000;
export const CLOSE_AFTER_MS = 5 * 60_000;
/** A team in the room for less than this when Next is pressed didn't pitch: it goes back in the queue. */
export const SHORT_CALL_MS = 2 * 60_000;
export const PRESS_COOLDOWN_MS = 10_000;
export const TICK_MS = 10_000;
const MAX_SCHEDULE_BYTES = 100_000;
const NAME_MAX = 40;
const SUB = "judge-rooms";
const OPT_SCHEDULE = "schedule";
export const MISSING = "MISSING";

export const ACTIONS = { start: "jqstart", next: "jqnext", list: "jqlist", pick: "jqpick", select: "jqsel", old: "jnext" } as const;

/** Judges, Host and Staff in judge and waiting rooms: join, talk, share a screen, use the chat. */
export const JUDGE_STAFF_ALLOW = P.ViewChannel | P.Connect | P.Speak | P.UseVAD | P.Stream | P.SendMessages | P.ReadMessageHistory | P.EmbedLinks;
/** Paid students in a judge room: see it and who is in it; once moved in, talk and share a screen. */
export const JUDGE_PAID_ALLOW = P.ViewChannel | P.Speak | P.UseVAD | P.Stream;
/** ...but never join on their own, and never read or write the judges' chat. */
export const JUDGE_PAID_DENY = P.Connect | P.SendMessages | P.ReadMessageHistory | P.AddReactions;
/** A team in its waiting room: join and talk; its chat stays closed, as in team voice rooms. */
export const WAITING_TEAM_ALLOW = P.ViewChannel | P.Connect | P.Speak | P.UseVAD | P.Stream;
export const WAITING_TEAM_DENY = P.SendMessages;
export const EVERYONE_DENY = P.ViewChannel | P.Connect;
/** The bot: Connect to manage a voice room, Move Members to call teams in. */
export const BOT_ALLOW = P.ViewChannel | P.Connect | P.SendMessages | P.ReadMessageHistory | P.EmbedLinks | P.MoveMembers;
/** Every permission the overwrites above grant: the bot must hold each one server-wide to grant it. */
export const BOT_NEEDS = JUDGE_STAFF_ALLOW | JUDGE_PAID_ALLOW | WAITING_TEAM_ALLOW | BOT_ALLOW | P.ManageChannels;

// ---------------------------------------------------------------------------
// The plan: one judge room's list of teams
// ---------------------------------------------------------------------------

export type SlotStatus = "pending" | "in" | "done";

export interface Slot {
  /** 1-based place on the room's list. */
  k: number;
  /** "19:05", Bangkok. */
  time: string;
  /** The team's own text channel, or null when the team has none. */
  teamChannelId: string | null;
  name: string;
  status: SlotStatus;
  /** When the team was last called in (ms), for status in or done. */
  calledAt: number | null;
}

export interface RoomPlan {
  n: number;
  /** The Bangkok day the times are on, "2026-12-08". */
  day: string;
  slots: Slot[];
  /** k of the team Next calls, or null when none is left. */
  upNext: number | null;
}

export interface ScheduleRow {
  line: number;
  room: number;
  time: string;
  teamChannelId: string | null;
  name: string;
}

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function cleanName(raw: string): string {
  const name = raw
    .replace(/[`\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return [...name].slice(0, NAME_MAX).join("").trim();
}

/** Parses "room,time,channel_id,name" lines; a header line and blank lines are skipped. The name may hold commas. */
export function parseSchedule(text: string): { rows: ScheduleRow[]; errors: string[] } {
  const rows: ScheduleRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  text
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .forEach((raw, index) => {
      const line = index + 1;
      const text = raw.trim();
      if (!text || /^room\s*,/i.test(text)) return;
      const parts = text.split(",");
      if (parts.length < 4) {
        errors.push(`Line ${line}: expected room,time,channel_id,name`);
        return;
      }
      const [roomRaw, timeRaw, channelRaw] = parts.map((p) => p.trim());
      const name = cleanName(parts.slice(3).join(","));
      const room = Number(roomRaw.replace(/^room\s*/i, ""));
      const time = timeRaw.padStart(5, "0");
      const channel = channelRaw.replace(/^<#(\d+)>$/, "$1");
      if (!Number.isInteger(room) || room < 1 || room > MAX_ROOMS) errors.push(`Line ${line}: room must be 1 to ${MAX_ROOMS}`);
      else if (!TIME_RE.test(time)) errors.push(`Line ${line}: time must be HH:MM`);
      else if (channel.toUpperCase() !== MISSING && !isSnowflake(channel)) errors.push(`Line ${line}: channel_id must be a Discord channel id or ${MISSING}`);
      else if (!name) errors.push(`Line ${line}: the team name is empty`);
      else {
        const teamChannelId = channel.toUpperCase() === MISSING ? null : channel;
        if (teamChannelId && seen.has(teamChannelId)) {
          errors.push(`Line ${line}: this team channel is already on an earlier line`);
          return;
        }
        if (teamChannelId) seen.add(teamChannelId);
        rows.push({ line, room, time, teamChannelId, name });
      }
    });
  if (rows.length === 0 && errors.length === 0) errors.push("The file has no team lines.");
  return { rows, errors };
}

/** k of the first pending team after k, else the first pending team at all, else null. */
export function nextPendingAfter(plan: RoomPlan, k: number): number | null {
  const pending = plan.slots.filter((s) => s.status === "pending");
  return (pending.find((s) => s.k > k) ?? pending[0])?.k ?? null;
}

/**
 * One plan per room in the file, in file order. A team (by channel) already on
 * the same room's previous plan keeps its status and call time.
 */
export function buildPlans(rows: readonly ScheduleRow[], day: string, previous: ReadonlyMap<number, RoomPlan> = new Map()): Map<number, RoomPlan> {
  const plans = new Map<number, RoomPlan>();
  for (const row of rows) {
    let plan = plans.get(row.room);
    if (!plan) plans.set(row.room, (plan = { n: row.room, day, slots: [], upNext: null }));
    const before = row.teamChannelId ? previous.get(row.room)?.slots.find((s) => s.teamChannelId === row.teamChannelId) : undefined;
    plan.slots.push({
      k: plan.slots.length + 1,
      time: row.time,
      teamChannelId: row.teamChannelId,
      name: row.name,
      status: before?.status ?? "pending",
      calledAt: before?.calledAt ?? null,
    });
  }
  for (const plan of plans.values()) {
    const current = plan.slots.find((s) => s.status === "in");
    plan.upNext = nextPendingAfter(plan, current?.k ?? 0);
  }
  return plans;
}

/**
 * When a called team's waiting room closes: 5 minutes after the call, or 5
 * minutes after the team's own time when the judge called it early (in a gap
 * or a break), so a team that comes on time still finds its room.
 */
export function closesAt(plan: RoomPlan, slot: Slot): number {
  const calledAt = slot.calledAt ?? 0;
  const opens = opensAt(plan, slot);
  const ownTime = opens > 0 ? opens + OPEN_BEFORE_MS : 0;
  return Math.max(calledAt, ownTime) + CLOSE_AFTER_MS;
}

/** When a team's waiting room opens: 5 minutes before its time on the plan's day. */
export function opensAt(plan: RoomPlan, slot: Slot): number {
  if (!isBangkokDay(plan.day as never)) return 0;
  return atBangkok(plan.day as never, slot.time as never).getTime() - OPEN_BEFORE_MS;
}

const MARK: Record<SlotStatus, string> = { pending: "▫️", in: "▶️", done: "✅" };
const UP_NEXT = " ⏭️";
const pad = (k: number) => String(k).padStart(2, "0");

export function slotLine(slot: Slot, upNext: boolean): string {
  const team = slot.teamChannelId ? `<#${slot.teamChannelId}>` : "—";
  const called = slot.calledAt !== null && slot.status !== "pending" ? ` · <t:${Math.floor(slot.calledAt / 1000)}:t>` : "";
  return `${MARK[slot.status]} \`${pad(slot.k)}\` ${slot.time} ${team} ${slot.name}${called}${upNext ? UP_NEXT : ""}`;
}

const LINE_RE = /^(▫️|▶️|✅) `(\d{2})` (\d{2}:\d{2}) (?:<#(\d{15,21})>|—) (.*?)(?: · <t:(\d+):t>)?( ⏭️)?$/u;
const TITLE_RE = /ห้องกรรมการ (\d+) · (\d{4}-\d{2}-\d{2})/u;

/** Reads a plan back from a panel's embed. Null when it is not one. */
export function parsePanel(title: string | null | undefined, description: string | null | undefined): RoomPlan | null {
  const head = TITLE_RE.exec(title ?? "");
  if (!head || !description) return null;
  const plan: RoomPlan = { n: Number(head[1]), day: head[2], slots: [], upNext: null };
  for (const raw of description.split("\n")) {
    const m = LINE_RE.exec(raw.trim());
    if (!m) continue;
    const status = (Object.keys(MARK) as SlotStatus[]).find((s) => MARK[s] === m[1]) ?? "pending";
    const slot: Slot = { k: Number(m[2]), time: m[3], teamChannelId: m[4] ?? null, name: m[5], status, calledAt: m[6] ? Number(m[6]) * 1000 : null };
    plan.slots.push(slot);
    if (m[7]) plan.upNext = slot.k;
  }
  return plan.slots.length > 0 ? plan : null;
}

function buttonRow(n: number) {
  const b = (action: string, label: string, emoji: string, style: ButtonStyle) => ({ type: ComponentType.Button as const, custom_id: cid(action, n), label, emoji: { name: emoji }, style });
  return {
    type: ComponentType.ActionRow as const,
    components: [
      b(ACTIONS.start, JUDGE.startButton, "▶️", ButtonStyle.Success),
      b(ACTIONS.next, JUDGE.nextButton, "⏭️", ButtonStyle.Primary),
      b(ACTIONS.list, JUDGE.listButton, "📋", ButtonStyle.Secondary),
      b(ACTIONS.pick, JUDGE.selectButton, "🔁", ButtonStyle.Secondary),
    ],
  };
}

export function panelPayload(plan: RoomPlan, note?: string): MessageCreateOptions {
  return {
    content: [note, JUDGE.panelHelp].filter(Boolean).join("\n"),
    embeds: [{ title: JUDGE.panelTitle(plan.n, plan.day), description: plan.slots.map((s) => slotLine(s, s.k === plan.upNext)).join("\n") }],
    components: [buttonRow(plan.n)],
    allowedMentions: { parse: [] },
  };
}

// ---------------------------------------------------------------------------
// The Discord side, behind a port so tests can fake it
// ---------------------------------------------------------------------------

export interface PanelMessage {
  id: string;
  title: string | null;
  description: string | null;
  customIds: string[];
}

export interface JudgeRoomPort {
  botUserId(): string | null;
  list(): Promise<ChannelInfo[]>;
  /** The id of the server role with this name (case and spaces ignored), or null. */
  roleIdByName(name: string): Promise<string | null>;
  /** The permissions (by name) the bot lacks server-wide out of these; empty when it holds them all. */
  botMissing(permissions: bigint): Promise<string[]>;
  createCategory(input: { name: string; overwrites: PlannedOverwrite[]; reason: string }): Promise<ChannelInfo>;
  createVoice(input: { name: string; parentId: string; overwrites: PlannedOverwrite[]; reason: string }): Promise<ChannelInfo>;
  setOverwrites(channelId: string, overwrites: PlannedOverwrite[], reason: string): Promise<void>;
  deleteChannel(channelId: string, reason: string): Promise<void>;
  /** Sends and returns the message id. */
  send(channelId: string, payload: MessageCreateOptions): Promise<string>;
  deleteMessage(channelId: string, messageId: string): Promise<void>;
  /** The bot's own newest messages in a chat that carry an embed, newest first. */
  recentPanels(channelId: string): Promise<PanelMessage[]>;
  /** The people (not bots) in a voice room now, with their role ids; null when it is not a voice room. */
  voiceMembers(channelId: string): Promise<{ id: string; roleIds: string[] }[] | null>;
  /** Moves one person (to null: disconnects), only while they are still in `from`. False when they had left. */
  move(userId: string, from: string, to: string | null, reason: string): Promise<boolean>;
  /** Every live team's members (Discord ids), by the team's text channel id. */
  teamMembers(): Promise<Map<string, string[]>>;
}

function kindOf(c: GuildBasedChannel): ChannelInfo["kind"] {
  if (c.type === ChannelType.GuildCategory) return "category";
  if (c.type === ChannelType.GuildVoice) return "voice";
  if (c.type === ChannelType.GuildText) return "text";
  return "other";
}

function toDiscord(o: PlannedOverwrite) {
  return { id: o.id, type: o.type === "role" ? OverwriteType.Role : OverwriteType.Member, allow: o.allow, deny: o.deny };
}

/** How many of a judge room's newest messages are searched for the panel. */
const RECENT_MESSAGES = 100;

export function discordJudgePort(rt: ElementalRuntime, guildId: string): JudgeRoomPort {
  let cached: Guild | null = null;
  async function g(): Promise<Guild> {
    cached ??= rt.client.guilds.cache.get(guildId) ?? (await rt.client.guilds.fetch(guildId));
    return cached;
  }
  async function channel(id: string) {
    const gd = await g();
    return gd.channels.cache.get(id) ?? (await gd.channels.fetch(id).catch(() => null));
  }
  async function textOf(id: string) {
    const c = await channel(id);
    if (!c || !c.isTextBased() || c.isThread()) throw new Error("not_a_chat");
    return c;
  }
  return {
    botUserId: () => rt.client.user?.id ?? null,
    async list() {
      const gd = await g();
      const all = [...(await gd.channels.fetch()).values()].filter((c): c is NonNullable<typeof c> => Boolean(c));
      return all.filter((c) => !c.isThread()).map((c) => ({ id: c.id, name: c.name, parentId: c.parentId ?? null, kind: kindOf(c) }));
    },
    async roleIdByName(name) {
      const gd = await g();
      const want = name.trim().toLowerCase();
      const roles = gd.roles.cache.size > 0 ? gd.roles.cache : await gd.roles.fetch();
      return roles.find((r) => r.name.trim().toLowerCase() === want)?.id ?? null;
    },
    async botMissing(permissions) {
      const gd = await g();
      const me = gd.members.me ?? (await gd.members.fetchMe());
      return me.permissions.missing(permissions);
    },
    async createCategory(input) {
      const gd = await g();
      const made = await gd.channels.create({ name: input.name, type: ChannelType.GuildCategory, permissionOverwrites: input.overwrites.map(toDiscord), reason: input.reason });
      return { id: made.id, name: made.name, parentId: null, kind: "category" };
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
      return { id: made.id, name: made.name, parentId: made.parentId ?? null, kind: "voice" };
    },
    async setOverwrites(channelId, overwrites, reason) {
      const gd = await g();
      await gd.channels.edit(channelId, { permissionOverwrites: overwrites.map(toDiscord), reason });
    },
    async deleteChannel(channelId, reason) {
      const gd = await g();
      await gd.channels.delete(channelId, reason);
    },
    async send(channelId, payload) {
      const c = await textOf(channelId);
      return (await c.send(payload)).id;
    },
    async deleteMessage(channelId, messageId) {
      const c = await textOf(channelId);
      await c.messages.delete(messageId);
    },
    async recentPanels(channelId) {
      const c = await textOf(channelId);
      const me = rt.client.user?.id;
      const messages = await c.messages.fetch({ limit: RECENT_MESSAGES });
      const out: PanelMessage[] = [];
      for (const m of [...messages.values()].sort((a, b) => b.createdTimestamp - a.createdTimestamp)) {
        if (!me || m.author.id !== me || m.embeds.length === 0) continue;
        const customIds: string[] = [];
        for (const row of m.components) {
          if (!("components" in row)) continue;
          for (const x of row.components as unknown[]) {
            if (typeof x === "object" && x !== null && "customId" in x && typeof x.customId === "string") customIds.push(x.customId);
          }
        }
        out.push({ id: m.id, title: m.embeds[0].title, description: m.embeds[0].description, customIds });
      }
      return out;
    },
    async voiceMembers(channelId) {
      const c = await channel(channelId);
      if (!c || c.type !== ChannelType.GuildVoice) return null;
      return [...c.members.values()].filter((m) => !m.user.bot).map((m) => ({ id: m.id, roleIds: [...m.roles.cache.keys()] }));
    },
    async move(userId, from, to, reason) {
      const gd = await g();
      const state = gd.voiceStates.cache.get(userId);
      if (state?.channelId !== from) return false;
      await state.setChannel(to, reason);
      return true;
    },
    async teamMembers() {
      const rows = await rt.api.rows<{ channel_id: string | null; member_ids: string[] | null }>("elemental_bot_teams_with_rooms", guildId);
      const out = new Map<string, string[]>();
      for (const r of rows) if (r.channel_id) out.set(String(r.channel_id), (r.member_ids ?? []).map(String));
      return out;
    },
  };
}

/** Tests swap the Discord side for a fake, per runtime. */
const PORTS = new WeakMap<ElementalRuntime, (guildId: string) => JudgeRoomPort>();

export function setJudgePortFactory(rt: ElementalRuntime, factory: ((guildId: string) => JudgeRoomPort) | null): void {
  if (factory) PORTS.set(rt, factory);
  else PORTS.delete(rt);
}

function judgePort(rt: ElementalRuntime, guildId: string): JudgeRoomPort {
  return PORTS.get(rt)?.(guildId) ?? discordJudgePort(rt, guildId);
}

// ---------------------------------------------------------------------------
// Who counts as judge staff
// ---------------------------------------------------------------------------

/** The role ids that may enter judge rooms and press the buttons: Host, Judge and the "Staff" role. */
export function judgeStaffRoleIds(settings: ElementalSettings, staffRoleId: string | null): string[] {
  const ids = [settings.roles.host, settings.roles.judge, staffRoleId].filter((id): id is string => typeof id === "string" && id.length > 0);
  return [...new Set(ids)];
}

/** Whether these roles may press the buttons. */
export function canCallNext(memberRoleIds: readonly string[], staffIds: readonly string[]): boolean {
  return memberRoleIds.some((id) => staffIds.includes(id));
}

/** Whether a person in a judge room stays when the next team is called: judge staff, or any Elemental staff role. */
export function staysInJudgeRoom(roleIds: readonly string[], settings: ElementalSettings, staffIds: readonly string[]): boolean {
  return canCallNext(roleIds, staffIds) || isStaff(roleIds, settings) || holds(roleIds, settings, "host");
}

// ---------------------------------------------------------------------------
// Overwrites
// ---------------------------------------------------------------------------

interface OverwriteInput {
  guildId: string;
  paidRoleId: string;
  staffIds: readonly string[];
  botUserId: string;
}

function staffAndBot(input: OverwriteInput): PlannedOverwrite[] {
  return [
    ...input.staffIds.map((id): PlannedOverwrite => ({ id, type: "role", allow: JUDGE_STAFF_ALLOW, deny: NONE })),
    { id: input.botUserId, type: "member", allow: BOT_ALLOW, deny: NONE },
  ];
}

export function categoryOverwrites(input: OverwriteInput): PlannedOverwrite[] {
  return [{ id: input.guildId, type: "role", allow: NONE, deny: EVERYONE_DENY }, { id: input.paidRoleId, type: "role", allow: P.ViewChannel, deny: NONE }, ...staffAndBot(input)];
}

export function judgeRoomOverwrites(input: OverwriteInput): PlannedOverwrite[] {
  return [{ id: input.guildId, type: "role", allow: NONE, deny: EVERYONE_DENY }, { id: input.paidRoleId, type: "role", allow: JUDGE_PAID_ALLOW, deny: JUDGE_PAID_DENY }, ...staffAndBot(input)];
}

/** Only the team's members may see and join; with no member list, any Paid student. */
export function teamWaitingOverwrites(input: OverwriteInput, memberIds: readonly string[] | null): PlannedOverwrite[] {
  const team: PlannedOverwrite[] =
    memberIds && memberIds.length > 0
      ? memberIds.map((id) => ({ id, type: "member", allow: WAITING_TEAM_ALLOW, deny: WAITING_TEAM_DENY }))
      : [{ id: input.paidRoleId, type: "role", allow: WAITING_TEAM_ALLOW, deny: WAITING_TEAM_DENY }];
  return [{ id: input.guildId, type: "role", allow: NONE, deny: EVERYONE_DENY }, ...team, ...staffAndBot(input)];
}

// ---------------------------------------------------------------------------
// Live state: one per judge room, rebuilt from its newest panel after a restart
// ---------------------------------------------------------------------------

export interface RoomLive {
  guildId: string;
  judgeId: string;
  plan: RoomPlan;
  panelId: string | null;
}

interface GuildState {
  rooms: Map<string, RoomLive>;
  /** Judge rooms with no panel, and when that was last checked. */
  noPanelAt: Map<string, number>;
  busy: Set<string>;
  lastCall: Map<string, number>;
  locks: Map<string, Promise<unknown>>;
}

const STATES = new WeakMap<object, GuildState>();

function stateOf(rt: object): GuildState {
  let s = STATES.get(rt);
  if (!s) STATES.set(rt, (s = { rooms: new Map(), noPanelAt: new Map(), busy: new Set(), lastCall: new Map(), locks: new Map() }));
  return s;
}

/** Runs one thing at a time per judge room (buttons and the poller). */
function withLock<T>(state: GuildState, key: string, work: () => Promise<T>): Promise<T> {
  const before = state.locks.get(key) ?? Promise.resolve();
  const run = before.then(work, work);
  const tail = run.catch(() => undefined);
  state.locks.set(key, tail);
  void tail.then(() => {
    if (state.locks.get(key) === tail) state.locks.delete(key);
  });
  return run;
}

/** The live state of a judge room: kept in memory, else read back from its newest panel. Null when it has none. */
export async function loadRoom(rt: object, port: JudgeRoomPort, guildId: string, judgeId: string, now = Date.now()): Promise<RoomLive | null> {
  const state = stateOf(rt);
  const known = state.rooms.get(judgeId);
  if (known) return known;
  const checked = state.noPanelAt.get(judgeId);
  if (checked !== undefined && now - checked < 60_000) return null;
  const panels = await port.recentPanels(judgeId).catch(() => [] as PanelMessage[]);
  for (const p of panels) {
    const plan = parsePanel(p.title, p.description);
    if (plan && p.customIds.includes(cid(ACTIONS.next, plan.n))) {
      const live: RoomLive = { guildId, judgeId, plan, panelId: p.id };
      state.rooms.set(judgeId, live);
      state.noPanelAt.delete(judgeId);
      return live;
    }
  }
  state.noPanelAt.set(judgeId, now);
  return null;
}

/** Test and setup hook: forget what is kept for a runtime. */
export function forgetJudgeState(rt: object): void {
  STATES.delete(rt);
}

/** Posts a fresh panel at the bottom of the judge chat and removes the old one. */
async function repostPanel(port: JudgeRoomPort, live: RoomLive, note?: string): Promise<void> {
  const old = live.panelId;
  live.panelId = await port.send(live.judgeId, panelPayload(live.plan, note));
  if (old) await port.deleteMessage(live.judgeId, old).catch(() => undefined);
}

// ---------------------------------------------------------------------------
// Waiting rooms
// ---------------------------------------------------------------------------

export interface RoomDeps {
  port: JudgeRoomPort;
  settings: ElementalSettings;
  staffIds: string[];
  categoryId: string;
  overwriteInput: OverwriteInput;
  /** Loaded once per tick or press, only when a waiting room opens. */
  members: () => Promise<Map<string, string[]>>;
}

export function waitingRoomOf(channels: readonly ChannelInfo[], categoryId: string, n: number, k: number): ChannelInfo | undefined {
  const prefix = JUDGE.teamWaitingRoomPrefix(n, k);
  return channels.find((c) => c.kind === "voice" && c.parentId === categoryId && c.name.startsWith(prefix));
}

/** Creates a team's waiting room and tags the team in its own chat. Returns the room. */
async function openWaitingRoom(deps: RoomDeps, plan: RoomPlan, slot: Slot, kind: "open" | "recall"): Promise<ChannelInfo> {
  const all = slot.teamChannelId ? await deps.members().catch(() => new Map<string, string[]>()) : new Map<string, string[]>();
  const memberIds = slot.teamChannelId ? (all.get(slot.teamChannelId) ?? null) : null;
  const room = await deps.port.createVoice({
    name: [...JUDGE.teamWaitingRoomName(plan.n, slot.k, slot.name)].slice(0, 100).join(""),
    parentId: deps.categoryId,
    overwrites: teamWaitingOverwrites(deps.overwriteInput, memberIds),
    reason: JUDGE.openReason(plan.n),
  });
  if (slot.teamChannelId) {
    const ids = memberIds ?? [];
    const mentions = ids.map((id) => `<@${id}>`).join(" ");
    const content = kind === "open" ? JUDGE.teamRoomOpen(mentions, slot.name, room.id, slot.time, plan.n) : JUDGE.teamRecalled(mentions, slot.name, room.id, plan.n);
    await deps.port.send(slot.teamChannelId, { content, allowedMentions: { users: ids } }).catch((error: unknown) => console.warn(`[elemental] judge room team tag failed (${logCode(error)})`));
  }
  return room;
}

async function moveAll(port: JudgeRoomPort, from: string, to: string | null, reason: string, who: { id: string }[]) {
  const results = await Promise.allSettled(who.map((m) => port.move(m.id, from, to, reason)));
  for (const r of results) if (r.status === "rejected") console.error(`[elemental] judge room move failed (${logCode(r.reason)})`);
  return { done: results.filter((r) => r.status === "fulfilled" && r.value).length, failed: results.filter((r) => r.status === "rejected").length };
}

/**
 * The clock, every few seconds per judge room: open waiting rooms that are
 * due, move late arrivals of the team on stage in, and close rooms 5 minutes
 * after their team was called.
 */
export async function tickRoom(deps: RoomDeps, live: RoomLive, snapshot: readonly ChannelInfo[], now: number): Promise<{ opened: number; closed: number; pulled: number }> {
  const out = { opened: 0, closed: 0, pulled: 0 };
  const { plan } = live;
  let channels = snapshot;
  // A button may have opened a room since the snapshot: read the list again before opening any.
  const due = plan.slots.some((s) => s.status === "pending" && now >= opensAt(plan, s) && !waitingRoomOf(channels, deps.categoryId, plan.n, s.k));
  if (due) channels = await deps.port.list();
  for (const slot of plan.slots) {
    const room = waitingRoomOf(channels, deps.categoryId, plan.n, slot.k);
    if (slot.status === "pending") {
      if (!room && now >= opensAt(plan, slot)) {
        await openWaitingRoom(deps, plan, slot, "open");
        out.opened += 1;
      }
      continue;
    }
    if (!room) continue;
    if (slot.status === "in") {
      const late = (await deps.port.voiceMembers(room.id)) ?? [];
      if (late.length > 0) out.pulled += (await moveAll(deps.port, room.id, live.judgeId, JUDGE.moveReason(plan.n), late)).done;
    }
    if (now >= closesAt(plan, slot)) {
      await deps.port.deleteChannel(room.id, JUDGE.closeReason(plan.n));
      out.closed += 1;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Start / Next / Select
// ---------------------------------------------------------------------------

export interface CallResult {
  out: number;
  moved: number;
  failed: number;
  team: string | null;
  time: string | null;
  roomWasOpen: boolean;
}

/** Disconnects everyone in the judge room who isn't staff, then moves the next team in from its waiting room. */
export async function callNext(deps: RoomDeps, live: RoomLive, now: number): Promise<CallResult> {
  const { plan } = live;
  const inRoom = (await deps.port.voiceMembers(live.judgeId)) ?? [];
  const leaving = inRoom.filter((m) => !staysInJudgeRoom(m.roleIds, deps.settings, deps.staffIds));
  const outs = await moveAll(deps.port, live.judgeId, null, JUDGE.kickReason(plan.n), leaving);

  for (const s of plan.slots) {
    if (s.status !== "in") continue;
    if (s.calledAt !== null && now - s.calledAt < SHORT_CALL_MS) {
      s.status = "pending";
      s.calledAt = null;
    } else s.status = "done";
  }

  const slot = plan.slots.find((s) => s.k === plan.upNext);
  if (!slot) {
    plan.upNext = nextPendingAfter(plan, plan.slots.length);
    return { out: outs.done, moved: 0, failed: outs.failed, team: null, time: null, roomWasOpen: false };
  }
  const channels = await deps.port.list();
  let room = waitingRoomOf(channels, deps.categoryId, plan.n, slot.k);
  const roomWasOpen = Boolean(room);
  room ??= await openWaitingRoom(deps, plan, slot, "open");
  const waiting = (await deps.port.voiceMembers(room.id)) ?? [];
  const ins = await moveAll(deps.port, room.id, live.judgeId, JUDGE.moveReason(plan.n), waiting);

  slot.status = "in";
  slot.calledAt = now;
  plan.upNext = nextPendingAfter(plan, slot.k);
  return { out: outs.done, moved: ins.done, failed: outs.failed + ins.failed, team: slot.name, time: slot.time, roomWasOpen };
}

/** Makes team k the one Next calls, and opens its waiting room again (tagging the team) when it was called before or is closed. */
export async function pickTeam(deps: RoomDeps, live: RoomLive, k: number): Promise<{ slot: Slot; roomId: string } | null> {
  const { plan } = live;
  const slot = plan.slots.find((s) => s.k === k);
  if (!slot) return null;
  const wasCalled = slot.status !== "pending";
  slot.status = "pending";
  slot.calledAt = null;
  plan.upNext = k;
  const channels = await deps.port.list();
  const room = waitingRoomOf(channels, deps.categoryId, plan.n, k);
  if (room) {
    if (wasCalled && slot.teamChannelId) {
      const ids = (await deps.members().catch(() => new Map<string, string[]>())).get(slot.teamChannelId) ?? [];
      await deps.port
        .send(slot.teamChannelId, { content: JUDGE.teamRecalled(ids.map((id) => `<@${id}>`).join(" "), slot.name, room.id, plan.n), allowedMentions: { users: ids } })
        .catch(() => undefined);
    }
    return { slot, roomId: room.id };
  }
  const made = await openWaitingRoom(deps, plan, slot, wasCalled ? "recall" : "open");
  return { slot, roomId: made.id };
}

// ---------------------------------------------------------------------------
// Setup: /el judge-rooms schedule:<csv>
// ---------------------------------------------------------------------------

export class JudgeSetupError extends Error {
  constructor(readonly text: string) {
    super(text);
    this.name = "JudgeSetupError";
  }
}

export class JudgeStepError extends Error {
  constructor(
    readonly step: string,
    readonly code: string,
  ) {
    super(`${step}: ${code}`);
    this.name = "JudgeStepError";
  }
}

async function step<T>(name: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    throw new JudgeStepError(name, logCode(error));
  }
}

export interface SetupResult {
  rooms: number[];
  teams: number;
  created: number;
  removedOld: number;
  staffRole: boolean;
  judgeRole: boolean;
}

async function overwriteInputOf(port: JudgeRoomPort, guildId: string, settings: ElementalSettings): Promise<{ input: OverwriteInput; staffRoleId: string | null } | null> {
  const paidRoleId = settings.roles.paid;
  const botUserId = port.botUserId();
  if (!paidRoleId || !botUserId) return null;
  const staffRoleId = await port.roleIdByName(JUDGE.staffRoleName).catch(() => null);
  return { input: { guildId, paidRoleId, staffIds: judgeStaffRoleIds(settings, staffRoleId), botUserId }, staffRoleId };
}

/** Builds or repairs the judge rooms and posts each room's panel. Throws JudgeSetupError with a line for the Host. */
export async function setupJudgeRooms(rt: object, port: JudgeRoomPort, guildId: string, settings: ElementalSettings, rows: readonly ScheduleRow[], now = Date.now()): Promise<SetupResult> {
  if (!settings.roles.paid) throw new JudgeSetupError(JUDGE.noPaidRole);
  const base = await overwriteInputOf(port, guildId, settings);
  if (!base) throw new JudgeSetupError(JUDGE.setupFailed);
  const missing = await port.botMissing(BOT_NEEDS);
  if (missing.length > 0) throw new JudgeSetupError(JUDGE.missingBotPermissions(missing));

  const { input, staffRoleId } = base;
  const known = await port.teamMembers().catch(() => null);
  if (known) {
    const unknown = rows.filter((r) => r.teamChannelId && !known.has(r.teamChannelId)).map((r) => `Line ${r.line}: ${r.name} is not a live team channel`);
    if (unknown.length > 0) throw new JudgeSetupError(JUDGE.scheduleErrors(unknown));
  }

  const reason = "Elemental judge rooms (/el judge-rooms)";
  const result: SetupResult = { rooms: [], teams: rows.length, created: 0, removedOld: 0, staffRole: Boolean(staffRoleId), judgeRole: Boolean(settings.roles.judge) };
  const channels = await step("list channels", () => port.list());
  let category = channels.find((c) => c.kind === "category" && c.name === JUDGE.categoryName);
  if (category) {
    const id = category.id;
    await step("lock the Judging category", () => port.setOverwrites(id, categoryOverwrites(input), reason));
  } else {
    category = await step("create the Judging category", () => port.createCategory({ name: JUDGE.categoryName, overwrites: categoryOverwrites(input), reason }));
    result.created += 1;
  }
  const parentId = category.id;

  const state = stateOf(rt);
  const roomIds = new Map<number, string>();
  const previous = new Map<number, RoomPlan>();
  const roomsInFile = [...new Set(rows.map((r) => r.room))].sort((a, b) => a - b);
  for (const n of roomsInFile) {
    const name = JUDGE.judgeRoomName(n);
    const found = channels.find((c) => c.kind === "voice" && c.parentId === parentId && c.name === name);
    let judgeId: string;
    if (found) {
      judgeId = found.id;
      await step(`lock ${name}`, () => port.setOverwrites(found.id, judgeRoomOverwrites(input), reason));
    } else {
      judgeId = (await step(`create ${name}`, () => port.createVoice({ name, parentId, overwrites: judgeRoomOverwrites(input), reason }))).id;
      result.created += 1;
    }
    roomIds.set(n, judgeId);
    const live = await loadRoom(rt, port, guildId, judgeId, now).catch(() => null);
    if (live) previous.set(n, live.plan);

    const old = channels.find((c) => c.kind === "voice" && c.parentId === parentId && c.name === JUDGE.oldWaitingRoomName(n));
    if (old && ((await port.voiceMembers(old.id)) ?? []).length === 0) {
      await step(`delete ${old.name}`, () => port.deleteChannel(old.id, reason));
      result.removedOld += 1;
    }
  }

  const plans = buildPlans(rows, bangkokDay(now), previous);
  for (const [n, plan] of plans) {
    const judgeId = roomIds.get(n)!;
    const live: RoomLive = state.rooms.get(judgeId) ?? { guildId, judgeId, plan, panelId: null };
    live.plan = plan;
    state.rooms.set(judgeId, live);
    state.noPanelAt.delete(judgeId);
    await step(`post the panel in ${JUDGE.judgeRoomName(n)}`, () => repostPanel(port, live));
    result.rooms.push(n);
  }
  return result;
}

async function readAttachment(url: string, size: number): Promise<string | null> {
  if (size > MAX_SCHEDULE_BYTES) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function runSetup(i: ChatInputCommandInteraction, ctx: ElCtx): Promise<void> {
  const file = i.options.getAttachment(OPT_SCHEDULE, true);
  const text = await readAttachment(file.url, file.size);
  if (text === null) {
    await say(i, { content: JUDGE.scheduleUnreadable });
    return;
  }
  const { rows, errors } = parseSchedule(text);
  if (errors.length > 0) {
    await say(i, { content: JUDGE.scheduleErrors(errors) });
    return;
  }
  const state = stateOf(ctx.rt);
  try {
    // One setup per guild at a time, and never while a room is being ticked.
    const result = await withLock(state, `setup:${ctx.guildId}`, () => setupJudgeRooms(ctx.rt, judgePort(ctx.rt, ctx.guildId), ctx.guildId, ctx.settings, rows));
    await say(i, { content: JUDGE.setupDone(result) });
  } catch (error) {
    if (error instanceof JudgeSetupError) {
      await say(i, { content: error.text });
      return;
    }
    if (error instanceof JudgeStepError) {
      console.error(`[elemental] judge rooms setup failed at "${error.step}" (${error.code})`);
      await say(i, { content: JUDGE.setupFailedAt(error.step, error.code) });
      return;
    }
    console.error(`[elemental] judge rooms setup failed (${logCode(error)})`);
    await say(i, { content: JUDGE.setupFailed });
  }
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------

async function depsFor(rt: ElementalRuntime, guildId: string, settings: ElementalSettings, port: JudgeRoomPort): Promise<RoomDeps | null> {
  const base = await overwriteInputOf(port, guildId, settings);
  if (!base) return null;
  const channels = await port.list();
  const category = channels.find((c) => c.kind === "category" && c.name === JUDGE.categoryName);
  if (!category) return null;
  let members: Promise<Map<string, string[]>> | null = null;
  return {
    port,
    settings,
    staffIds: [...base.input.staffIds],
    categoryId: category.id,
    overwriteInput: base.input,
    members: () => (members ??= port.teamMembers()),
  };
}

/** Checks who pressed and where, and loads the room. Null after answering. */
async function pressContext(i: ComponentOrModal, ctx: ElCtx, args: string[], opts: { panelOnly: boolean }) {
  const port = judgePort(ctx.rt, ctx.guildId);
  const staffIds = judgeStaffRoleIds(ctx.settings, await port.roleIdByName(JUDGE.staffRoleName).catch(() => null));
  if (!canCallNext(ctx.memberRoleIds, staffIds)) {
    await notify(i, JUDGE.notAllowed);
    return null;
  }
  const judgeId = ctx.channelId;
  const live = judgeId ? await loadRoom(ctx.rt, port, ctx.guildId, judgeId) : null;
  if (!live || String(live.plan.n) !== args[0]) {
    await notify(i, JUDGE.notJudgeRoom);
    return null;
  }
  const messageId = "message" in i && i.message ? i.message.id : null;
  if (opts.panelOnly && messageId && live.panelId && messageId !== live.panelId) {
    await notify(i, JUDGE.stalePanel);
    return null;
  }
  const deps = await depsFor(ctx.rt, ctx.guildId, ctx.settings, port);
  if (!deps) {
    await notify(i, JUDGE.notJudgeRoom);
    return null;
  }
  return { port, live, deps, state: stateOf(ctx.rt) };
}

async function runCall(i: ComponentOrModal, ctx: ElCtx, args: string[], kind: "start" | "next"): Promise<void> {
  const press = await pressContext(i, ctx, args, { panelOnly: true });
  if (!press) return;
  const { port, live, deps, state } = press;
  if (state.busy.has(live.judgeId)) {
    await notify(i, JUDGE.busy);
    return;
  }
  const last = state.lastCall.get(live.judgeId);
  const now = Date.now();
  if (last !== undefined && now - last < PRESS_COOLDOWN_MS) {
    await notify(i, JUDGE.cooldown(Math.max(1, Math.ceil((PRESS_COOLDOWN_MS - (now - last)) / 1000))));
    return;
  }
  if (kind === "start" && live.plan.slots.some((s) => s.status !== "pending")) {
    await notify(i, JUDGE.alreadyStarted);
    return;
  }
  if ((await port.botMissing(P.MoveMembers)).length > 0) {
    await notify(i, JUDGE.noMovePermission);
    return;
  }
  state.busy.add(live.judgeId);
  try {
    const result = await withLock(state, live.judgeId, async () => {
      const r = await callNext(deps, live, Date.now());
      state.lastCall.set(live.judgeId, Date.now());
      await repostPanel(port, live, JUDGE.pressedBy(ctx.userId, JUDGE.pressedWhat[kind])).catch((error: unknown) => console.warn(`[elemental] judge panel repost failed (${logCode(error)})`));
      return r;
    });
    await notify(i, JUDGE.called(result));
  } finally {
    state.busy.delete(live.judgeId);
  }
}

async function runList(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  const press = await pressContext(i, ctx, args, { panelOnly: false });
  if (!press) return;
  const { port, live, deps } = press;
  const channels = await port.list();
  const lines: string[] = [JUDGE.panelTitle(live.plan.n, live.plan.day)];
  for (const s of live.plan.slots) {
    const room = waitingRoomOf(channels, deps.categoryId, live.plan.n, s.k);
    const people = room ? ((await port.voiceMembers(room.id)) ?? []).length : null;
    lines.push(`${slotLine(s, s.k === live.plan.upNext)} · ${JUDGE.statusWord[s.status]}${people === null ? "" : JUDGE.waitingCount(people)}`);
  }
  let content = lines.join("\n");
  if (content.length > 2000) content = `${content.slice(0, 1990)}\n...`;
  await say(i, { content });
}

async function runPickMenu(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  const press = await pressContext(i, ctx, args, { panelOnly: false });
  if (!press) return;
  const { plan } = press.live;
  await say(i, {
    components: [
      {
        type: ComponentType.ActionRow,
        components: [
          {
            type: ComponentType.StringSelect,
            custom_id: cid(ACTIONS.select, plan.n),
            placeholder: JUDGE.selectPlaceholder,
            options: plan.slots.slice(0, 25).map((s) => ({
              label: [...`${pad(s.k)} · ${s.time} · ${s.name}`].slice(0, 100).join(""),
              value: String(s.k),
              description: JUDGE.statusWord[s.status],
              default: s.k === plan.upNext,
            })),
          },
        ],
      },
    ],
  });
}

async function runPick(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  const press = await pressContext(i, ctx, args, { panelOnly: false });
  if (!press) return;
  const { port, live, deps, state } = press;
  const k = Number(i.isStringSelectMenu() ? i.values[0] : NaN);
  const picked = await withLock(state, live.judgeId, async () => {
    const r = await pickTeam(deps, live, k);
    if (r) await repostPanel(port, live, JUDGE.pressedBy(ctx.userId, JUDGE.pressedWhat.select)).catch(() => undefined);
    return r;
  });
  await notify(i, picked ? JUDGE.picked(picked.slot.name, picked.roomId) : JUDGE.pickGone);
}

// ---------------------------------------------------------------------------
// The clock
// ---------------------------------------------------------------------------

const JUDGE_ROOM_RE = /^⚖️ Judge (\d+)$/u;

export async function tickGuild(rt: ElementalRuntime, guildId: string, now = Date.now()): Promise<void> {
  const settings = await rt.settings.get(guildId);
  if (!settings?.roles.paid) return;
  const port = judgePort(rt, guildId);
  const channels = await port.list();
  const category = channels.find((c) => c.kind === "category" && c.name === JUDGE.categoryName);
  if (!category) return;
  const state = stateOf(rt);
  let deps: RoomDeps | null = null;
  for (const c of channels) {
    if (c.kind !== "voice" || c.parentId !== category.id || !JUDGE_ROOM_RE.test(c.name)) continue;
    const live = await loadRoom(rt, port, guildId, c.id, now);
    if (!live) continue;
    deps ??= await depsFor(rt, guildId, settings, port);
    if (!deps) return;
    const d = deps;
    await withLock(state, c.id, () => tickRoom(d, live, channels, now)).catch((error: unknown) => console.warn(`[elemental] judge room tick failed (${logCode(error)})`));
  }
}

function logCode(error: unknown): string {
  const e = error as { code?: unknown; status?: number; name?: string };
  return typeof e?.code === "string" || typeof e?.code === "number" ? String(e.code) : String(e?.status ?? e?.name ?? "error");
}

export const feature: ElementalFeature = {
  name: "judgerooms",
  staffSubcommands: [
    {
      type: ApplicationCommandOptionType.Subcommand,
      name: SUB,
      description: JUDGE.setupDescription,
      options: [{ type: ApplicationCommandOptionType.Attachment, name: OPT_SCHEDULE, description: JUDGE.optSchedule, required: true }],
    },
  ],
  // Host only: an empty gate lets the Host alone through.
  commandHandlers: { [`el ${SUB}`]: { ack: "ephemeral", gate: [], run: runSetup } },
  // No gate here: the "Staff" role is not an Elemental role key, so each button checks Judge, Host and Staff itself.
  actions: {
    [ACTIONS.start]: { ack: "ephemeral", run: (i, ctx, args) => runCall(i, ctx, args, "start") },
    [ACTIONS.next]: { ack: "ephemeral", run: (i, ctx, args) => runCall(i, ctx, args, "next") },
    [ACTIONS.list]: { ack: "ephemeral", run: runList },
    [ACTIONS.pick]: { ack: "ephemeral", run: runPickMenu },
    [ACTIONS.select]: { ack: "ephemeral", run: runPick },
    [ACTIONS.old]: { ack: "ephemeral", run: async (i) => notify(i, JUDGE.oldButton) },
  },
  start(rt) {
    if (typeof rt.client?.on !== "function") return;
    let running = false;
    const timer = setInterval(() => {
      if (running || !rt.connected()) return;
      running = true;
      void (async () => {
        for (const guildId of rt.env.guildIds) {
          await tickGuild(rt, guildId).catch((error: unknown) => console.warn(`[elemental] judge rooms tick skipped (${logCode(error)})`));
        }
      })().finally(() => {
        running = false;
      });
    }, TICK_MS);
    timer.unref?.();
    return () => clearInterval(timer);
  },
};
