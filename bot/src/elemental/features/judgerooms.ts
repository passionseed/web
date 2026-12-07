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

import type { ChannelInfo, PlannedOverwrite } from "../channels";
import { notify, say, type ComponentOrModal, type ElCtx, type ElementalFeature, type ElementalRuntime, type ElementalSettings } from "../context";
import { JUDGE } from "../copy/judgeRooms";
import { cid, isSnowflake } from "../ids";
import { holds, isStaff } from "../roles";

/**
 * Judge rooms for demo judging (Angpao, 2026-12-07).
 *
 * - /el judge-rooms [rooms] (Host): builds a "Judging" category with N judge
 *   voice rooms and N waiting voice rooms (default 6), and pins a "call next
 *   team" button in each judge room's chat. Safe to run again: rooms are found
 *   by name, their permissions are reset, and a button is posted only where
 *   the right one is missing.
 * - Judge rooms: every Paid student sees the room and who is in it, but can't
 *   connect, and can't read or write its chat. Judge, Host and the Discord
 *   role named "Staff" may enter freely.
 * - Waiting rooms: any Paid student may join; Judge, Host and Staff too.
 * - el|jnext|<waiting room id>, pressed in a judge room's chat (Judge, Host
 *   or Staff only): disconnects everyone in the judge room who holds no
 *   staff role, then moves everyone in the paired waiting room in. The bot
 *   needs Move Members; moving someone in works without their own Connect.
 *   One press per room at a time, then a short cooldown, so a double click
 *   never throws out the team that just came in.
 *
 * Counts only in replies and logs, never a student's name.
 */

const P = PermissionFlagsBits;
/** BigInt(0), not 0n: the root tsconfig targets ES6. */
const NONE = BigInt(0);

export const DEFAULT_ROOMS = 6;
export const MAX_ROOMS = 10;
export const NEXT_ACTION = "jnext";
export const PRESS_COOLDOWN_MS = 10_000;
const SUB = "judge-rooms";
const OPT_ROOMS = "rooms";

/** Judges, Host and Staff in judge and waiting rooms: join, talk, share a screen, use the chat. */
export const JUDGE_STAFF_ALLOW = P.ViewChannel | P.Connect | P.Speak | P.UseVAD | P.Stream | P.SendMessages | P.ReadMessageHistory | P.EmbedLinks;
/** Paid students in a judge room: see it and who is in it; once moved in, talk and share a screen. */
export const JUDGE_PAID_ALLOW = P.ViewChannel | P.Speak | P.UseVAD | P.Stream;
/** ...but never join on their own, and never read or write the judges' chat. */
export const JUDGE_PAID_DENY = P.Connect | P.SendMessages | P.ReadMessageHistory | P.AddReactions;
/** Paid students in a waiting room: join and talk; its chat stays closed, as in team voice rooms. */
export const WAITING_PAID_ALLOW = P.ViewChannel | P.Connect | P.Speak | P.UseVAD | P.Stream;
export const WAITING_PAID_DENY = P.SendMessages;
export const EVERYONE_DENY = P.ViewChannel | P.Connect;
/** The bot: Connect to manage a voice room, Move Members to call teams in. */
export const BOT_ALLOW = P.ViewChannel | P.Connect | P.SendMessages | P.ReadMessageHistory | P.EmbedLinks | P.MoveMembers;
/** Every permission the overwrites above grant: the bot must hold each one server-wide to grant it. */
export const BOT_NEEDS = JUDGE_STAFF_ALLOW | JUDGE_PAID_ALLOW | WAITING_PAID_ALLOW | BOT_ALLOW | P.ManageChannels | P.PinMessages;

/** The Discord side, behind a port so tests can fake it. */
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
  /**
   * The custom ids on the bot's own messages in a channel: its pinned ones and
   * its newest ones (a voice room's chat refuses pins, Discord error 50019, so
   * the button is usually found among the newest messages).
   */
  pinnedCustomIds(channelId: string): Promise<string[]>;
  /** Sends the message, then pins it where Discord allows; a refused pin is not an error. */
  sendAndPin(channelId: string, payload: MessageCreateOptions): Promise<void>;
  send(channelId: string, payload: MessageCreateOptions): Promise<void>;
  /** The people (not bots) in a voice room now, with their role ids; null when it is not a voice room. */
  voiceMembers(channelId: string): Promise<{ id: string; roleIds: string[] }[] | null>;
  /** Moves one person (to null: disconnects), only while they are still in `from`. False when they had left. */
  move(userId: string, from: string, to: string | null, reason: string): Promise<boolean>;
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

/** How many of a judge room's newest messages are searched for the button when it is not pinned. */
const RECENT_MESSAGES = 50;

/** The button custom ids on the messages `authorId` wrote; the same id is listed once. */
export function ownCustomIds(messages: Iterable<{ author: { id: string }; components: readonly unknown[] }>, authorId: string | undefined): string[] {
  const ids = new Set<string>();
  for (const m of messages) {
    if (!authorId || m.author.id !== authorId) continue;
    for (const row of m.components) {
      if (typeof row !== "object" || row === null || !("components" in row) || !Array.isArray(row.components)) continue;
      for (const x of row.components as unknown[]) {
        if (typeof x === "object" && x !== null && "customId" in x && typeof x.customId === "string" && x.customId) ids.add(x.customId);
      }
    }
  }
  return [...ids];
}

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
    async pinnedCustomIds(channelId) {
      const c = await textOf(channelId);
      const me = rt.client.user?.id;
      // A voice room's chat refuses pins (Discord 50019), so the newest messages are read too.
      const [pins, recent] = await Promise.all([
        c.messages
          .fetchPins()
          .then((p) => p.items.map((x) => x.message))
          .catch(() => []),
        c.messages
          .fetch({ limit: RECENT_MESSAGES })
          .then((m) => [...m.values()])
          .catch(() => []),
      ]);
      return ownCustomIds([...pins, ...recent], me);
    },
    async sendAndPin(channelId, payload) {
      const c = await textOf(channelId);
      const message = await c.send(payload);
      // Best effort: the message is what matters, and a voice room's chat refuses the pin (Discord 50019).
      await c.messages.pin(message.id).catch(() => undefined);
    },
    async send(channelId, payload) {
      const c = await textOf(channelId);
      await c.send(payload);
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

/** The role ids that may enter judge rooms and press the button: Host, Judge and the "Staff" role. */
export function judgeStaffRoleIds(settings: ElementalSettings, staffRoleId: string | null): string[] {
  const ids = [settings.roles.host, settings.roles.judge, staffRoleId].filter((id): id is string => typeof id === "string" && id.length > 0);
  return [...new Set(ids)];
}

/** Whether these roles may press the button. */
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
  return [
    { id: input.guildId, type: "role", allow: NONE, deny: EVERYONE_DENY },
    { id: input.paidRoleId, type: "role", allow: P.ViewChannel, deny: NONE },
    ...staffAndBot(input),
  ];
}

export function judgeRoomOverwrites(input: OverwriteInput): PlannedOverwrite[] {
  return [
    { id: input.guildId, type: "role", allow: NONE, deny: EVERYONE_DENY },
    { id: input.paidRoleId, type: "role", allow: JUDGE_PAID_ALLOW, deny: JUDGE_PAID_DENY },
    ...staffAndBot(input),
  ];
}

export function waitingRoomOverwrites(input: OverwriteInput): PlannedOverwrite[] {
  return [
    { id: input.guildId, type: "role", allow: NONE, deny: EVERYONE_DENY },
    { id: input.paidRoleId, type: "role", allow: WAITING_PAID_ALLOW, deny: WAITING_PAID_DENY },
    ...staffAndBot(input),
  ];
}

export function nextButtonId(waitingId: string): string {
  return cid(NEXT_ACTION, waitingId);
}

function panelPayload(n: number, waitingId: string): MessageCreateOptions {
  return {
    content: JUDGE.panel(n, waitingId),
    components: [
      {
        type: ComponentType.ActionRow,
        components: [{ type: ComponentType.Button, custom_id: nextButtonId(waitingId), label: JUDGE.nextButton, emoji: { name: "▶️" }, style: ButtonStyle.Success }],
      },
    ],
    allowedMentions: { parse: [] },
  };
}

// ---------------------------------------------------------------------------
// Setup: /el judge-rooms
// ---------------------------------------------------------------------------

export interface SetupResult {
  rooms: number;
  created: number;
  fixed: number;
  posted: number;
  staffRole: boolean;
  judgeRole: boolean;
}

export class JudgeSetupError extends Error {
  constructor(readonly text: string) {
    super(text);
    this.name = "JudgeSetupError";
  }
}

/** Builds or repairs the judge rooms. Throws JudgeSetupError with a line for the Host when it can't start. */
export async function setupJudgeRooms(port: JudgeRoomPort, guildId: string, settings: ElementalSettings, rooms: number): Promise<SetupResult> {
  const paidRoleId = settings.roles.paid;
  if (!paidRoleId) throw new JudgeSetupError(JUDGE.noPaidRole);
  const botUserId = port.botUserId();
  if (!botUserId) throw new JudgeSetupError(JUDGE.setupFailed);
  const missing = await port.botMissing(BOT_NEEDS);
  if (missing.length > 0) throw new JudgeSetupError(JUDGE.missingBotPermissions(missing));

  const staffRoleId = await port.roleIdByName(JUDGE.staffRoleName);
  const input: OverwriteInput = { guildId, paidRoleId, staffIds: judgeStaffRoleIds(settings, staffRoleId), botUserId };
  const reason = "Elemental judge rooms (/el judge-rooms)";
  const result: SetupResult = { rooms, created: 0, fixed: 0, posted: 0, staffRole: Boolean(staffRoleId), judgeRole: Boolean(settings.roles.judge) };

  const channels = await port.list();
  let category = channels.find((c) => c.kind === "category" && c.name === JUDGE.categoryName);
  if (category) {
    await port.setOverwrites(category.id, categoryOverwrites(input), reason);
    result.fixed += 1;
  } else {
    category = await port.createCategory({ name: JUDGE.categoryName, overwrites: categoryOverwrites(input), reason });
    result.created += 1;
  }
  const parentId = category.id;

  async function ensureVoice(name: string, overwrites: PlannedOverwrite[]): Promise<string> {
    const found = channels.find((c) => c.kind === "voice" && c.parentId === parentId && c.name === name);
    if (found) {
      await port.setOverwrites(found.id, overwrites, reason);
      result.fixed += 1;
      return found.id;
    }
    const made = await port.createVoice({ name, parentId, overwrites, reason });
    result.created += 1;
    return made.id;
  }

  for (let n = 1; n <= rooms; n += 1) {
    // Waiting room first, so the judge room's button can point at it.
    const waitingId = await ensureVoice(JUDGE.waitingRoomName(n), waitingRoomOverwrites(input));
    const judgeId = await ensureVoice(JUDGE.judgeRoomName(n), judgeRoomOverwrites(input));
    const pinned = await port.pinnedCustomIds(judgeId).catch(() => [] as string[]);
    if (!pinned.includes(nextButtonId(waitingId))) {
      await port.sendAndPin(judgeId, panelPayload(n, waitingId));
      result.posted += 1;
    }
  }
  return result;
}

async function runSetup(i: ChatInputCommandInteraction, ctx: ElCtx): Promise<void> {
  const rooms = i.options.getInteger(OPT_ROOMS) ?? DEFAULT_ROOMS;
  try {
    const result = await setupJudgeRooms(judgePort(ctx.rt, ctx.guildId), ctx.guildId, ctx.settings, rooms);
    await say(i, { content: JUDGE.setupDone(result) });
  } catch (error) {
    if (error instanceof JudgeSetupError) {
      await say(i, { content: error.text });
      return;
    }
    console.error(`[elemental] judge rooms setup failed (${logCode(error)})`);
    await say(i, { content: JUDGE.setupFailed });
  }
}

// ---------------------------------------------------------------------------
// The button: call the next team
// ---------------------------------------------------------------------------

export interface CallNextResult {
  out: number;
  moved: number;
  failed: number;
}

/** Disconnects everyone in the judge room who isn't staff, then moves everyone waiting in. */
export async function callNextTeam(port: JudgeRoomPort, settings: ElementalSettings, staffIds: readonly string[], room: { judgeId: string; waitingId: string; n: number }): Promise<CallNextResult> {
  const inRoom = (await port.voiceMembers(room.judgeId)) ?? [];
  const leaving = inRoom.filter((m) => !staysInJudgeRoom(m.roleIds, settings, staffIds));
  const outs = await Promise.allSettled(leaving.map((m) => port.move(m.id, room.judgeId, null, JUDGE.kickReason(room.n))));

  const waiting = (await port.voiceMembers(room.waitingId)) ?? [];
  const ins = await Promise.allSettled(waiting.map((m) => port.move(m.id, room.waitingId, room.judgeId, JUDGE.moveReason(room.n))));

  const all = [...outs, ...ins];
  for (const r of all) if (r.status === "rejected") console.error(`[elemental] judge room move failed (${logCode(r.reason)})`);
  return {
    out: outs.filter((r) => r.status === "fulfilled" && r.value).length,
    moved: ins.filter((r) => r.status === "fulfilled" && r.value).length,
    failed: all.filter((r) => r.status === "rejected").length,
  };
}

/** Per runtime: judge rooms with a press in flight, and when each was last called. */
const PRESSES = new WeakMap<object, { busy: Set<string>; last: Map<string, number> }>();

function pressState(rt: object) {
  let state = PRESSES.get(rt);
  if (!state) PRESSES.set(rt, (state = { busy: new Set(), last: new Map() }));
  return state;
}

/** The judge room's number, from its name ("⚖️ Judge 3" is 3), else 0. */
function roomNumber(name: string): number {
  const m = /(\d+)\s*$/.exec(name);
  return m ? Number(m[1]) : 0;
}

async function runNext(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  const port = judgePort(ctx.rt, ctx.guildId);
  const staffIds = judgeStaffRoleIds(ctx.settings, await port.roleIdByName(JUDGE.staffRoleName).catch(() => null));
  if (!canCallNext(ctx.memberRoleIds, staffIds)) {
    await notify(i, JUDGE.notAllowed);
    return;
  }
  const waitingId = args[0];
  const judgeId = ctx.channelId;
  const channels = isSnowflake(waitingId) && judgeId ? await port.list() : [];
  const judge = channels.find((c) => c.id === judgeId && c.kind === "voice");
  const waiting = channels.find((c) => c.id === waitingId && c.kind === "voice");
  if (!judge || !waiting) {
    await notify(i, JUDGE.notJudgeRoom);
    return;
  }

  const state = pressState(ctx.rt);
  if (state.busy.has(judge.id)) {
    await notify(i, JUDGE.busy);
    return;
  }
  const last = state.last.get(judge.id);
  const now = Date.now();
  if (last !== undefined && now - last < PRESS_COOLDOWN_MS) {
    await notify(i, JUDGE.cooldown(Math.max(1, Math.ceil((PRESS_COOLDOWN_MS - (now - last)) / 1000))));
    return;
  }
  if ((await port.botMissing(P.MoveMembers)).length > 0) {
    await notify(i, JUDGE.noMovePermission);
    return;
  }

  state.busy.add(judge.id);
  try {
    const result = await callNextTeam(port, ctx.settings, staffIds, { judgeId: judge.id, waitingId: waiting.id, n: roomNumber(judge.name) });
    state.last.set(judge.id, Date.now());
    await port.send(judge.id, { content: JUDGE.pressedBy(ctx.userId, result.out, result.moved), allowedMentions: { parse: [] } }).catch(() => undefined);
    await notify(i, JUDGE.done(result.out, result.moved, result.failed));
  } finally {
    state.busy.delete(judge.id);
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
      options: [{ type: ApplicationCommandOptionType.Integer, name: OPT_ROOMS, description: JUDGE.optRooms, required: false, min_value: 1, max_value: MAX_ROOMS }],
    },
  ],
  // Host only: an empty gate lets the Host alone through.
  commandHandlers: { [`el ${SUB}`]: { ack: "ephemeral", gate: [], run: runSetup } },
  // No gate here: the "Staff" role is not an Elemental role key, so runNext checks Judge, Host and Staff itself.
  actions: { [NEXT_ACTION]: { ack: "ephemeral", run: runNext } },
};
