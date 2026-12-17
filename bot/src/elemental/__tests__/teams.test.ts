/**
 * @jest-environment node
 */
import { randomUUID } from "node:crypto";

import { PermissionFlagsBits, type Client, type MessageCreateOptions } from "discord.js";

import { candidateSlots } from "../../../../lib/elemental/island/sectors";
import { ROOM_MIN_STUDENTS } from "../../../../lib/hackathon/elemental/team-room";
import { ElementalError, type ElementalApi } from "../api";
import {
  BOT_ALLOW,
  CATEGORY_LIMIT,
  ChannelPlanError,
  EVERYONE_DENY,
  MEMBER_ALLOW,
  auditTeamChannels,
  enqueueTeamChannel,
  onTeamLive,
  pickCategory,
  noteCategoryFull,
  MIN_CHANNEL_MEMBERS,
  STAFF_MIN_STUDENTS,
  setChannelPortFactory,
  sweepPendingTeams,
  teamChannelName,
  lockedOverwrites,
  lockedVoiceOverwrites,
  teamOverwrites,
  voiceCategory,
  voiceOverwrites,
  VOICE_EVERYONE_DENY,
  VOICE_MEMBER_ALLOW,
  type ChannelInfo,
  type GuildChannelPort,
  type PlannedOverwrite,
  type TeamJson,
} from "../channels";
import { createEvents, createSettingsCache, normalizeSettings, type ElementalRuntime, type ElementalSettings } from "../context";
import { COPY, teamErrorText } from "../copy/teams";
import { handleElementalInteraction } from "../index";
import { createKeyedQueue } from "../queue";
import { buildRegistry } from "../registry";
import { ELEMENTS, type ElementKey } from "../roles";
import { setMemberRolesPortFactory } from "../staffcheck";
import { ELEMENT_EMOJI, canUsePanel, channelSlug, slotName, teamRoomNames, type NamedTeam } from "../teamRoom";
import { feature as teamroomFeature } from "../features/teamroom";
import { ROOM } from "../copy/teamRoom";
import { openRoomPlan, VOICE_LOCK_DENY, VOICE_STAFF_ALLOW, VOICE_VIEW_ALLOW, VOICE_VIEW_DENY } from "../channels";
import { ACTIONS, clearDrafts, createWindow, feature } from "../features/teams";

// ---------------------------------------------------------------------------
// Fixtures: made-up snowflakes only, no names.
// ---------------------------------------------------------------------------

const GUILD = "100000000000000001";
const BOT = "190000000000000001";
const START_HERE = "400000000000000001";
const ROLE = {
  host: "300000000000000001",
  helper: "300000000000000002",
  mentor: "300000000000000003",
  judge: "300000000000000004",
  safety: "300000000000000005",
  paid: "300000000000000006",
  water: "300000000000000010",
  earth: "300000000000000011",
  air: "300000000000000012",
  fire: "300000000000000013",
  aether: "300000000000000014",
};
const CATS: Record<ElementKey, string[]> = {
  water: ["500000000000000010", "500000000000000011"],
  earth: ["500000000000000020", "500000000000000021"],
  air: ["500000000000000030", "500000000000000031"],
  fire: ["500000000000000040", "500000000000000041", "500000000000000042"],
  aether: ["500000000000000050", "500000000000000051"],
};

const user = (n: number) => `2000000000000${String(n).padStart(5, "0")}`;
const CREATOR = user(1);
const A = user(2);
const B = user(3);
const OUTSIDER = user(99);

function rawSettings(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    guild_id: GUILD,
    edition: "elemental-dryrun",
    edition_kind: "rehearsal",
    roles: ROLE,
    channels: { start_here: START_HERE },
    element_categories: CATS,
    team_create_opens_at: new Date(Date.now() - 3_600_000).toISOString(),
    team_create_closes_at: new Date(Date.now() + 3_600_000).toISOString(),
    ...over,
  };
}

function settingsOf(over: Record<string, unknown> = {}): ElementalSettings {
  return normalizeSettings(rawSettings(over), GUILD)!;
}

// ---------------------------------------------------------------------------
// A fake of the elemental_bot_* functions this feature calls, mirroring E09.
// ---------------------------------------------------------------------------

interface FakeTeam {
  id: string;
  status: TeamJson["status"];
  slot: number | null;
  element: ElementKey;
  name: string;
  channelId: string | null;
  creator: string;
  invites: { id: string; state: string; creator: boolean }[];
  /** SQL's reconcile_at: the team's people changed after its channel was made. */
  reconcileAt?: string | null;
  /** SQL's roster_version (bumped by the members trigger) and the version the bot last applied. */
  rosterVersion?: number;
  appliedVersion?: number | null;
  /** SQL's channel_created_id: the channel the bot itself created for this team. */
  createdChannelId?: string | null;
  /** SQL's discord_voice_channel_id and voice_created_id. */
  voiceId?: string | null;
  createdVoiceId?: string | null;
}

class FakeDb {
  settings: Record<string, unknown> = rawSettings();
  claimed = new Set<string>();
  /** Member rows marked is_staff (/el link with no registration). */
  staffRows = new Set<string>();
  /** Teams that ran /handin (elemental_bot_canvas_target answers kind 'ship'). */
  handedIn = new Set<string>();
  /** Each call's arguments after the guild id, by function. */
  args = new Map<string, unknown[][]>();
  teamOf = new Map<string, string>();
  teams = new Map<string, FakeTeam>();
  posts = new Map<string, string>();
  calls: string[] = [];
  writes: string[] = [];

  claim(...ids: string[]) {
    for (const id of ids) this.claimed.add(id);
  }

  json(t: FakeTeam): TeamJson {
    const live = t.status === "channel_pending" || t.status === "active";
    return {
      team_id: t.id,
      edition: "elemental-dryrun",
      status: t.status,
      slot: t.slot,
      element: t.element,
      project_name: t.name,
      channel_id: t.channelId,
      lit: false,
      member_ids: live ? [...this.teamOf].filter(([, team]) => team === t.id).map(([u]) => u) : [],
      invites: t.invites.map((i) => ({ discord_user_id: i.id, state: i.state, is_creator: i.creator, expires_at: "2026-12-05T00:00:00Z" })),
      reconcile_at: t.reconcileAt ?? null,
      roster_version: t.rosterVersion ?? 0,
      channel_created: Boolean(t.createdChannelId) && t.createdChannelId === t.channelId,
      voice_channel_id: t.voiceId ?? null,
      voice_created: Boolean(t.createdVoiceId) && t.createdVoiceId === t.voiceId,
    };
  }

  /** As the members trigger: someone joined or left a live team. */
  rosterChange(t: FakeTeam, change: () => void) {
    change();
    t.rosterVersion = (t.rosterVersion ?? 0) + 1;
    if (t.status === "active" && t.channelId) t.reconcileAt = new Date().toISOString();
  }

  liveTeam(u: string): FakeTeam | null {
    const t = this.teams.get(this.teamOf.get(u) ?? "");
    return t && (t.status === "channel_pending" || t.status === "active") ? t : null;
  }

  /** Activates like elemental__activate: first free candidate slot, members joined. */
  activate(t: FakeTeam, slots: number[]) {
    const taken = new Set([...this.teams.values()].map((x) => x.slot).filter((s) => s !== null));
    t.slot = slots.find((s) => !taken.has(s)) ?? null;
    if (t.slot === null) throw new ElementalError("island_full");
    t.status = "channel_pending";
    for (const inv of t.invites) if (inv.state === "accepted") this.teamOf.set(inv.id, t.id);
  }

  /** A live team straight into the store (the restart and burst tests). */
  liveTeamFixture(element: ElementKey, members: string[], channelId: string | null = null): FakeTeam {
    const t: FakeTeam = {
      id: randomUUID(),
      status: "pending",
      slot: null,
      element,
      name: `Project ${this.teams.size + 1}`,
      channelId,
      creator: members[0],
      invites: members.map((id, n) => ({ id, state: "accepted", creator: n === 0 })),
    };
    this.teams.set(t.id, t);
    this.claim(...members);
    this.activate(t, candidateSlots(element));
    if (channelId) t.status = "active";
    return t;
  }

  call(fn: string, args: unknown[]): unknown {
    this.calls.push(fn);
    this.args.set(fn, [...(this.args.get(fn) ?? []), args.slice(1)]);
    const [, a1, a2, a3, a4] = args as [string, string, string, unknown, unknown];
    switch (fn) {
      case "elemental_bot_settings_get":
        return this.settings;
      case "elemental_bot_member_get": {
        if (!this.claimed.has(a1)) return null;
        const t = this.liveTeam(a1);
        return { member_id: `m-${a1}`, is_staff: this.staffRows.has(a1), team: t ? this.json(t) : null };
      }
      case "elemental_bot_team_create": {
        this.writes.push(fn);
        const t: FakeTeam = {
          id: randomUUID(),
          status: "pending",
          slot: null,
          element: a3 as ElementKey,
          name: a2,
          channelId: null,
          creator: a1,
          invites: [{ id: a1, state: "accepted", creator: true }, ...(a4 as string[]).map((id) => ({ id, state: "pending", creator: false }))],
        };
        this.teams.set(t.id, t);
        return { ...this.json(t), repeated: false };
      }
      case "elemental_bot_team_accept": {
        this.writes.push(fn);
        const t = this.teams.get(a1);
        if (!t) throw new ElementalError("team_not_found");
        const inv = t.invites.find((i) => i.id === a2);
        if (!inv) throw new ElementalError("invite_not_found");
        if (inv.state === "accepted") return { ...this.json(t), activated: false, joined: false, repeated: true };
        inv.state = "accepted";
        let activated = false;
        let joined = false;
        if (t.status === "pending") {
          this.activate(t, a3 as number[]);
          activated = true;
        } else {
          this.teamOf.set(a2, t.id);
          joined = true;
        }
        return { ...this.json(t), activated, joined, repeated: false };
      }
      case "elemental_bot_team_decline": {
        this.writes.push(fn);
        const inv = this.teams.get(a1)?.invites.find((i) => i.id === a2);
        if (!inv) throw new ElementalError("invite_not_found");
        inv.state = "declined";
        return this.json(this.teams.get(a1)!);
      }
      case "elemental_bot_invites_for":
        // (guild, user): their pending invites to teams that are not archived, newest first.
        return [...this.teams.values()]
          .filter((t) => t.status !== "archived" && t.invites.some((i) => i.id === a1 && !i.creator && i.state === "pending"))
          .reverse()
          .map((t) => ({ team_id: t.id, project_name: t.name, element: t.element, creator_id: t.creator, expires_at: "2026-12-05T00:00:00Z" }));
      case "elemental_bot_team_get": {
        // (guild, team_id, slot, channel_id): the first one given wins, as in SQL.
        const channelId = (args as unknown[])[3] as string | undefined;
        const t = a1
          ? this.teams.get(a1)
          : channelId
            ? [...this.teams.values()].find((x) => x.channelId === channelId || x.voiceId === channelId)
            : undefined;
        return t ? this.json(t) : null;
      }
      case "elemental_bot_team_set_voice": {
        // (guild, team, channel, created), as SQL: only after the text channel, never another team's room.
        this.writes.push(fn);
        const t = this.teams.get(a1)!;
        if (t.status !== "active") throw new ElementalError(t.status === "archived" ? "team_archived" : "team_not_found");
        if ([...this.teams.values()].some((x) => x.channelId === a2 || (x !== t && x.voiceId === a2))) throw new ElementalError("channel_in_use");
        t.voiceId = a2;
        if (a3) t.createdVoiceId = a2;
        return this.json(t);
      }
      case "elemental_bot_team_set_channel": {
        this.writes.push(fn);
        const t = this.teams.get(a1)!;
        if ([...this.teams.values()].some((x) => x !== t && x.channelId === a2)) throw new ElementalError("channel_in_use");
        t.channelId = a2;
        t.status = "active";
        const [version, created] = (args as unknown[]).slice(4, 6) as [number | null | undefined, boolean | undefined];
        if (created) t.createdChannelId = a2;
        const moved = typeof version === "number" && (t.rosterVersion ?? 0) > version;
        if (typeof version === "number") {
          t.appliedVersion = version;
          // As SQL: the roster changed after the bot read it, so the sweep runs it again.
          if (moved) t.reconcileAt ??= new Date().toISOString();
        }
        // As SQL: clear the flag only when the sync read it (or something later) and the roster did not move.
        if (a3 && !moved && t.reconcileAt && Date.parse(String(t.reconcileAt)) <= Date.parse(String(a3))) t.reconcileAt = null;
        return this.json(t);
      }
      case "elemental_bot_team_flag_reconcile": {
        this.writes.push(fn);
        const t = this.teams.get(a1);
        if (!t || t.status !== "active" || !t.channelId) return false;
        t.reconcileAt ??= new Date().toISOString();
        return true;
      }
      case "elemental_bot_post_claim": {
        const key = `${a1}:${a2}`;
        const state = this.posts.get(key);
        if (state === undefined || state === "failed") {
          this.posts.set(key, "claimed");
          return true;
        }
        return false;
      }
      case "elemental_bot_canvas_target": {
        if (this.handedIn.has(a1)) return { kind: "ship", source: "handin" };
        throw new ElementalError("entry_not_found");
      }
      case "elemental_bot_team_set_element": {
        this.writes.push(fn);
        const t = [...this.teams.values()].find((x) => x.slot === (a2 as unknown as number) && (x.status === "active" || x.status === "channel_pending"));
        if (!t) throw new ElementalError("team_not_found");
        const old = { old_slot: t.slot, old_element: t.element };
        if (t.element === a3) return { ...this.json(t), ...old, changed: false };
        const taken = new Set([...this.teams.values()].filter((x) => x !== t).map((x) => x.slot));
        t.element = a3 as ElementKey;
        t.slot = (a4 as number[]).find((n) => !taken.has(n)) ?? null;
        return { ...this.json(t), ...old, changed: true };
      }
      case "elemental_bot_post_mark":
        this.posts.set(`${a1}:${a2}`, a3 as string);
        return true;
      default:
        throw new Error(`unexpected ${fn}`);
    }
  }

  rows(fn: string): unknown[] {
    this.calls.push(fn);
    if (fn === "elemental_bot_staff_ids") return [...this.staffRows].map((id) => ({ discord_user_id: id }));
    if (fn === "elemental_bot_island_state") {
      return [...this.teams.values()].map((t) => ({ team_id: t.id, slot: t.slot, element: t.element, project_name: t.name, status: t.status }));
    }
    if (fn === "elemental_bot_teams_with_rooms") {
      return [...this.teams.values()]
        .filter((t) => t.status === "active" && t.channelId && !t.reconcileAt)
        .map((t) => ({ team_id: t.id, channel_id: t.channelId, voice_channel_id: t.voiceId ?? null, member_ids: this.json(t).member_ids }));
    }
    if (fn !== "elemental_bot_teams_channel_pending") throw new Error(`unexpected ${fn}`);
    return [...this.teams.values()]
      .filter(
        (t) =>
          t.status === "channel_pending" ||
          (t.status === "active" && (Boolean(t.reconcileAt) || (typeof t.appliedVersion === "number" && t.appliedVersion < (t.rosterVersion ?? 0)))),
      )
      .map((t) => ({ team_id: t.id, slot: t.slot, element: t.element, project_name: t.name, member_ids: this.json(t).member_ids }));
  }

  api(): ElementalApi {
    return {
      call: (async (fn: string, ...args: unknown[]) => this.call(fn, args)) as ElementalApi["call"],
      rows: (async (fn: string) => this.rows(fn)) as ElementalApi["rows"],
    };
  }
}

// ---------------------------------------------------------------------------
// A fake Discord server behind the GuildChannelPort.
// ---------------------------------------------------------------------------

interface FakeChannel extends ChannelInfo {
  overwrites: PlannedOverwrite[];
  messages: { id: string; content: string; pinned: boolean; payload: MessageCreateOptions }[];
}

let nextId = BigInt("700000000000000000");
const snow = () => String(++nextId);

class FakeGuild implements GuildChannelPort {
  channels: FakeChannel[] = [];
  creates = 0;
  /** Return an error to throw it from that create call (1-based). */
  failCreate: (n: number) => unknown = () => null;
  /** Runs inside each create call, before the channel exists (a roster change mid-creation). */
  duringCreate: () => void = () => undefined;
  failSend: (n: number) => unknown = () => null;
  sends = 0;

  constructor() {
    for (const id of Object.values(CATS).flat()) this.channels.push({ id, name: `cat-${id.slice(-2)}`, parentId: null, kind: "category", overwrites: [], messages: [] });
    this.channels.push({ id: START_HERE, name: "start-here", parentId: null, kind: "text", overwrites: [], messages: [] });
  }

  botUserId() {
    return BOT;
  }
  async list() {
    return this.channels.map(({ id, name, parentId, kind, topic, overwrites }) => ({
      id,
      name,
      parentId,
      kind,
      ...(kind === "text" && topic !== undefined ? { topic } : {}),
      roleOverwrites: overwrites.filter((o) => o.type === "role").map((o) => o.id),
      connectRoles: overwrites.filter((o) => o.type === "role" && (o.allow & PermissionFlagsBits.Connect) !== BigInt(0)).map((o) => o.id),
      lockedRoles: overwrites.filter((o) => o.type === "role" && (o.deny & PermissionFlagsBits.Connect) !== BigInt(0)).map((o) => o.id),
    }));
  }
  async createText(input: { name: string; topic?: string; parentId: string; overwrites: PlannedOverwrite[] }) {
    this.creates += 1;
    const err = this.failCreate(this.creates);
    if (err) throw err;
    this.duringCreate();
    const ch: FakeChannel = { id: snow(), name: input.name, topic: input.topic ?? null, parentId: input.parentId, kind: "text", overwrites: input.overwrites, messages: [] };
    this.channels.push(ch);
    return { id: ch.id, name: ch.name, parentId: ch.parentId, kind: ch.kind };
  }
  voiceCreates = 0;
  /** Return an error to throw it from that voice room create call (1-based). */
  failVoiceCreate: (n: number) => unknown = () => null;
  /** What botHas answers; null: the port has no botHas at all. */
  voicePermitted: boolean | null = true;
  async createVoice(input: { name: string; parentId: string; overwrites: PlannedOverwrite[] }) {
    this.voiceCreates += 1;
    const err = this.failVoiceCreate(this.voiceCreates);
    if (err) throw err;
    const ch: FakeChannel = { id: snow(), name: input.name, parentId: input.parentId, kind: "voice", overwrites: input.overwrites, messages: [] };
    this.channels.push(ch);
    return { id: ch.id, name: ch.name, parentId: ch.parentId, kind: ch.kind };
  }
  /** What botHas answers for Move Members (the panel's kick). */
  movePermitted = true;
  get botHas() {
    const permitted = this.voicePermitted;
    const move = this.movePermitted;
    return permitted === null ? undefined : async (bits: bigint) => (bits === PermissionFlagsBits.MoveMembers ? move : permitted);
  }
  /** Who is connected to each voice room. */
  connected = new Map<string, string[]>();
  disconnects: string[] = [];
  async voiceMembers(channelId: string) {
    return this.channels.some((c) => c.id === channelId) ? [...(this.connected.get(channelId) ?? [])] : null;
  }
  async disconnect(channelId: string, userId: string) {
    const now = this.connected.get(channelId) ?? [];
    if (!now.includes(userId)) return;
    this.connected.set(channelId, now.filter((id) => id !== userId));
    this.disconnects.push(userId);
  }
  async pinnedByBot(channelId: string) {
    return this.byId(channelId)
      .messages.filter((m) => m.pinned)
      .map((m) => ({
        id: m.id,
        content: m.content,
        customIds: (JSON.parse(JSON.stringify(m.payload.components ?? [])) as { components?: { custom_id?: string }[] }[]).flatMap((r) =>
          (r.components ?? []).map((c) => c.custom_id ?? "").filter(Boolean),
        ),
      }));
  }
  messageEdits = 0;
  async editMessage(channelId: string, messageId: string, payload: { content: string; components: unknown[] }) {
    const msg = this.byId(channelId).messages.find((m) => m.id === messageId)!;
    this.messageEdits += 1;
    msg.content = payload.content;
    msg.payload = { ...msg.payload, content: payload.content, components: payload.components as MessageCreateOptions["components"] };
  }
  edits: { channelId: string; name?: string; topic?: string }[] = [];
  async edit(channelId: string, input: { name?: string; topic?: string; parentId?: string; overwrites?: PlannedOverwrite[] }) {
    const ch = this.byId(channelId);
    this.edits.push({ channelId, name: input.name, topic: input.topic });
    if (input.name !== undefined) ch.name = input.name;
    if (input.topic !== undefined) ch.topic = input.topic;
    if (input.parentId !== undefined) ch.parentId = input.parentId;
    if (input.overwrites) ch.overwrites = input.overwrites;
  }
  async send(channelId: string, payload: MessageCreateOptions) {
    this.sends += 1;
    const err = this.failSend(this.sends);
    if (err) throw err;
    const msg = { id: snow(), content: String(payload.content ?? ""), pinned: false, payload };
    this.byId(channelId).messages.push(msg);
    return { id: msg.id };
  }
  async pin(channelId: string, messageId: string) {
    this.byId(channelId).messages.find((m) => m.id === messageId)!.pinned = true;
  }
  async memberOverwriteIds(channelId: string) {
    const ch = this.channels.find((c) => c.id === channelId);
    return ch ? ch.overwrites.filter((o) => o.type === "member").map((o) => o.id) : null;
  }
  byId(id: string): FakeChannel {
    const ch = this.channels.find((c) => c.id === id);
    if (!ch) throw Object.assign(new Error("Unknown Channel"), { status: 404 });
    return ch;
  }
  teamChannels() {
    return this.channels.filter((c) => c.kind === "text" && c.id !== START_HERE);
  }
  voiceRooms() {
    return this.channels.filter((c) => c.kind === "voice");
  }
}

/** Each person's Discord roles, as the staff check reads them (GET guild member). */
class FakeMembers {
  roles = new Map<string, string[]>();
  /** People not in the server (left, or never joined): Discord's Unknown Member. */
  gone = new Set<string>();
  reads: string[] = [];
  fail = false;
  async read(userId: string): Promise<string[] | null> {
    this.reads.push(userId);
    if (this.fail) throw Object.assign(new Error("Service Unavailable"), { status: 503 });
    if (this.gone.has(userId)) return null;
    return this.roles.get(userId) ?? [ROLE.paid];
  }
}

const rateLimited = (seconds = 0.5) => Object.assign(new Error("429"), { status: 429, rawError: { retry_after: seconds } });

function setup() {
  const db = new FakeDb();
  const guild = new FakeGuild();
  const sleeps: number[] = [];
  const api = db.api();
  const rt: ElementalRuntime = {
    client: {} as Client,
    api,
    env: { guildIds: [GUILD], databaseUrl: "postgresql://stub", cardUrl: null, cardSecret: null },
    settings: createSettingsCache(api),
    queues: {
      channels: createKeyedQueue("channels", { sleep: async (ms) => void sleeps.push(ms), onRetry: () => undefined }),
      canvas: createKeyedQueue("canvas", { sleep: async () => undefined }),
    },
    events: createEvents(),
    connected: () => true,
  };
  setChannelPortFactory(rt, () => guild);
  const members = new FakeMembers();
  setMemberRolesPortFactory(rt, () => ({ roles: (id) => members.read(id) }));
  return { db, guild, rt, sleeps, members };
}

// ---------------------------------------------------------------------------
// A minimal Discord interaction.
// ---------------------------------------------------------------------------

type Kind = "command" | "modal" | "button" | "string" | "users";

function interaction(
  kind: Kind,
  o: { user?: string; customId?: string; values?: string[]; name?: string; bots?: string[]; roles?: string[]; sub?: string; channelId?: string } = {}
) {
  const sent: { how: string; payload: unknown }[] = [];
  const i: Record<string, unknown> = {
    guildId: GUILD,
    channelId: o.channelId ?? START_HERE,
    user: { id: o.user ?? CREATOR },
    member: { roles: o.roles ?? [ROLE.paid] },
    commandName: "team",
    customId: o.customId ?? "el|x",
    deferred: false,
    replied: false,
    values: o.values ?? [],
    users: (o.values ?? []).map((id) => ({ id, bot: (o.bots ?? []).includes(id) })),
    fields: { getTextInputValue: () => o.name ?? "" },
    inGuild: () => true,
    isAutocomplete: () => false,
    isChatInputCommand: () => kind === "command",
    isMessageComponent: () => kind === "button" || kind === "string" || kind === "users",
    isButton: () => kind === "button",
    isStringSelectMenu: () => kind === "string",
    isUserSelectMenu: () => kind === "users",
    isModalSubmit: () => kind === "modal",
    isFromMessage: () => false,
    options: { getSubcommand: () => (kind === "command" ? o.sub ?? "create" : null) },
    deferReply: jest.fn(async () => {
      i.deferred = true;
    }),
    deferUpdate: jest.fn(async () => {
      i.deferred = true;
    }),
    showModal: jest.fn(async (p: unknown) => {
      i.replied = true;
      sent.push({ how: "modal", payload: p });
    }),
    reply: jest.fn(async (p: unknown) => {
      i.replied = true;
      sent.push({ how: "reply", payload: p });
    }),
    editReply: jest.fn(async (p: unknown) => {
      i.replied = true;
      sent.push({ how: "editReply", payload: p });
    }),
    followUp: jest.fn(async (p: unknown) => {
      sent.push({ how: "followUp", payload: p });
    }),
    deleteReply: jest.fn(async () => undefined),
  };
  return { i: i as never, raw: i as Record<string, jest.Mock>, sent };
}

const reg = buildRegistry([feature]);
const text = (p: unknown) => (typeof p === "string" ? p : String((p as { content?: string })?.content ?? ""));

async function run(rt: ElementalRuntime, kind: Kind, o: Parameters<typeof interaction>[1] = {}) {
  const made = interaction(kind, o);
  await handleElementalInteraction(rt, made.i, reg);
  return made;
}

/** Runs the whole create flow up to "send invites". */
async function createTeam(rt: ElementalRuntime, invitees: string[], element: ElementKey = "fire", name = "Water Filter Lab") {
  await run(rt, "modal", { customId: `el|${ACTIONS.name}`, name });
  await run(rt, "string", { customId: `el|${ACTIONS.element}`, values: [element] });
  await run(rt, "users", { customId: `el|${ACTIONS.members}`, values: invitees });
  return run(rt, "button", { customId: `el|${ACTIONS.create}` });
}

interface InviteView {
  how: string;
  content: string;
  mentions: unknown;
  rows: { accept: string; decline: string; labels: string[] }[];
}

/** /team invites as `who`: the private reply and its Accept/Decline rows. */
async function myInvites(rt: ElementalRuntime, who: string, roles?: string[]): Promise<InviteView> {
  const { sent } = await run(rt, "command", { user: who, sub: "invites", ...(roles ? { roles } : {}) });
  const reply = sent.at(-1)!;
  const payload = reply.payload as { content?: string; allowedMentions?: unknown; components?: { components: { custom_id: string; label: string }[] }[] };
  return {
    how: reply.how,
    content: String(payload.content ?? ""),
    mentions: payload.allowedMentions,
    rows: (payload.components ?? []).map((row) => ({
      accept: row.components[0].custom_id,
      decline: row.components[1].custom_id,
      labels: row.components.map((c) => c.label),
    })),
  };
}

beforeEach(() => clearDrafts());

// ---------------------------------------------------------------------------
// Overwrites and names
// ---------------------------------------------------------------------------

describe("team channel overwrites", () => {
  const settings = settingsOf();

  test("pin: the team's own students may pin; staff never get it from the room", () => {
    const ow = teamOverwrites({ guildId: GUILD, settings, memberIds: [A, B], botUserId: BOT, pin: true });
    for (const id of [A, B]) expect(ow.find((o) => o.id === id)!.allow).toBe(MEMBER_ALLOW | PermissionFlagsBits.PinMessages);
    for (const o of ow.filter((x) => x.type === "role")) expect(o.allow & PermissionFlagsBits.PinMessages).toBe(BigInt(0));
    expect(ow.find((o) => o.id === BOT)!.allow).toBe(BOT_ALLOW);
    // Without the bot holding Pin Messages, nobody gets it (granting it would 403 every sync).
    const off = teamOverwrites({ guildId: GUILD, settings, memberIds: [A, B], botUserId: BOT });
    for (const o of off) expect(o.allow & PermissionFlagsBits.PinMessages).toBe(BigInt(0));
  });

  test("deny @everyone; allow members, Host, Helper, Mentor and the bot; never Judge", () => {
    const ow = teamOverwrites({ guildId: GUILD, settings, memberIds: [A, B], botUserId: BOT });
    expect(ow[0]).toEqual({ id: GUILD, type: "role", allow: BigInt(0), deny: EVERYONE_DENY });
    const roles = ow.filter((o) => o.type === "role" && o.id !== GUILD).map((o) => o.id);
    expect(roles).toEqual([ROLE.host, ROLE.helper, ROLE.mentor]);
    expect(ow.map((o) => o.id)).not.toContain(ROLE.judge);
    expect(ow.filter((o) => o.type === "member").map((o) => o.id)).toEqual([A, B, BOT]);
    expect(ow.find((o) => o.id === BOT)!.allow).toBe(BOT_ALLOW);
    for (const o of ow.filter((x) => x.id !== GUILD && x.id !== BOT)) {
      expect(o.allow & PermissionFlagsBits.ViewChannel).toBe(PermissionFlagsBits.ViewChannel);
      expect(o.allow).toBe(MEMBER_ALLOW);
    }
  });

  test("always includes Host and never Judge, whatever the member list (property check)", () => {
    for (let n = 2; n <= 5; n++) {
      const members = Array.from({ length: n }, (_, k) => user(10 + k));
      const ow = teamOverwrites({ guildId: GUILD, settings, memberIds: members, botUserId: BOT });
      expect(ow.some((o) => o.id === ROLE.host && o.type === "role")).toBe(true);
      expect(ow.some((o) => o.id === ROLE.judge)).toBe(false);
      // Staff are only ever roles: no single adult is let in as a person.
      const people = ow.filter((o) => o.type === "member" && o.id !== BOT);
      expect(people.map((o) => o.id)).toEqual(members);
      expect(people.length).toBeGreaterThanOrEqual(2);
    }
  });

  test("never 1 student plus an adult: a lone student gets the room with the bot and no staff role", () => {
    const solo = teamOverwrites({ guildId: GUILD, settings, memberIds: [A], botUserId: BOT });
    expect(solo).toEqual([
      { id: GUILD, type: "role", allow: BigInt(0), deny: EVERYONE_DENY },
      { id: A, type: "member", allow: MEMBER_ALLOW, deny: BigInt(0) },
      { id: BOT, type: "member", allow: BOT_ALLOW, deny: BigInt(0) },
    ]);
    // Role ids, the bot or @everyone passed as a "member" do not count as people: still one student.
    for (const memberIds of [[A, A], [A, ROLE.host], [A, BOT], [A, GUILD]]) {
      expect(teamOverwrites({ guildId: GUILD, settings, memberIds, botUserId: BOT })).toEqual(solo);
    }
    // Nobody: refused.
    expect(() => teamOverwrites({ guildId: GUILD, settings, memberIds: [], botUserId: BOT })).toThrow(ChannelPlanError);
    expect(() => teamOverwrites({ guildId: GUILD, settings, memberIds: [BOT, ROLE.host], botUserId: BOT })).toThrow(/too_few_members/);
    // The second student brings the staff roles.
    expect(teamOverwrites({ guildId: GUILD, settings, memberIds: [A, B], botUserId: BOT }).map((o) => o.id)).toContain(ROLE.host);
  });

  test("no Host role (or Host equal to Judge) refuses instead of a channel without Host", () => {
    const noHost = settingsOf({ roles: { ...ROLE, host: undefined } });
    expect(() => teamOverwrites({ guildId: GUILD, settings: noHost, memberIds: [A, B], botUserId: BOT })).toThrow(/no_host_role/);
    const hostIsJudge = settingsOf({ roles: { ...ROLE, host: ROLE.judge } });
    expect(() => teamOverwrites({ guildId: GUILD, settings: hostIsJudge, memberIds: [A, B], botUserId: BOT })).toThrow(/no_host_role/);
  });

  test("a Helper role misconfigured as the Judge role is left out", () => {
    const s = settingsOf({ roles: { ...ROLE, helper: ROLE.judge } });
    const ow = teamOverwrites({ guildId: GUILD, settings: s, memberIds: [A, B], botUserId: BOT });
    expect(ow.map((o) => o.id)).not.toContain(ROLE.judge);
    expect(ow.map((o) => o.id)).toContain(ROLE.host);
  });

  test("channel name has the form fire-07, element and slot only", () => {
    expect(teamChannelName("fire", 7)).toBe("fire-07");
    expect(teamChannelName("aether", 123)).toBe("aether-123");
    expect(() => teamChannelName("lava" as ElementKey, 7)).toThrow(ChannelPlanError);
    expect(() => teamChannelName("fire", 0)).toThrow(ChannelPlanError);
  });

  test("a full category rolls over to the next; all full refuses", () => {
    const filled = (cat: string, n: number): ChannelInfo[] =>
      Array.from({ length: n }, (_, k) => ({ id: `${cat}-${k}`, name: `fire-${k}`, parentId: cat, kind: "text" as const }));
    expect(pickCategory(settings, "fire", [])).toBe(CATS.fire[0]);
    expect(pickCategory(settings, "fire", filled(CATS.fire[0], CATEGORY_LIMIT - 1))).toBe(CATS.fire[0]);
    expect(pickCategory(settings, "fire", filled(CATS.fire[0], CATEGORY_LIMIT))).toBe(CATS.fire[1]);
    expect(pickCategory(settings, "fire", [...filled(CATS.fire[0], 50), ...filled(CATS.fire[1], 50)])).toBe(CATS.fire[2]);
    expect(() => pickCategory(settings, "fire", CATS.fire.flatMap((c) => filled(c, 50)))).toThrow(/category_full/);
    expect(() => pickCategory(settingsOf({ element_categories: {} }), "fire", [])).toThrow(/no_category/);
  });

  test("all full names the element, and staff get one note per element", async () => {
    const filled = (cat: string, n: number): ChannelInfo[] =>
      Array.from({ length: n }, (_, k) => ({ id: `${cat}-${k}`, name: `fire-${k}`, parentId: cat, kind: "text" as const }));
    let thrown: unknown;
    try {
      pickCategory(settings, "fire", CATS.fire.flatMap((c) => filled(c, 50)));
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toMatchObject({ code: "category_full", element: "fire" });
    // The hackathon home explains the same rule (lib/hackathon/elemental/team-room.ts).
    expect(MIN_CHANNEL_MEMBERS).toBe(ROOM_MIN_STUDENTS);
    expect(STAFF_MIN_STUDENTS).toBe(2);

    const { db, rt: base } = setup();
    const reports = "600000000000000077";
    db.settings = rawSettings({ channels: { start_here: START_HERE, reports } });
    const post = jest.fn(async (_route: string, _options: { body: { content: string; allowed_mentions: unknown } }) => ({ id: "1" }));
    const rt = { ...base, client: { rest: { post } } as unknown as Client };
    expect(await noteCategoryFull(rt, GUILD, "fire")).toBe(true);
    expect(await noteCategoryFull(rt, GUILD, "fire")).toBe(false);
    expect(post).toHaveBeenCalledTimes(1);
    const [route, options] = post.mock.calls[0];
    expect(route).toBe(`/channels/${reports}/messages`);
    expect(options.body.content).toContain(`<@&${ROLE.host}>`);
    expect(options.body.content).toContain("element_category_ids.fire");
    expect(options.body.allowed_mentions).toEqual({ parse: [], roles: [ROLE.host] });
  });
});

// ---------------------------------------------------------------------------
// /team create
// ---------------------------------------------------------------------------

describe("/team create", () => {
  test("the window is [opens_at, closes_at); no opens_at is not open", () => {
    const now = Date.parse("2026-12-04T12:00:00Z");
    expect(createWindow({ teamCreateOpensAt: null, teamCreateClosesAt: null }, now)).toBe("not_yet");
    expect(createWindow({ teamCreateOpensAt: "2026-12-04T13:00:00Z", teamCreateClosesAt: null }, now)).toBe("not_yet");
    expect(createWindow({ teamCreateOpensAt: "2026-12-04T12:00:00Z", teamCreateClosesAt: null }, now)).toBe("open");
    expect(createWindow({ teamCreateOpensAt: "2026-12-04T11:00:00Z", teamCreateClosesAt: "2026-12-04T12:00:00Z" }, now)).toBe("closed");
  });

  test("before opens_at the command is refused and no form opens", async () => {
    const { db, rt } = setup();
    db.settings = rawSettings({ team_create_opens_at: new Date(Date.now() + 60_000).toISOString() });
    const { raw, sent } = await run(rt, "command");
    expect(raw.showModal).not.toHaveBeenCalled();
    expect(text(sent[0].payload)).toBe(COPY.notOpenYet);
    expect(db.writes).toEqual([]);
  });

  test("after closes_at, or with no opens_at, it is refused too", async () => {
    const { db, rt } = setup();
    db.settings = rawSettings({ team_create_closes_at: new Date(Date.now() - 60_000).toISOString() });
    const closed = await run(rt, "command");
    expect(closed.raw.showModal).not.toHaveBeenCalled();
    expect(text(closed.sent[0].payload)).toBe(COPY.closed);

    const fresh = setup();
    fresh.db.settings = rawSettings({ team_create_opens_at: null });
    const unset = await run(fresh.rt, "command");
    expect(unset.raw.showModal).not.toHaveBeenCalled();
  });

  test("an unpaid member is refused before the form", async () => {
    const { rt } = setup();
    const { raw } = await run(rt, "command", { roles: [] });
    expect(raw.showModal).not.toHaveBeenCalled();
  });

  test("open: the command shows the project-name form first, with no defer", async () => {
    const { rt } = setup();
    const { raw, sent } = await run(rt, "command");
    expect(raw.deferReply).not.toHaveBeenCalled();
    expect(raw.showModal).toHaveBeenCalledTimes(1);
    expect((sent[0].payload as { custom_id: string }).custom_id).toBe(`el|${ACTIONS.name}`);
  });

  test("a project name with a contact is refused, names the field, never echoes it, and re-opens the form", async () => {
    const { db, rt } = setup();
    const { sent } = await run(rt, "modal", { customId: `el|${ACTIONS.name}`, name: "call 0812345678" });
    const reply = sent.at(-1)!.payload as { content: string; components: { components: { custom_id: string }[] }[] };
    expect(reply.content).toBe(COPY.namePii);
    expect(reply.content).not.toContain("0812345678");
    expect(reply.components[0].components[0].custom_id).toBe(`el|${ACTIONS.reopen}`);
    // No draft: "send invites" now says start again.
    const go = await run(rt, "button", { customId: `el|${ACTIONS.create}` });
    expect(text(go.sent.at(-1)!.payload)).toBe(COPY.draftGone);
    expect(db.writes).toEqual([]);
  });

  test.each([
    ["a team of 1 (no teammates)", []],
    ["a team of 6 (5 teammates)", [user(2), user(3), user(4), user(5), user(6)]],
  ])("%s is refused with no database write", async (_label, invitees) => {
    const { db, rt, guild } = setup();
    db.claim(CREATOR, ...invitees);
    const { sent } = await createTeam(rt, invitees);
    expect(text(sent.at(-1)!.payload)).toBe(COPY.teamSize);
    expect(db.calls).not.toContain("elemental_bot_team_create");
    expect(db.writes).toEqual([]);
    expect(guild.byId(START_HERE).messages).toHaveLength(0);
  });

  test("picking yourself does not count as a teammate", async () => {
    const { db, rt } = setup();
    db.claim(CREATOR, A);
    const { sent } = await createTeam(rt, [CREATOR]);
    expect(text(sent.at(-1)!.payload)).toBe(COPY.teamSize);
    expect(db.writes).toEqual([]);
  });

  test("an unclaimed invitee is refused with no database write", async () => {
    const { db, rt } = setup();
    db.claim(CREATOR, A);
    const { sent } = await createTeam(rt, [A, B]);
    expect(text(sent.at(-1)!.payload)).toContain(`<@${B}>`);
    expect(db.writes).toEqual([]);
  });

  test("an already-teamed invitee is refused with no database write", async () => {
    const { db, rt } = setup();
    db.liveTeamFixture("water", [user(50), B]);
    db.claim(CREATOR, A);
    const before = db.writes.length;
    const { sent } = await createTeam(rt, [A, B]);
    expect(text(sent.at(-1)!.payload)).toContain(`<@${B}>`);
    expect(db.writes.length).toBe(before);
  });

  test("an unclaimed creator is refused with no database write", async () => {
    const { db, rt } = setup();
    db.claim(A);
    await createTeam(rt, [A]);
    expect(db.writes).toEqual([]);
  });

  test("staff (any staff role) get no team form: Host, Helper, Mentor, Judge, Safety", async () => {
    for (const role of [ROLE.host, ROLE.helper, ROLE.mentor, ROLE.judge, ROLE.safety]) {
      const { db, rt } = setup();
      const { raw, sent } = await run(rt, "command", { roles: [role, ROLE.paid] });
      expect(raw.showModal).not.toHaveBeenCalled();
      expect(text(sent.at(-1)!.payload)).toBe(COPY.staffNoTeam);
      expect(db.writes).toEqual([]);
    }
  });

  test("a staff creator who reaches send invites is refused with no database write", async () => {
    const { db, rt } = setup();
    db.claim(CREATOR, A);
    await run(rt, "modal", { customId: `el|${ACTIONS.name}`, name: "Water Filter Lab" });
    await run(rt, "string", { customId: `el|${ACTIONS.element}`, values: ["fire"] });
    await run(rt, "users", { customId: `el|${ACTIONS.members}`, values: [A] });
    const { sent } = await run(rt, "button", { customId: `el|${ACTIONS.create}`, roles: [ROLE.mentor] });
    expect(text(sent.at(-1)!.payload)).toBe(COPY.staffNoTeam);
    expect(db.calls).not.toContain("elemental_bot_team_create");
    expect(db.writes).toEqual([]);
  });

  test.each([
    ["Judge", ROLE.judge],
    ["Mentor", ROLE.mentor],
    ["Helper", ROLE.helper],
    ["Host", ROLE.host],
    ["Safety", ROLE.safety],
  ])("an invitee holding the %s role is refused, named, with no database write and no invite posted", async (_label, role) => {
    const { db, rt, guild, members } = setup();
    db.claim(CREATOR, A, B);
    members.roles.set(B, [ROLE.paid, role]);
    const { sent } = await createTeam(rt, [A, B]);
    expect(text(sent.at(-1)!.payload)).toContain(`<@${B}>`);
    expect(text(sent.at(-1)!.payload)).toBe(teamErrorText("staff_member", B));
    expect(db.calls).not.toContain("elemental_bot_team_create");
    expect(db.writes).toEqual([]);
    expect(guild.byId(START_HERE).messages).toHaveLength(0);
  });

  test("an invitee recorded as a staff account (is_staff) is refused even without a role", async () => {
    const { db, rt } = setup();
    db.claim(CREATOR, A, B);
    db.staffRows.add(B);
    const { sent } = await createTeam(rt, [A, B]);
    expect(text(sent.at(-1)!.payload)).toBe(teamErrorText("staff_member", B));
    expect(db.writes).toEqual([]);
  });

  test("when roles cannot be read, nothing is created (never an unchecked teammate)", async () => {
    const { db, rt, members } = setup();
    db.claim(CREATOR, A);
    members.fail = true;
    const quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const { sent } = await createTeam(rt, [A]);
    quiet.mockRestore();
    expect(text(sent.at(-1)!.payload)).toBe(teamErrorText("roles_unavailable"));
    expect(db.writes).toEqual([]);
  });

  test("valid: one pending team; nothing posted in any channel; each teammate sees only their own invite, privately", async () => {
    const { db, rt, guild, members } = setup();
    db.claim(CREATOR, A, B, OUTSIDER);
    const { sent } = await createTeam(rt, [A, B]);
    expect(db.writes).toEqual(["elemental_bot_team_create"]);
    const [team] = [...db.teams.values()];
    expect(team.status).toBe("pending");
    expect(team.slot).toBeNull();
    // No student is named in #start-here (or anywhere public): the invite is not posted at all.
    expect(guild.channels.flatMap((c) => c.messages)).toEqual([]);
    for (const who of [A, B]) {
      const view = await myInvites(rt, who);
      expect(view.how).toBe("editReply"); // after an ephemeral defer: only the clicker sees it
      expect(view.mentions).toEqual({ parse: [] });
      expect(view.rows).toEqual([
        {
          accept: `el|${ACTIONS.accept}|${team.id}|${who}|fire`,
          decline: `el|${ACTIONS.decline}|${team.id}|${who}|fire`,
          labels: [COPY.acceptButton, COPY.declineButton],
        },
      ]);
      expect(view.content).toContain(`<@${CREATOR}>`);
      expect(view.content).toContain("Water Filter Lab");
    }
    const outsider = await myInvites(rt, OUTSIDER);
    expect(outsider.rows).toEqual([]);
    expect(outsider.content).toBe(COPY.noInvites);
    expect(text(sent.at(-1)!.payload)).toContain(`<@${A}>`);
    expect(text(sent.at(-1)!.payload)).toContain("/team invites");
    // Every teammate's roles were checked, and SQL is told who is staff (nobody).
    expect(members.reads.sort()).toEqual([A, B].sort());
    expect(db.args.get("elemental_bot_team_create")![0]).toEqual([CREATOR, "Water Filter Lab", "fire", [A, B], []]);
  });
});

// ---------------------------------------------------------------------------
// Accept / Decline
// ---------------------------------------------------------------------------

describe("invite answers", () => {
  async function pendingTeam() {
    const s = setup();
    s.db.claim(CREATOR, A, B);
    await createTeam(s.rt, [A, B]);
    const invites = [(await myInvites(s.rt, A)).rows[0], (await myInvites(s.rt, B)).rows[0]];
    return { ...s, team: [...s.db.teams.values()][0], invites };
  }

  test("a click by a non-invitee does nothing", async () => {
    const { db, rt, invites } = await pendingTeam();
    const writes = db.writes.length;
    for (const who of [OUTSIDER, CREATOR, B]) {
      const { raw, sent } = await run(rt, "button", { user: who, customId: invites[0].accept });
      expect(raw.editReply).not.toHaveBeenCalled();
      expect(sent.map((s) => s.how)).toEqual(["followUp"]);
      expect(text(sent[0].payload)).toBe(COPY.notYours);
    }
    const decline = await run(rt, "button", { user: OUTSIDER, customId: invites[0].decline });
    expect(decline.raw.editReply).not.toHaveBeenCalled();
    expect(db.writes.length).toBe(writes);
    expect(db.calls).not.toContain("elemental_bot_team_accept");
    expect(db.calls).not.toContain("elemental_bot_team_decline");
  });

  test("the invitee's Accept activates the team with sector slots and queues fire-NN with correct overwrites", async () => {
    const { db, rt, guild, team, invites } = await pendingTeam();
    const events: unknown[] = [];
    rt.events.on("team.activated", (p) => void events.push(p));
    const { raw, sent } = await run(rt, "button", { user: A, customId: invites[0].accept });
    await rt.queues.channels.idle();

    expect(team.slot).toBe(candidateSlots("fire")[0]);
    expect(team.status).toBe("active");
    expect(raw.editReply).toHaveBeenCalledWith(expect.objectContaining({ components: [] }));
    expect(text(sent.at(-1)!.payload)).toBe(COPY.activated(team.slot!));
    expect(events).toEqual([{ guildId: GUILD, edition: "elemental-dryrun", teamId: team.id, slot: team.slot, element: "fire" }]);

    const [channel] = guild.teamChannels();
    // Named after the project (Big, 2026-12-04); the plot name stays in the topic.
    expect(channel.name).toBe(channelSlug(team.name));
    expect(CATS.fire).toContain(channel.parentId);
    expect(team.channelId).toBe(channel.id);
    const people = channel.overwrites.filter((o) => o.type === "member" && o.id !== BOT).map((o) => o.id);
    expect(people.sort()).toEqual([CREATOR, A].sort());
    expect(channel.overwrites.map((o) => o.id)).not.toContain(ROLE.judge);

    // Welcome: pinned once, plot number and the three steps; then the pinned control panel.
    expect(channel.messages).toHaveLength(2);
    expect(channel.messages[1]).toMatchObject({ content: ROOM.panel({ voiceOpen: true }), pinned: true });
    expect(channel.messages[0].pinned).toBe(true);
    expect(channel.messages[0].content).toContain(String(team.slot).padStart(2, "0"));
    // Team boards on: the bot links the team's board, so no /canvas link step; one word, "บอร์ด".
    expect(channel.messages[0].content).toContain("ไวท์บอร์ดของทีม");
    expect(channel.messages[0].content).not.toContain("/canvas link");
    expect(channel.messages[0].content).not.toContain("แคนวาส");
    expect(channel.messages[0].content).toContain("/tester");
    expect(channel.messages[0].content).toContain("/checkin");
    expect(channel.messages[0].payload.allowedMentions).toEqual({ parse: [], users: expect.arrayContaining([CREATOR, A]) });

    // The second teammate joins later: their overwrite is added to the same channel.
    await run(rt, "button", { user: B, customId: invites[1].accept });
    await rt.queues.channels.idle();
    expect(guild.teamChannels()).toHaveLength(1);
    expect(channel.overwrites.filter((o) => o.type === "member" && o.id !== BOT)).toHaveLength(3);
    expect(channel.messages).toHaveLength(2);
    // One channel made (with the creation record); the later sync only records the roster it applied.
    expect(guild.creates).toBe(1);
    const setChannel = db.args.get("elemental_bot_team_set_channel")!;
    expect(setChannel.map((a) => a[4])).toEqual([true, false]);
    expect(team.createdChannelId).toBe(channel.id);
  });

  test("an invitee who holds a staff role cannot Accept: refused before SQL, the team stays pending", async () => {
    for (const role of [ROLE.judge, ROLE.mentor, ROLE.helper, ROLE.host, ROLE.safety]) {
      const { db, rt, guild, team, invites } = await pendingTeam();
      const { sent } = await run(rt, "button", { user: A, customId: invites[0].accept, roles: [ROLE.paid, role] });
      await rt.queues.channels.idle();
      expect(text(sent.at(-1)!.payload)).toBe(COPY.staffNoTeam);
      expect(db.calls).not.toContain("elemental_bot_team_accept");
      expect(team.status).toBe("pending");
      expect(team.invites.find((x) => x.id === A)!.state).toBe("pending");
      expect(guild.teamChannels()).toHaveLength(0);
    }
  });

  test("a student's Accept tells SQL the clicker is not staff; SQL's own staff refusal is shown, naming who", async () => {
    const { db, rt, invites } = await pendingTeam();
    await run(rt, "button", { user: A, customId: invites[0].accept });
    expect(db.args.get("elemental_bot_team_accept")![0]).toEqual([expect.any(String), A, candidateSlots("fire"), false]);

    // A member row marked staff after the invite: SQL refuses (el:staff_member).
    const api = rt.api;
    rt.api = {
      ...api,
      call: (async (fn: string, ...args: unknown[]) => {
        if (fn === "elemental_bot_team_accept") throw new ElementalError("staff_member", B);
        return api.call(fn, ...args);
      }) as ElementalApi["call"],
    };
    const made = interaction("button", { user: B, customId: invites[1].accept });
    await handleElementalInteraction(rt, made.i, reg);
    expect(text(made.sent.at(-1)!.payload)).toBe(teamErrorText("staff_member", B));
  });

  test("Decline by the invitee closes their invite only", async () => {
    const { db, rt, team, invites } = await pendingTeam();
    const { raw } = await run(rt, "button", { user: B, customId: invites[1].decline });
    expect(db.writes).toContain("elemental_bot_team_decline");
    expect(team.invites.find((x) => x.id === B)!.state).toBe("declined");
    expect(raw.editReply).toHaveBeenCalledWith(expect.objectContaining({ content: `${COPY.declined}\n${COPY.noInvites}`, components: [] }));
    expect(team.status).toBe("pending");
    expect((await myInvites(rt, B)).rows).toEqual([]);
    expect((await myInvites(rt, A)).rows).toHaveLength(1);
  });

  test("two invites are numbered; declining one keeps the other answerable in the same private message", async () => {
    const { db, rt } = setup();
    const other = user(7);
    db.claim(CREATOR, A, B, other);
    await createTeam(rt, [A, B], "fire", "Water Filter Lab");
    await run(rt, "modal", { user: other, customId: `el|${ACTIONS.name}`, name: "Rain Map" });
    await run(rt, "string", { user: other, customId: `el|${ACTIONS.element}`, values: ["water"] });
    await run(rt, "users", { user: other, customId: `el|${ACTIONS.members}`, values: [A] });
    await run(rt, "button", { user: other, customId: `el|${ACTIONS.create}` });

    const view = await myInvites(rt, A);
    expect(view.rows).toHaveLength(2);
    expect(view.rows.map((r) => r.labels)).toEqual([
      [`${COPY.acceptButton} 1`, `${COPY.declineButton} 1`],
      [`${COPY.acceptButton} 2`, `${COPY.declineButton} 2`],
    ]);
    expect(view.content).toMatch(/1\. .*Rain Map/);
    expect(view.content).toMatch(/2\. .*Water Filter Lab/);

    const { raw } = await run(rt, "button", { user: A, customId: view.rows[0].decline });
    const after = raw.editReply.mock.calls.at(-1)![0] as { content: string; components: { components: { custom_id: string }[] }[] };
    expect(after.content.startsWith(COPY.declined)).toBe(true);
    expect(after.components.map((r) => r.components[0].custom_id)).toEqual([view.rows[1].accept]);
  });

  test("/team invites: staff get no invite list; an unpaid member is refused", async () => {
    for (const role of [ROLE.host, ROLE.helper, ROLE.mentor, ROLE.judge, ROLE.safety]) {
      const { db, rt } = setup();
      db.claim(CREATOR, A);
      await createTeam(rt, [A]);
      const view = await myInvites(rt, A, [ROLE.paid, role]);
      expect(view.content).toBe(COPY.staffNoTeam);
      expect(view.rows).toEqual([]);
    }
    const { rt } = setup();
    const unpaid = await myInvites(rt, A, []);
    expect(unpaid.rows).toEqual([]);
    expect(unpaid.content).not.toBe(COPY.noInvites);
  });

  test("an archived team's invite is closed, not an error", async () => {
    const { rt, team, invites } = await pendingTeam();
    team.status = "archived";
    // SQL raises el:team_archived for it.
    const api = rt.api;
    rt.api = {
      ...api,
      call: (async (fn: string, ...args: unknown[]) => {
        if (fn === "elemental_bot_team_accept") throw new ElementalError("team_archived");
        return api.call(fn, ...args);
      }) as ElementalApi["call"],
    };
    const made = interaction("button", { user: A, customId: invites[0].accept });
    await handleElementalInteraction(rt, made.i, reg);
    expect(made.raw.editReply).toHaveBeenCalledWith(expect.objectContaining({ content: COPY.inviteClosed, components: [] }));
  });
});

// ---------------------------------------------------------------------------
// The channel queue: bursts, 429s, restarts
// ---------------------------------------------------------------------------

describe("channel queue", () => {
  test("100 activations with injected 429s all end with a channel and correct overwrites", async () => {
    const { db, rt, guild, sleeps } = setup();
    // Every third create and every fifth welcome send hits a rate limit first.
    guild.failCreate = (n) => (n % 3 === 0 ? rateLimited(0.75) : null);
    guild.failSend = (n) => (n % 5 === 0 ? rateLimited(1.5) : null);
    const teams: FakeTeam[] = [];
    for (let k = 0; k < 100; k++) {
      const element = ELEMENTS[k % ELEMENTS.length];
      teams.push(db.liveTeamFixture(element, [user(1000 + k * 3), user(1001 + k * 3), user(1002 + k * 3)]));
    }
    const results = await Promise.all(teams.map((t) => onTeamLive(rt, GUILD, "elemental-dryrun", db.json(t))));
    await rt.queues.channels.idle();

    // A 429 on the welcome retries the whole sync, which then finds its channel: "synced".
    expect(results.filter((r) => r !== "created" && r !== "synced")).toEqual([]);
    expect(guild.creates).toBeGreaterThan(100);
    expect(sleeps.length).toBeGreaterThan(0);
    expect(sleeps).toContain(1000); // 0.75 s retry_after + 250 ms pad
    expect(sleeps).toContain(1750);
    const channels = guild.teamChannels();
    expect(channels).toHaveLength(100);
    expect(new Set(channels.map((c) => c.name)).size).toBe(100);
    for (const t of teams) {
      expect(t.status).toBe("active");
      const ch = guild.byId(t.channelId!);
      expect(ch.name).toBe(channelSlug(t.name));
      expect(CATS[t.element]).toContain(ch.parentId);
      expect(ch.overwrites).toEqual(teamOverwrites({ guildId: GUILD, settings: settingsOf(), memberIds: db.json(t).member_ids, botUserId: BOT, pin: true }));
      // The welcome and the control panel.
      expect(ch.messages.filter((m) => m.pinned)).toHaveLength(2);
    }
  });

  test("a full first category rolls over during real creation", async () => {
    const { db, rt, guild } = setup();
    for (let k = 0; k < CATEGORY_LIMIT; k++) guild.channels.push({ id: snow(), name: `x-${k}`, parentId: CATS.fire[0], kind: "text", overwrites: [], messages: [] });
    const t = db.liveTeamFixture("fire", [A, B]);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    expect(guild.byId(t.channelId!).parentId).toBe(CATS.fire[1]);
  });

  test("a restart with channel_pending teams completes them, reusing a channel made before the crash", async () => {
    const { db, rt, guild } = setup();
    const a = db.liveTeamFixture("fire", [user(10), user(11)]);
    const b = db.liveTeamFixture("water", [user(12), user(13), user(14)]);
    const c = db.liveTeamFixture("air", [user(15), user(16)]);
    // b's channel was created, then the bot died before _team_set_channel.
    const orphan: FakeChannel = { id: snow(), name: channelSlug(b.name), parentId: CATS.water[0], kind: "text", overwrites: [], messages: [] };
    guild.channels.push(orphan);
    expect([a, b, c].every((t) => t.status === "channel_pending")).toBe(true);

    // A fresh runtime, as after a restart: the feature's start sweeps pending teams.
    const stop = await feature.start!(rt);
    for (let n = 0; n < 20 && [a, b, c].some((t) => t.status !== "active"); n++) {
      await new Promise((r) => setImmediate(r));
      await rt.queues.channels.idle();
    }
    if (typeof stop === "function") await stop();

    expect([a, b, c].map((t) => t.status)).toEqual(["active", "active", "active"]);
    expect(b.channelId).toBe(orphan.id);
    expect(guild.teamChannels()).toHaveLength(3);
    expect(orphan.overwrites.filter((o) => o.type === "member" && o.id !== BOT)).toHaveLength(3);
    // Nothing left: a second sweep queues nothing.
    expect(await sweepPendingTeams(rt)).toBe(0);
  });

  test("a same-named channel that another team owns is never taken over", async () => {
    const { db, rt, guild } = setup();
    // Another team still holds a channel named fire-NN (say its rename after a re-slot has not run).
    const other = db.liveTeamFixture("water", [user(20), user(21)]);
    const t = db.liveTeamFixture("fire", [A, B]);
    const theirs: FakeChannel = {
      id: snow(),
      name: teamChannelName("fire", t.slot!),
      parentId: CATS.fire[0],
      kind: "text",
      overwrites: [{ id: user(20), type: "member", allow: MEMBER_ALLOW, deny: BigInt(0) }],
      messages: [],
    };
    guild.channels.push(theirs);
    other.channelId = theirs.id;
    other.status = "active";

    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    expect(t.channelId).not.toBe(theirs.id);
    expect(theirs.overwrites.map((o) => o.id)).toEqual([user(20)]);
    const mine = guild.byId(t.channelId!);
    expect(mine.overwrites.filter((o) => o.type === "member" && o.id !== BOT).map((o) => o.id).sort()).toEqual([A, B].sort());
  });

  test("started before login, the first sweep waits for the gateway's ready", async () => {
    const { db, rt } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    const handlers: Record<string, () => void> = {};
    rt.client = { isReady: () => false, once: (name: string, fn: () => void) => void (handlers[name] = fn) } as unknown as Client;
    const stop = await feature.start!(rt);
    await new Promise((r) => setImmediate(r));
    expect(db.calls).not.toContain("elemental_bot_teams_channel_pending");
    handlers.clientReady();
    for (let n = 0; n < 10 && t.status !== "active"; n++) {
      await new Promise((r) => setImmediate(r));
      await rt.queues.channels.idle();
    }
    if (typeof stop === "function") await stop();
    expect(t.status).toBe("active");
  });

  test("a permanent failure leaves the team channel_pending for the next sweep", async () => {
    const { db, rt, guild } = setup();
    guild.failCreate = (n) => (n === 1 ? Object.assign(new Error("Missing Permissions"), { status: 403 }) : null);
    const t = db.liveTeamFixture("earth", [A, B]);
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("failed");
    expect(spy.mock.calls.flat().join(" ")).not.toContain(A);
    spy.mockRestore();
    expect(t.status).toBe("channel_pending");
    expect(await sweepPendingTeams(rt)).toBe(1);
    await rt.queues.channels.idle();
    expect(t.status).toBe("active");
  });

  test("reconcile: a relinked account loses the channel and the new one gets it, through the sweep", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    const channel = guild.byId(t.channelId!);
    const people = () => channel.overwrites.filter((o) => o.type === "member" && o.id !== BOT).map((o) => o.id).sort();
    expect(people()).toEqual([A, B].sort());
    expect(await sweepPendingTeams(rt)).toBe(0);

    // SQL relinked B's seat to a new Discord account and flagged the team (the members trigger).
    const NEW_B = user(30);
    db.teamOf.delete(B);
    db.teamOf.set(NEW_B, t.id);
    t.reconcileAt = "2026-12-04T12:00:00.123456+00:00";
    expect(await sweepPendingTeams(rt)).toBe(1);
    await rt.queues.channels.idle();
    expect(people()).toEqual([A, NEW_B].sort());
    expect(channel.overwrites.map((o) => o.id)).not.toContain(B);
    // The flag the sync read is handed back (as read, never re-parsed) and cleared; no second sweep.
    expect(db.args.get("elemental_bot_team_set_channel")!.at(-1)).toEqual([t.id, channel.id, "2026-12-04T12:00:00.123456+00:00", 0, false]);
    expect(t.reconcileAt).toBeNull();
    expect(await sweepPendingTeams(rt)).toBe(0);
    expect(guild.teamChannels()).toHaveLength(1);
  });

  test("a member holding a staff role gets no member overwrite, even without is_staff", async () => {
    for (const role of [ROLE.judge, ROLE.safety, ROLE.mentor]) {
      const { db, rt, guild, members } = setup();
      const C = user(40);
      members.roles.set(C, [ROLE.paid, role]);
      const t = db.liveTeamFixture("water", [A, B, C]);
      const quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
      expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
      quiet.mockRestore();
      const ids = guild.byId(t.channelId!).overwrites.map((o) => o.id);
      expect(ids).not.toContain(C);
      expect(ids).toEqual(expect.arrayContaining([A, B]));
      expect(ids).not.toContain(ROLE.judge);
      expect(members.reads.sort()).toEqual([A, B, C].sort());
    }
  });

  test("when roles cannot be read, no channel is made or changed (the sweep retries)", async () => {
    const { db, rt, guild, members } = setup();
    members.fail = true;
    const t = db.liveTeamFixture("air", [A, B]);
    const quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("failed");
    quiet.mockRestore();
    expect(guild.teamChannels()).toHaveLength(0);
    expect(t.status).toBe("channel_pending");
  });

  test("an existing channel left with one student keeps it for that student and the bot; staff roles leave (never a 1:1)", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("earth", [A, B]);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    const channel = guild.byId(t.channelId!);
    // B stopped being paid: SQL removed the seat and flagged the team.
    db.teamOf.delete(B);
    t.reconcileAt = "2026-12-05T09:00:00+00:00";
    const quiet = jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await sweepPendingTeams(rt)).toBe(1);
    await rt.queues.channels.idle();
    quiet.mockRestore();
    expect(channel.overwrites.filter((o) => o.type === "member").map((o) => o.id)).toEqual([A, BOT]);
    expect(channel.overwrites).toEqual(teamOverwrites({ guildId: GUILD, settings: settingsOf(), memberIds: [A], botUserId: BOT, pin: true }));
    expect(channel.overwrites.map((o) => o.id)).not.toContain(ROLE.host);
    expect(channel.overwrites.map((o) => o.id)).not.toContain(ROLE.judge);
    expect(t.reconcileAt).toBeNull();
  });

  test("a team with one member gets its room, for that student and the bot only (Big, 2026-12-05)", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    db.teamOf.delete(B);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    const channel = guild.byId(t.channelId!);
    expect(channel.overwrites.filter((o) => o.type === "member").map((o) => o.id)).toEqual([A, BOT]);
    expect(channel.overwrites.map((o) => o.id)).not.toContain(ROLE.host);
  });

  test("a team with no student in the server gets no channel", async () => {
    const { db, rt, guild, members } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    members.gone.add(A);
    members.gone.add(B);
    const spy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("failed");
    spy.mockRestore();
    warn.mockRestore();
    expect(guild.teamChannels()).toHaveLength(0);
  });

  test("an archived or pending team is skipped", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    t.status = "archived";
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("skipped");
    expect(guild.teamChannels()).toHaveLength(0);
  });

  const memberIds = (ch: { overwrites: PlannedOverwrite[] }) => ch.overwrites.filter((o) => o.type === "member" && o.id !== BOT).map((o) => o.id).sort();
  const quietly = async <T,>(work: () => Promise<T>): Promise<T> => {
    const err = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      return await work();
    } finally {
      err.mockRestore();
      warn.mockRestore();
    }
  };

  test("a roster change while the first channel is being made is not lost: the team stays flagged and the sweep adds them", async () => {
    const { db, rt, guild } = setup();
    const C = user(41);
    const t = db.liveTeamFixture("fire", [A, B]);
    // C joins (the members trigger bumps roster_version) after the bot read the team, before set_channel.
    guild.duringCreate = () => db.rosterChange(t, () => db.teamOf.set(C, t.id));
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    guild.duringCreate = () => undefined;
    const channel = guild.byId(t.channelId!);
    expect(memberIds(channel)).toEqual([A, B].sort());
    // set_channel got the version the bot read (0), older than SQL's (1): still flagged.
    expect(db.args.get("elemental_bot_team_set_channel")!.at(-1)!.slice(3)).toEqual([0, true]);
    expect(t.reconcileAt).toBeTruthy();
    expect(await sweepPendingTeams(rt)).toBe(1);
    await rt.queues.channels.idle();
    expect(memberIds(channel)).toEqual([A, B, C].sort());
    expect(t.appliedVersion).toBe(1);
    expect(t.reconcileAt).toBeNull();
    expect(await sweepPendingTeams(rt)).toBe(0);
    expect(guild.creates).toBe(1);
  });

  test("only students in the server who hold Paid count: a room for the one present student, the rest once they are back", async () => {
    const { db, rt, guild, members } = setup();
    const C = user(42);
    const t = db.liveTeamFixture("air", [A, B, C]);
    members.gone.add(B); // left the server
    members.roles.set(C, []); // Paid taken off
    expect(await quietly(() => enqueueTeamChannel(rt, GUILD, t.id))).toBe("created");
    const channel = guild.byId(t.channelId!);
    expect(memberIds(channel)).toEqual([A]);
    expect(channel.overwrites.map((o) => o.id)).not.toContain(ROLE.host);
    members.gone.delete(B);
    expect(await quietly(async () => {
      const n = await auditTeamChannels(rt);
      await rt.queues.channels.idle();
      return n;
    })).toBe(1);
    // A and B count now, so staff come in; C, still without Paid, gets no overwrite.
    expect(memberIds(channel)).toEqual([A, B].sort());
    expect(channel.overwrites.map((o) => o.id)).toContain(ROLE.host);
  });

  test("the audit flags what SQL cannot see (left the server, a staff role, lost Paid) and the sweep fixes the channel", async () => {
    const { db, rt, guild, members } = setup();
    const C = user(43);
    const t = db.liveTeamFixture("water", [A, B, C]);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    const channel = guild.byId(t.channelId!);
    const audit = () =>
      quietly(async () => {
        const n = await auditTeamChannels(rt);
        await rt.queues.channels.idle();
        return n;
      });

    // In step with the server: nothing flagged, nothing written.
    const writes = db.writes.length;
    expect(await audit()).toBe(0);
    expect(db.writes.length).toBe(writes);

    // C left the server: flagged, and the channel drops them.
    members.gone.add(C);
    expect(await audit()).toBe(1);
    expect(db.writes).toContain("elemental_bot_team_flag_reconcile");
    expect(memberIds(channel)).toEqual([A, B].sort());
    expect(t.reconcileAt).toBeNull();

    // B became a Mentor: staff, never a student, so A is the only student: A and the bot, no staff roles.
    members.roles.set(B, [ROLE.paid, ROLE.mentor]);
    expect(await audit()).toBe(1);
    expect(channel.overwrites).toEqual(teamOverwrites({ guildId: GUILD, settings: settingsOf(), memberIds: [A], botUserId: BOT, pin: true }));

    // B is a student again and C is back, but C's Paid was taken off: A and B only.
    members.roles.delete(B);
    members.gone.delete(C);
    members.roles.set(C, []);
    expect(await audit()).toBe(1);
    expect(memberIds(channel)).toEqual([A, B].sort());

    // C gets Paid back: in again; then nothing more to do.
    members.roles.delete(C);
    expect(await audit()).toBe(1);
    expect(memberIds(channel)).toEqual([A, B, C].sort());
    expect(await audit()).toBe(0);
  });

  test("the audit skips a team whose roles cannot be read, and never flags it blind", async () => {
    const { db, rt, members } = setup();
    const t = db.liveTeamFixture("earth", [A, B]);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    members.fail = true;
    expect(await quietly(() => auditTeamChannels(rt))).toBe(0);
    expect(db.writes).not.toContain("elemental_bot_team_flag_reconcile");
    expect(t.reconcileAt ?? null).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Voice rooms: one per live team, next to its text channel
// ---------------------------------------------------------------------------

describe("team voice room overwrites", () => {
  const settings = settingsOf();
  const P = PermissionFlagsBits;

  test("deny @everyone View and Connect; the students talk; Host, Helper, Mentor may join; never Judge", () => {
    const ow = voiceOverwrites({ guildId: GUILD, settings, memberIds: [A, B], botUserId: BOT });
    expect(ow[0]).toEqual({ id: GUILD, type: "role", allow: BigInt(0), deny: VOICE_EVERYONE_DENY });
    expect(VOICE_EVERYONE_DENY).toBe(P.ViewChannel | P.Connect);
    const staff = ow.filter((o) => o.type === "role" && o.id !== GUILD);
    expect(staff.map((o) => o.id)).toEqual([ROLE.host, ROLE.helper, ROLE.mentor]);
    for (const o of staff) expect(o).toEqual({ id: o.id, type: "role", allow: VOICE_MEMBER_ALLOW, deny: BigInt(0) });
    expect(ow.map((o) => o.id)).not.toContain(ROLE.judge);
    const members = ow.filter((o) => o.type === "member" && o.id !== BOT);
    expect(members.map((o) => o.id)).toEqual([A, B]);
    for (const o of members) {
      expect(o.allow).toBe(P.ViewChannel | P.Connect | P.Speak | P.UseVAD | P.ReadMessageHistory | P.SendMessages);
      expect(o.deny).toBe(BigInt(0));
    }
    expect(ow.find((o) => o.id === BOT)).toEqual({ id: BOT, type: "member", allow: BOT_ALLOW | P.Connect, deny: BigInt(0) });
  });

  test("only Host, Helper and Mentor roles may connect besides the team, whatever the team (property check)", () => {
    for (let n = 0; n <= 5; n++) {
      const members = Array.from({ length: n }, (_, k) => user(10 + k));
      const ow = voiceOverwrites({ guildId: GUILD, settings, memberIds: members, botUserId: BOT });
      const connecting = ow.filter((x) => x.type === "role" && (x.allow & P.Connect) !== BigInt(0)).map((o) => o.id);
      expect(connecting).toEqual([ROLE.host, ROLE.helper, ROLE.mentor]);
      // Staff are only ever roles; people are only ever the team's students.
      const people = ow.filter((o) => o.type === "member" && o.id !== BOT).map((o) => o.id);
      expect(people).toEqual(n >= 1 ? members : []);
    }
  });

  test("no students: no member but the bot (staff may still join); one student may connect alone", () => {
    for (const memberIds of [[], [BOT], [ROLE.host], [BOT, GUILD]]) {
      const ow = voiceOverwrites({ guildId: GUILD, settings, memberIds, botUserId: BOT });
      expect(ow.filter((o) => o.type === "member").map((o) => o.id)).toEqual([BOT]);
      expect(ow).toEqual(lockedVoiceOverwrites(GUILD, settings, BOT));
    }
    for (const memberIds of [[A], [A, A], [A, ROLE.host], [A, BOT]]) {
      const ow = voiceOverwrites({ guildId: GUILD, settings, memberIds, botUserId: BOT });
      expect(ow.filter((o) => o.type === "member").map((o) => o.id)).toEqual([A, BOT]);
    }
  });

  test("no Host role refuses (as the text channel does); a Helper set to the Judge role is left out", () => {
    expect(() => voiceOverwrites({ guildId: GUILD, settings: settingsOf({ roles: { ...ROLE, host: undefined } }), memberIds: [A, B], botUserId: BOT })).toThrow(
      /no_host_role/,
    );
    const ow = voiceOverwrites({ guildId: GUILD, settings: settingsOf({ roles: { ...ROLE, helper: ROLE.judge } }), memberIds: [A, B], botUserId: BOT });
    expect(ow.map((o) => o.id)).not.toContain(ROLE.judge);
  });

  test("a new team's text channel goes where its voice room fits too, else where the text channel fits", () => {
    const filled = (cat: string, n: number): ChannelInfo[] =>
      Array.from({ length: n }, (_, k) => ({ id: `${cat}-${k}`, name: `fire-${k}`, parentId: cat, kind: "text" as const }));
    expect(pickCategory(settings, "fire", filled(CATS.fire[0], CATEGORY_LIMIT - 1), 2)).toBe(CATS.fire[1]);
    expect(pickCategory(settings, "fire", filled(CATS.fire[0], CATEGORY_LIMIT - 2), 2)).toBe(CATS.fire[0]);
    const allButOne = [...filled(CATS.fire[0], 49), ...filled(CATS.fire[1], 50), ...filled(CATS.fire[2], 50)];
    expect(pickCategory(settings, "fire", allButOne, 2)).toBe(CATS.fire[0]);
  });

  test("the voice room sits in its text channel's category while that has room", () => {
    const text: ChannelInfo = { id: "t", name: "fire-07", parentId: CATS.fire[0], kind: "text" };
    expect(voiceCategory(settings, "fire", [text], CATS.fire[0])).toBe(CATS.fire[0]);
    const full = Array.from({ length: CATEGORY_LIMIT }, (_, k): ChannelInfo => ({ id: `x${k}`, name: `x${k}`, parentId: CATS.fire[0], kind: "text" }));
    expect(voiceCategory(settings, "fire", full, CATS.fire[0])).toBe(CATS.fire[1]);
    // Already in the text channel's (full) category: it stays.
    const room: ChannelInfo = { id: "x0", name: "fire-07", parentId: CATS.fire[0], kind: "voice" };
    expect(voiceCategory(settings, "fire", full, CATS.fire[0], room)).toBe(CATS.fire[0]);
  });
});

describe("team voice rooms in the channel sync", () => {
  const quietly = async <T,>(work: () => Promise<T>): Promise<T> => {
    const err = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      return await work();
    } finally {
      err.mockRestore();
      warn.mockRestore();
    }
  };
  const memberIds = (ch: { overwrites: PlannedOverwrite[] }) => ch.overwrites.filter((o) => o.type === "member" && o.id !== BOT).map((o) => o.id).sort();
  const settled = async (rt: ElementalRuntime, work: () => Promise<number>) =>
    quietly(async () => {
      const n = await work();
      await rt.queues.channels.idle();
      return n;
    });

  test("a new team gets its voice room next to its channel: same name, same category, stored with its creation record", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    const text = guild.byId(t.channelId!);
    const voice = guild.byId(t.voiceId!);
    expect(voice.kind).toBe("voice");
    // The voice room carries the element's emoji and the project name as typed; the text channel its slug.
    expect(voice.name).toBe(`${ELEMENT_EMOJI.fire} ${t.name}`);
    expect(channelSlug(voice.name)).toBe(text.name);
    expect(voice.parentId).toBe(text.parentId);
    // Unlocked from the start (Big, 2026-12-06): every Paid student may connect.
    expect(voice.overwrites).toEqual(voiceOverwrites({ guildId: GUILD, settings: settingsOf(), memberIds: [A, B], botUserId: BOT, open: openRoomPlan(settingsOf(), { hide: [] }) }));
    expect(t.createdVoiceId).toBe(voice.id);
    expect(db.args.get("elemental_bot_team_set_voice")).toEqual([[t.id, voice.id, true]]);
    // The welcome goes in the text channel only.
    expect(voice.messages).toEqual([]);

    // Again: nothing new, the same room, nothing stored again.
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("synced");
    expect(guild.voiceRooms()).toHaveLength(1);
    expect(guild.voiceCreates).toBe(1);
    expect(db.args.get("elemental_bot_team_set_voice")).toHaveLength(1);
  });

  test("a teammate joining or leaving changes both rooms in the same sync", async () => {
    const { db, rt, guild } = setup();
    const C = user(50);
    const t = db.liveTeamFixture("water", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    db.rosterChange(t, () => db.teamOf.set(C, t.id));
    expect(await settled(rt, () => sweepPendingTeams(rt))).toBe(1);
    expect(memberIds(guild.byId(t.channelId!))).toEqual([A, B, C].sort());
    expect(memberIds(guild.byId(t.voiceId!))).toEqual([A, B, C].sort());
    db.rosterChange(t, () => db.teamOf.delete(C));
    expect(await settled(rt, () => sweepPendingTeams(rt))).toBe(1);
    expect(memberIds(guild.byId(t.voiceId!))).toEqual([A, B].sort());
  });

  test("left with one student, the voice room is that student's; staff still only see it", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("earth", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    db.rosterChange(t, () => db.teamOf.delete(B));
    expect(await settled(rt, () => sweepPendingTeams(rt))).toBe(1);
    const voice = guild.byId(t.voiceId!);
    expect(voice.overwrites).toEqual(voiceOverwrites({ guildId: GUILD, settings: settingsOf(), memberIds: [A], botUserId: BOT, open: openRoomPlan(settingsOf(), { hide: [] }) }));
    // One student: other teams see the room but cannot connect.
    expect(voice.overwrites).toContainEqual({ id: ROLE.paid, type: "role", allow: VOICE_VIEW_ALLOW, deny: VOICE_VIEW_DENY });
    expect(voice.overwrites.filter((o) => o.type === "member").map((o) => o.id)).toEqual([A, BOT]);
  });

  test("an element change renames and moves the voice room with the channel", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const voiceId = t.voiceId;
    t.element = "water";
    t.slot = candidateSlots("water")[0];
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("synced");
    const voice = guild.byId(t.voiceId!);
    expect(voice.id).toBe(voiceId);
    // The new element's emoji replaces the old one.
    expect(voice.name).toBe(`${ELEMENT_EMOJI.water} ${t.name}`);
    expect(voice.parentId).toBe(guild.byId(t.channelId!).parentId);
    expect(CATS.water).toContain(voice.parentId);
  });

  test("a voice room made before a crash is reused; one another team owns never is", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("air", [A, B]);
    const name = `${ELEMENT_EMOJI.air} ${t.name}`;
    const orphan: FakeChannel = { id: snow(), name, parentId: CATS.air[0], kind: "voice", overwrites: [], messages: [] };
    guild.channels.push(orphan);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    expect(t.voiceId).toBe(orphan.id);
    expect(t.createdVoiceId ?? null).toBeNull();
    expect(memberIds(orphan)).toEqual([A, B].sort());

    const { db: db2, rt: rt2, guild: guild2 } = setup();
    const other = db2.liveTeamFixture("water", [user(20), user(21)]);
    const mine = db2.liveTeamFixture("air", [A, B]);
    const theirs: FakeChannel = { id: snow(), name: `${ELEMENT_EMOJI.air} ${mine.name}`, parentId: CATS.air[0], kind: "voice", overwrites: [], messages: [] };
    guild2.channels.push(theirs);
    other.voiceId = theirs.id;
    expect(await enqueueTeamChannel(rt2, GUILD, mine.id)).toBe("created");
    expect(mine.voiceId).not.toBe(theirs.id);
    expect(theirs.overwrites).toEqual([]);
  });

  test("a deleted voice room is made again by the next sync", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("aether", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const gone = t.voiceId!;
    guild.channels = guild.channels.filter((c) => c.id !== gone);
    expect(await settled(rt, () => auditTeamChannels(rt))).toBe(1);
    expect(t.voiceId).not.toBe(gone);
    expect(guild.byId(t.voiceId!).kind).toBe("voice");
  });

  test("the audit backfills teams from before voice rooms, and fixes a room out of step", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    guild.voicePermitted = false;
    await quietly(() => enqueueTeamChannel(rt, GUILD, t.id));
    expect(t.voiceId ?? null).toBeNull();
    // Without the voice permissions the audit leaves voice out: nothing flagged.
    expect(await settled(rt, () => auditTeamChannels(rt))).toBe(0);
    guild.voicePermitted = true;
    expect(await settled(rt, () => auditTeamChannels(rt))).toBe(1);
    const voice = guild.byId(t.voiceId!);
    expect(memberIds(voice)).toEqual([A, B].sort());
    expect(await settled(rt, () => auditTeamChannels(rt))).toBe(0);

    // Someone put a stranger in the room by hand: flagged and set back.
    voice.overwrites = [...voice.overwrites, { id: user(77), type: "member", allow: VOICE_MEMBER_ALLOW, deny: BigInt(0) }];
    expect(await settled(rt, () => auditTeamChannels(rt))).toBe(1);
    expect(memberIds(voice)).toEqual([A, B].sort());
  });

  test("without the voice permissions no room is made and the text channel is unaffected", async () => {
    const { db, rt, guild } = setup();
    guild.voicePermitted = false;
    const t = db.liveTeamFixture("fire", [A, B]);
    const err = jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    expect(err.mock.calls.flat().join(" ")).toMatch(/voice rooms skipped/);
    err.mockRestore();
    expect(guild.voiceRooms()).toHaveLength(0);
    expect(guild.teamChannels()).toHaveLength(1);
  });

  test("a 429 on the voice room retries the whole sync and ends with one of each", async () => {
    const { db, rt, guild, sleeps } = setup();
    guild.failVoiceCreate = (n) => (n === 1 ? rateLimited(0.5) : null);
    const t = db.liveTeamFixture("water", [A, B]);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("synced");
    expect(sleeps).toContain(750);
    expect(guild.teamChannels()).toHaveLength(1);
    expect(guild.voiceRooms()).toHaveLength(1);
    // One welcome and one control panel.
    expect(guild.byId(t.channelId!).messages.filter((m) => m.pinned)).toHaveLength(2);
  });

  test("no category room for the voice room: the text channel stands, the failure is logged by code", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("earth", [A, B]);
    for (const cat of CATS.earth) {
      for (let k = 0; k < CATEGORY_LIMIT - (cat === CATS.earth[0] ? 1 : 0); k++) {
        guild.channels.push({ id: snow(), name: `x-${k}`, parentId: cat, kind: "text", overwrites: [], messages: [] });
      }
    }
    const err = jest.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await enqueueTeamChannel(rt, GUILD, t.id)).toBe("created");
    expect(err.mock.calls.flat().join(" ")).toMatch(/voice room not made \(category_full\)/);
    expect(err.mock.calls.flat().join(" ")).not.toContain(A);
    err.mockRestore();
    expect(t.status).toBe("active");
    expect(guild.voiceRooms()).toHaveLength(0);
  });

  test("100 teams at once: every one ends with a text channel and a voice room of the same name", async () => {
    const { db, rt, guild } = setup();
    guild.failVoiceCreate = (n) => (n % 4 === 0 ? rateLimited(0.25) : null);
    const teams = Array.from({ length: 100 }, (_, k) => db.liveTeamFixture(ELEMENTS[k % ELEMENTS.length], [user(3000 + k * 2), user(3001 + k * 2)]));
    await Promise.all(teams.map((t) => onTeamLive(rt, GUILD, "elemental-dryrun", db.json(t))));
    await rt.queues.channels.idle();
    expect(guild.voiceRooms()).toHaveLength(100);
    for (const t of teams) {
      const text = guild.byId(t.channelId!);
      const voice = guild.byId(t.voiceId!);
      expect(channelSlug(voice.name)).toBe(text.name);
      expect(voice.parentId).toBe(text.parentId);
      expect(memberIds(voice)).toEqual(memberIds(text));
    }
  });
});

// ---------------------------------------------------------------------------
// Team rooms (Big, 2026-12-04): rooms named after the project, the pinned
// panel's voice lock, kick and optional element picker. The text channel is
// always private (Big, 2026-12-06): only the voice room opens.
// ---------------------------------------------------------------------------

describe("team room names", () => {
  const memberIds = (ch: { overwrites: PlannedOverwrite[] }) => ch.overwrites.filter((o) => o.type === "member" && o.id !== BOT).map((o) => o.id).sort();
  const named = (team_id: string, slot: number, project_name: string, element: ElementKey = "fire"): NamedTeam => ({ team_id, slot, element, project_name });

  test("a Discord-safe slug: lowercased, Thai kept, anything else one dash", () => {
    expect(channelSlug("Rain Catcher")).toBe("rain-catcher");
    expect(channelSlug("  A/B  test!! ")).toBe("a-b-test");
    expect(channelSlug("ระบบ น้ำสะอาด 2")).toBe("ระบบ-น้ำสะอาด-2");
    expect(channelSlug("🔥🔥🔥")).toBe("");
  });

  test("text is the slug, voice the element emoji and the name as typed, the plot name in the topic", () => {
    const names = teamRoomNames(named("a", 7, "Rain  Catcher"), []);
    expect(names).toEqual({ text: "rain-catcher", voice: "🔥 Rain Catcher", topic: ROOM.topic(7, "fire", "fire-07") });
  });

  test("each element's voice room starts with its own emoji; another element renames the room", () => {
    const voices = ELEMENTS.map((element) => teamRoomNames(named("a", 7, "Rain Catcher", element), []).voice);
    expect(voices).toEqual(ELEMENTS.map((element) => `${ELEMENT_EMOJI[element]} Rain Catcher`));
    expect(new Set(Object.values(ELEMENT_EMOJI)).size).toBe(ELEMENTS.length);
    // One code point each: no variation selector for Discord to drop, so the audit never loops on a rename.
    for (const emoji of Object.values(ELEMENT_EMOJI)) expect([...emoji]).toHaveLength(1);
  });

  test("duplicate names: every team sharing the slug gets its plot as a suffix, whoever synced first", () => {
    const a = named("a", 3, "Rocket");
    const b = named("b", 12, "rocket!", "water");
    const c = named("c", 20, "Other");
    expect(teamRoomNames(a, [a, b, c])).toMatchObject({ text: "rocket-03", voice: "🔥 Rocket (03)" });
    expect(teamRoomNames(b, [a, b, c])).toMatchObject({ text: "rocket-12", voice: "💧 rocket! (12)" });
    expect(teamRoomNames(c, [a, b, c]).text).toBe("other");
    // A name equal to another team's suffixed name is suffixed too; a server channel's name is never taken.
    expect(teamRoomNames(named("d", 9, "rocket-03"), [a, b, named("d", 9, "rocket-03")]).text).toBe("rocket-03-09");
    expect(teamRoomNames(named("e", 4, "Start Here"), [], new Set(["start-here"])).text).toBe("start-here-04");
  });

  test("a name with nothing left after the slug falls back to the plot name", () => {
    expect(teamRoomNames(named("a", 7, "🔥🔥🔥"), [])).toMatchObject({ text: slotName("fire", 7), voice: "🔥 🔥🔥🔥" });
  });

  test("a rename: the audit flags the team and the sync renames both rooms; a clash gets suffixes", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    const u = db.liveTeamFixture("water", [user(40), user(41)]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    await enqueueTeamChannel(rt, GUILD, u.id);
    expect(guild.byId(t.channelId!).name).toBe(channelSlug(t.name));
    expect(guild.byId(t.channelId!).topic).toBe(ROOM.topic(t.slot!, "fire", teamChannelName("fire", t.slot!)));
    expect(await auditTeamChannels(rt, () => guild)).toBe(0);

    t.name = "Soil Sensor"; // as elemental_bot_team_rename (or the web) would
    expect(await auditTeamChannels(rt, () => guild)).toBe(1);
    await rt.queues.channels.idle();
    expect(guild.byId(t.channelId!).name).toBe("soil-sensor");
    expect(guild.byId(t.voiceId!).name).toBe(`${ELEMENT_EMOJI.fire} Soil Sensor`);
    expect(memberIds(guild.byId(t.channelId!))).toEqual([A, B].sort());

    u.name = "soil sensor!";
    expect(await auditTeamChannels(rt, () => guild)).toBe(2);
    await rt.queues.channels.idle();
    expect(guild.byId(t.channelId!).name).toBe(`soil-sensor-${String(t.slot).padStart(2, "0")}`);
    expect(guild.byId(u.channelId!).name).toBe(`soil-sensor-${String(u.slot).padStart(2, "0")}`);
    // In step again: nothing more to do, and no further renames.
    const edits = guild.edits.length;
    expect(await auditTeamChannels(rt, () => guild)).toBe(0);
    expect(guild.edits.length).toBe(edits);
  });
});

describe("team room Open overwrite plan (voice only)", () => {
  const settings = () => settingsOf();
  const JUDGE_PAID = user(90);
  const MENTOR_PAID = user(91);
  const guards = { hide: [JUDGE_PAID] };

  test("the text channel never opens: an Open plan passed in is ignored", () => {
    const s = settings();
    const priv = teamOverwrites({ guildId: GUILD, settings: s, memberIds: [A, B], botUserId: BOT });
    const asked = teamOverwrites({ guildId: GUILD, settings: s, memberIds: [A, B], botUserId: BOT, open: openRoomPlan(s, guards) } as Parameters<typeof teamOverwrites>[0]);
    expect(asked).toEqual(priv);
    expect(priv.map((o) => o.id)).not.toContain(ROLE.paid);
    expect(priv.map((o) => o.id)).not.toContain(ROLE.judge);
  });

  test("Open voice: Paid students may connect; Host, Helper and Mentor may join either way; Judges never", () => {
    const s = settings();
    const priv = voiceOverwrites({ guildId: GUILD, settings: s, memberIds: [A, B], botUserId: BOT });
    const open = voiceOverwrites({ guildId: GUILD, settings: s, memberIds: [A, B], botUserId: BOT, open: openRoomPlan(s, guards) });
    for (const role of [ROLE.host, ROLE.helper, ROLE.mentor]) {
      expect(open).toContainEqual({ id: role, type: "role", allow: VOICE_STAFF_ALLOW, deny: BigInt(0) });
      expect(priv).toContainEqual({ id: role, type: "role", allow: VOICE_STAFF_ALLOW, deny: BigInt(0) });
    }
    expect(open).toContainEqual({ id: ROLE.paid, type: "role", allow: VOICE_MEMBER_ALLOW, deny: BigInt(0) });
    expect(open.map((o) => o.id)).not.toContain(ROLE.judge);
    expect(open).toContainEqual({ id: JUDGE_PAID, type: "member", allow: BigInt(0), deny: VOICE_EVERYONE_DENY });
    expect(open.map((o) => o.id)).not.toContain(MENTOR_PAID);
    // Locked: every Paid student still sees it, none may connect or post in its chat.
    const locked = voiceOverwrites({ guildId: GUILD, settings: s, memberIds: [A, B], botUserId: BOT, open: { ...openRoomPlan(s, guards), locked: true } });
    expect(locked).toContainEqual({ id: ROLE.paid, type: "role", allow: VOICE_VIEW_ALLOW, deny: VOICE_VIEW_DENY | VOICE_LOCK_DENY });
    expect(locked).toContainEqual({ id: JUDGE_PAID, type: "member", allow: BigInt(0), deny: VOICE_EVERYONE_DENY });
    // One student: seen, never joinable by other teams, and no staff role in the text room.
    const alone = voiceOverwrites({ guildId: GUILD, settings: s, memberIds: [A], botUserId: BOT, open: openRoomPlan(s, guards) });
    expect(alone).toContainEqual({ id: ROLE.paid, type: "role", allow: VOICE_VIEW_ALLOW, deny: VOICE_VIEW_DENY });
    // No student: nobody else sees it.
    const empty = voiceOverwrites({ guildId: GUILD, settings: s, memberIds: [], botUserId: BOT, open: openRoomPlan(s, guards) });
    expect(empty.map((o) => o.id)).not.toContain(ROLE.paid);
    const aloneText = teamOverwrites({ guildId: GUILD, settings: s, memberIds: [A], botUserId: BOT });
    expect(aloneText.map((o) => o.id)).not.toContain(ROLE.paid);
    expect(aloneText.map((o) => o.id)).not.toContain(ROLE.host);
  });

  test("Open is refused when the Paid role is unset or is a staff role", () => {
    const none = settingsOf({ roles: { ...ROLE, paid: undefined } });
    expect(() => openRoomPlan(none, guards)).toThrow(/no_paid_role/);
    const paidIsHost = settingsOf({ roles: { ...ROLE, paid: ROLE.host } });
    expect(() => openRoomPlan(paidIsHost, guards)).toThrow(/no_paid_role/);
  });
});

describe("team room panel", () => {
  const reg2 = buildRegistry([feature, teamroomFeature]);
  async function press(rt: ElementalRuntime, o: Parameters<typeof interaction>[1], kind: Kind = "button") {
    const made = interaction(kind, o);
    await handleElementalInteraction(rt, made.i, reg2);
    return made;
  }
  const last = (sent: { payload: unknown }[]) => text(sent.at(-1)!.payload);

  test("only the team's members, Host and Safety may press it", () => {
    const s = settingsOf();
    const team = { member_ids: [A, B] };
    expect(canUsePanel({ userId: A, memberRoleIds: [ROLE.paid], settings: s }, team)).toBe(true);
    expect(canUsePanel({ userId: user(50), memberRoleIds: [ROLE.paid], settings: s }, team)).toBe(false);
    expect(canUsePanel({ userId: user(51), memberRoleIds: [ROLE.host], settings: s }, team)).toBe(true);
    expect(canUsePanel({ userId: user(52), memberRoleIds: [ROLE.safety], settings: s }, team)).toBe(true);
    expect(canUsePanel({ userId: user(53), memberRoleIds: [ROLE.mentor], settings: s }, team)).toBe(false);
    expect(canUsePanel({ userId: user(54), memberRoleIds: [ROLE.judge, ROLE.paid], settings: s }, team)).toBe(false);
    // A staff role holder on the roster is still staff.
    expect(canUsePanel({ userId: A, memberRoleIds: [ROLE.judge, ROLE.paid], settings: s }, team)).toBe(false);
  });

  test("the sync pins one panel per team room, voice unlocked to start", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const pinned = guild.byId(t.channelId!).messages.filter((m) => m.pinned);
    const panels = pinned.filter((m) => m.content === ROOM.panel({ voiceOpen: true }));
    expect(panels).toHaveLength(1);
    expect(JSON.stringify(panels[0].payload.components)).not.toContain("el|trtoggle");
  });

  test("the old text Open button keeps the text channel private and redraws the panel", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const room = () => guild.byId(t.channelId!);

    const outsider = await press(rt, { user: user(60), customId: "el|trtoggle", channelId: t.channelId! });
    expect(last(outsider.sent)).toBe(ROOM.notYourTeam);

    const pressed = await press(rt, { user: A, customId: "el|trtoggle", channelId: t.channelId! });
    expect(last(pressed.sent)).toBe(ROOM.textAlwaysPrivate);
    expect(pressed.sent.some((m) => m.how === "editReply" && text(m.payload) === ROOM.panel({ voiceOpen: true }))).toBe(true);
    expect(room().overwrites.map((o) => o.id)).not.toContain(ROLE.paid);
    expect(guild.byId(t.voiceId!).overwrites).toContainEqual({ id: ROLE.paid, type: "role", allow: VOICE_MEMBER_ALLOW, deny: BigInt(0) });
  });

  test("a text channel left Open from before is closed by the audit; its voice room keeps its own lock", async () => {
    const { db, rt, guild, members } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    const judge = user(95);
    db.staffRows.add(judge);
    members.roles.set(judge, [ROLE.judge, ROLE.paid]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const room = () => guild.byId(t.channelId!);
    const voice = () => guild.byId(t.voiceId!);
    // As the old text Open left it: the Paid role and a guard on the text channel.
    room().overwrites.push(
      { id: ROLE.paid, type: "role", allow: MEMBER_ALLOW, deny: BigInt(0) },
      { id: judge, type: "member", allow: BigInt(0), deny: PermissionFlagsBits.ViewChannel },
    );

    expect(await auditTeamChannels(rt, () => guild)).toBe(1);
    await rt.queues.channels.idle();
    expect(room().overwrites.map((o) => o.id)).not.toContain(ROLE.paid);
    expect(room().overwrites.map((o) => o.id)).not.toContain(judge);
    expect(voice().overwrites).toContainEqual({ id: ROLE.paid, type: "role", allow: VOICE_MEMBER_ALLOW, deny: BigInt(0) });
    expect(voice().overwrites).toContainEqual({ id: judge, type: "member", allow: BigInt(0), deny: VOICE_EVERYONE_DENY });
    expect(await auditTeamChannels(rt, () => guild)).toBe(0);
  });

  test("the element picker is optional, changes the element like /el team-set-element, and locks after /handin", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const channelId = t.channelId!;

    const ask = await press(rt, { user: A, customId: "el|trelem", channelId });
    expect(last(ask.sent)).toBe(ROOM.pickElement("fire"));
    const options = (ask.sent.at(-1)!.payload as { components: { components: { custom_id: string; options: { value: string }[] }[] }[] }).components[0].components[0];
    expect(options.options.map((o) => o.value)).toEqual(ELEMENTS.filter((e) => e !== "fire"));

    const outsider = await press(rt, { user: user(61), customId: options.custom_id, channelId, values: ["water"] }, "string");
    expect(last(outsider.sent)).toBe(ROOM.notYourTeam);
    expect(t.element).toBe("fire");

    const picked = await press(rt, { user: B, customId: options.custom_id, channelId, values: ["water"] }, "string");
    await rt.queues.channels.idle();
    expect(t.element).toBe("water");
    expect(db.args.get("elemental_bot_team_set_element")?.at(-1)?.[0]).toBe(B); // the student is the audited actor
    expect(last(picked.sent)).toContain("แปลงใหม่");
    expect(CATS.water).toContain(guild.byId(channelId).parentId);

    db.handedIn.add(t.id);
    const locked = await press(rt, { user: A, customId: "el|trelem", channelId });
    expect(last(locked.sent)).toBe(ROOM.elementLocked);
    const lockedPick = await press(rt, { user: A, customId: options.custom_id, channelId, values: ["air"] }, "string");
    expect(last(lockedPick.sent)).toBe(ROOM.elementLocked);
    expect(t.element).toBe("water");
  });
});

describe("team voice room lock and kick", () => {
  const reg2 = buildRegistry([feature, teamroomFeature]);
  async function press(rt: ElementalRuntime, o: Parameters<typeof interaction>[1]) {
    const made = interaction("button", o);
    await handleElementalInteraction(rt, made.i, reg2);
    return made;
  }
  const last = (sent: { payload: unknown }[]) => text(sent.at(-1)!.payload);
  const hasPaid = (ch: { overwrites: PlannedOverwrite[] }) => ch.overwrites.some((o) => o.id === ROLE.paid);
  /** Every Paid student may connect (unlocked). */
  const canJoin = (ch: { overwrites: PlannedOverwrite[] }) =>
    ch.overwrites.some((o) => o.id === ROLE.paid && (o.allow & PermissionFlagsBits.Connect) !== BigInt(0));
  const LOCKED_PAID = { id: ROLE.paid, type: "role", allow: VOICE_VIEW_ALLOW, deny: VOICE_VIEW_DENY | VOICE_LOCK_DENY };

  async function openTeam() {
    const made = setup();
    const t = made.db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(made.rt, GUILD, t.id);
    const room = () => made.guild.byId(t.channelId!);
    const voice = () => made.guild.byId(t.voiceId!);
    expect(canJoin(voice())).toBe(true);
    expect(hasPaid(room())).toBe(false);
    return { ...made, t, room, voice };
  }

  test("the pinned panel carries the voice lock and kick buttons", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const panel = guild.byId(t.channelId!).messages.find((m) => m.pinned && m.content === ROOM.panel({ voiceOpen: true }))!;
    const ids = JSON.stringify(panel.payload.components);
    for (const id of ["el|trvoice", "el|trkick", "el|trelem"]) expect(ids).toContain(id);
    expect(ids).not.toContain("el|trtoggle");
  });

  test("lock voice touches the voice room only, tells the team in its channel, and holds through syncs and the audit", async () => {
    const { rt, guild, t, room, voice } = await openTeam();

    const outsider = await press(rt, { user: user(60), customId: "el|trvoice", channelId: t.channelId! });
    expect(last(outsider.sent)).toBe(ROOM.notYourTeam);
    expect(canJoin(voice())).toBe(true);

    const locked = await press(rt, { user: A, customId: "el|trvoice", channelId: t.channelId! });
    expect(canJoin(voice())).toBe(false);
    // Locked, not hidden: every Paid student still sees the room.
    expect(voice().overwrites).toContainEqual(LOCKED_PAID);
    expect(hasPaid(room())).toBe(false);
    // Team members still connect; staff still only see it.
    expect(voice().overwrites).toContainEqual({ id: A, type: "member", allow: VOICE_MEMBER_ALLOW, deny: BigInt(0) });
    expect(voice().overwrites).toContainEqual({ id: ROLE.host, type: "role", allow: VOICE_STAFF_ALLOW, deny: BigInt(0) });
    expect(locked.sent.some((m) => m.how === "editReply" && text(m.payload) === ROOM.panel({ voiceOpen: false }))).toBe(true);
    const line = room().messages.at(-1)!;
    expect(line.content).toBe(ROOM.voiceLockedBy(A));
    expect(line.payload.allowedMentions).toEqual({ parse: [] });

    await enqueueTeamChannel(rt, GUILD, t.id);
    expect(voice().overwrites).toContainEqual(LOCKED_PAID);
    expect(hasPaid(room())).toBe(false);
    expect(await auditTeamChannels(rt, () => guild)).toBe(0);

    await press(rt, { user: B, customId: "el|trvoice", channelId: t.channelId! });
    expect(canJoin(voice())).toBe(true);
    expect(room().messages.at(-1)!.content).toBe(ROOM.voiceOpenedBy(B));
    expect(hasPaid(room())).toBe(false);
  });

  test("a new room's voice is open from the start while its text stays private, and the audit keeps it", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    expect(canJoin(guild.byId(t.voiceId!))).toBe(true);
    expect(hasPaid(guild.byId(t.channelId!))).toBe(false);
    expect(await auditTeamChannels(rt, () => guild)).toBe(0);
  });

  test("a voice room from before (no Paid overwrite) is re-synced once by the audit and opens", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const voice = guild.byId(t.voiceId!);
    voice.overwrites = voice.overwrites.filter((o) => o.id !== ROLE.paid);
    expect(await auditTeamChannels(rt, () => guild)).toBe(1);
    await rt.queues.channels.idle();
    expect(canJoin(guild.byId(t.voiceId!))).toBe(true);
    expect(await auditTeamChannels(rt, () => guild)).toBe(0);
  });

  test("kick locks the voice room and disconnects only people not on the team", async () => {
    const { rt, guild, t, room, voice } = await openTeam();
    guild.connected.set(t.voiceId!, [A, user(70), user(71)]);

    const outsider = await press(rt, { user: user(70), customId: "el|trkick", channelId: t.channelId! });
    expect(last(outsider.sent)).toBe(ROOM.notYourTeam);
    expect(guild.disconnects).toEqual([]);

    await press(rt, { user: B, customId: "el|trkick", channelId: t.channelId! });
    expect(guild.disconnects.sort()).toEqual([user(70), user(71)].sort());
    expect(guild.connected.get(t.voiceId!)).toEqual([A]);
    expect(voice().overwrites).toContainEqual(LOCKED_PAID);
    expect(hasPaid(room())).toBe(false);
    expect(room().messages.at(-1)!.content).toBe(ROOM.kickedBy(B, 2));

    const again = await press(rt, { user: A, customId: "el|trkick", channelId: t.channelId! });
    expect(last(again.sent)).toBe(ROOM.noOutsiders);
  });

  test("without Move Members the kick still locks the room and says so", async () => {
    const { rt, guild, t, room, voice } = await openTeam();
    guild.movePermitted = false;
    guild.connected.set(t.voiceId!, [A, user(70)]);
    const made = await press(rt, { user: A, customId: "el|trkick", channelId: t.channelId! });
    expect(last(made.sent)).toBe(ROOM.kickNoPermission);
    expect(guild.disconnects).toEqual([]);
    expect(voice().overwrites).toContainEqual(LOCKED_PAID);
    expect(room().messages.at(-1)!.content).toBe(ROOM.voiceLockedBy(A));
  });

  test("the audit updates a panel pinned before the voice buttons, once", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const panel = guild.byId(t.channelId!).messages.find((m) => m.pinned && JSON.stringify(m.payload.components ?? []).includes("el|trvoice"))!;
    // As the old panel looked: one row, no voice buttons.
    panel.content = "old panel";
    panel.payload = { ...panel.payload, content: "old panel", components: [{ type: 1, components: [{ type: 2, custom_id: "el|trtoggle", label: "x", style: 1 }] }] } as MessageCreateOptions;
    await auditTeamChannels(rt, () => guild);
    await rt.queues.channels.idle();
    expect(panel.content).toBe(ROOM.panel({ voiceOpen: true }));
    expect(JSON.stringify(panel.payload.components)).toContain("el|trkick");
    expect(JSON.stringify(panel.payload.components)).not.toContain("el|trtoggle");
    await auditTeamChannels(rt, () => guild);
    await rt.queues.channels.idle();
    expect(guild.messageEdits).toBe(1);
  });
});

describe("team room names Discord rewrites", () => {
  test("a name Discord normalises its own way is asked for once, never in a loop", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    t.name = "Sky Lab";
    expect(await auditTeamChannels(rt, () => guild)).toBe(1);
    await rt.queues.channels.idle();
    // Discord stores something else than asked (its own normalisation).
    guild.byId(t.channelId!).name = "sky_lab";
    const edits = guild.edits.filter((e) => e.name !== undefined).length;
    expect(await auditTeamChannels(rt, () => guild)).toBe(0);
    await enqueueTeamChannel(rt, GUILD, t.id);
    expect(guild.edits.filter((e) => e.name !== undefined).length).toBe(edits);
  });
});

describe("staff join team voice rooms and Call staff (Big, 2026-12-06)", () => {
  const reg2 = buildRegistry([feature, teamroomFeature]);
  async function press(rt: ElementalRuntime, o: Parameters<typeof interaction>[1]) {
    const made = interaction("button", o);
    await handleElementalInteraction(rt, made.i, reg2);
    return made;
  }
  const last = (sent: { payload: unknown }[]) => text(sent.at(-1)!.payload);
  const MIRROR = "400000000000000077";

  function withStaffChannel() {
    const made = setup();
    made.db.settings = rawSettings({ channels: { start_here: START_HERE, mirror: MIRROR } });
    made.guild.channels.push({ id: MIRROR, name: "staff-mirror", parentId: null, kind: "text", overwrites: [], messages: [] });
    return made;
  }

  test("the audit re-syncs a voice room from before, where staff could not connect", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const voice = guild.byId(t.voiceId!);
    // As the old plan left it: Host, Helper and Mentor View only, Connect denied.
    voice.overwrites = voice.overwrites.map((o) =>
      [ROLE.host, ROLE.helper, ROLE.mentor].includes(o.id) ? { ...o, allow: PermissionFlagsBits.ViewChannel, deny: PermissionFlagsBits.Connect } : o,
    );
    expect(await auditTeamChannels(rt, () => guild)).toBe(1);
    await rt.queues.channels.idle();
    for (const role of [ROLE.host, ROLE.helper, ROLE.mentor]) {
      expect(guild.byId(t.voiceId!).overwrites).toContainEqual({ id: role, type: "role", allow: VOICE_STAFF_ALLOW, deny: BigInt(0) });
    }
    expect(await auditTeamChannels(rt, () => guild)).toBe(0);
  });

  test("Call staff pings Host, Helper and Mentor in the staff channel with the voice room, tells the team, and waits out the cooldown", async () => {
    const { db, rt, guild } = withStaffChannel();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const panel = guild.byId(t.channelId!).messages.find((m) => m.pinned && JSON.stringify(m.payload.components ?? []).includes("el|trvoice"))!;
    expect(JSON.stringify(panel.payload.components)).toContain("el|trcall");

    const outsider = await press(rt, { user: user(60), customId: "el|trcall", channelId: t.channelId! });
    expect(last(outsider.sent)).toBe(ROOM.notYourTeam);
    expect(guild.byId(MIRROR).messages).toHaveLength(0);

    const called = await press(rt, { user: A, customId: "el|trcall", channelId: t.channelId! });
    expect(last(called.sent)).toBe(ROOM.callSent);
    const call = guild.byId(MIRROR).messages.at(-1)!;
    expect(call.content).toContain(`<#${t.voiceId}>`);
    for (const role of [ROLE.host, ROLE.helper, ROLE.mentor]) expect(call.content).toContain(`<@&${role}>`);
    expect(call.content).not.toContain(`<@&${ROLE.judge}>`);
    expect(call.payload.allowedMentions).toEqual({ parse: [], roles: [ROLE.host, ROLE.helper, ROLE.mentor] });
    expect(JSON.stringify(call.payload.components)).toContain(`el|trcalltake|${t.id}|${A}`);
    expect(guild.byId(t.channelId!).messages.at(-1)!.content).toBe(ROOM.calledBy(A));

    const again = await press(rt, { user: B, customId: "el|trcall", channelId: t.channelId! });
    expect(last(again.sent)).toBe(ROOM.callCooldown(3));
    expect(guild.byId(MIRROR).messages).toHaveLength(1);
  });

  test("only Host, Helper or Mentor can take a call; the team is told who is coming", async () => {
    const { db, rt, guild } = withStaffChannel();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const take = `el|trcalltake|${t.id}|${A}`;

    const student = await press(rt, { user: B, customId: take, channelId: MIRROR, roles: [ROLE.paid] });
    expect(last(student.sent)).toBe(ROOM.takeNotStaff);
    const judge = await press(rt, { user: user(80), customId: take, channelId: MIRROR, roles: [ROLE.judge] });
    expect(last(judge.sent)).toBe(ROOM.takeNotStaff);

    const mentor = user(81);
    const taken = await press(rt, { user: mentor, customId: take, channelId: MIRROR, roles: [ROLE.mentor] });
    const edit = taken.sent.find((m) => m.how === "editReply")!;
    expect(text(edit.payload)).toContain(ROOM.staffCallTaken(mentor));
    expect((edit.payload as { components: unknown[] }).components).toEqual([]);
    expect(guild.byId(t.channelId!).messages.at(-1)!.content).toBe(ROOM.callTakenTeam(mentor));
  });

  test("with no staff channel set, the team is told the call failed", async () => {
    const { db, rt, guild } = setup();
    const t = db.liveTeamFixture("fire", [A, B]);
    await enqueueTeamChannel(rt, GUILD, t.id);
    const called = await press(rt, { user: A, customId: "el|trcall", channelId: t.channelId! });
    expect(last(called.sent)).toBe(ROOM.callFailed);
    expect(guild.byId(t.channelId!).messages.at(-1)!.content).not.toBe(ROOM.calledBy(A));
  });
});
