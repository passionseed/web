/**
 * Runbook section E for one Elemental Discord server, through the bot's own
 * API access: the staff, Paid and element roles, the five event channels, one
 * private category per element, and every permission overwrite on them. Then
 * it prints the ids scripts/elemental/local/seed.json needs.
 *
 *   export ELEMENTAL_GUILD_IDS=elemental-2026:<real id>,elemental-dryrun:<rehearsal id>   # the bot.env value
 *   pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts --guild <id> --edition <key>            # dry run
 *   pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts --guild <id> --edition <key> --apply    # changes it
 *
 * Safe by default and safe to run again:
 * - without --apply it only reads the server and prints the plan;
 * - it refuses the SHIFT server (DISCORD_SHIFT_GUILD_ID), and refuses to run
 *   at all when that is unset, so it can never touch SHIFT by mistake;
 * - --guild must also be listed in ELEMENTAL_GUILD_IDS (and that list must
 *   not hold the SHIFT server), so a mistyped id is refused, not set up;
 * - --edition is required, and --guild must be bound to that same edition in
 *   ELEMENTAL_GUILD_IDS (edition:ID). The web's real server
 *   (ELEMENTAL_DISCORD_GUILD_ID) is never set up as the rehearsal, and the
 *   event edition is only ever that server, so a rehearsal setup can never
 *   reach the live server;
 * - it changes nothing while the bot lacks a section D permission;
 * - it finds what already exists (by id when given, else by name) and only
 *   creates what is missing and sets the overwrites it plans; it never
 *   deletes a role, a channel or an overwrite, and never renames anything;
 * - for the real server it never creates a Paid role: Paid must be the web's
 *   ELEMENTAL_DISCORD_ROLE_ID (pass --paid-role, or have that env set with
 *   ELEMENTAL_DISCORD_GUILD_ID equal to --guild), or a role named "Paid".
 *
 * Who sees what is the runbook's table (section E) and the safeguarding rule
 * in AGENTS.md: every space is a group space; the mirror channel is Host,
 * Helper and Mentor only; #reports is Safety and Host only; element
 * categories are private (team channels inside set their own overwrites);
 * the "Mentor rooms" category holds voice channels mentor-1 to mentor-6 for
 * booked mentor talks ("ห้อง Discord ที่ N" on the owner page), open to every
 * Paid student and to Host, Helper and Mentor, never to a Judge alone.
 *
 * Two channels staff first made by hand are kept reproducible here too, in
 * the event category (the one #start-here is in), though the bot does not
 * read them, so they are not in seed.json: the stage เวที for the opening
 * (Paid listen, staff speak) and the forum ถามเจ้าของโจทย์ for the problem
 * owners' questions (one tag per element; a missing tag is added, a tag a
 * person made is kept). `--channel stage=ID` and `--channel questions=ID`
 * adopt them by id.
 *
 * The staff roles that use /el (Host, Helper, Mentor, Safety) get Manage
 * Events: /el is registered visible only to members with Manage Events
 * (bot/src/elemental/registry.ts), so nobody has to open Server Settings >
 * Integrations. Every /el tool still checks the member's roles itself.
 *
 * What it cannot do (section D, a person with the server's admin rights):
 * invite the bot, give its role the permissions in section D, and drag its
 * role above Paid. It checks those first: a missing permission refuses the
 * run before any change; the role order is a warning.
 *
 * Env (never printed): DISCORD_SHIFT_BOT_TOKEN or DISCORD_BOT_TOKEN (the bot
 * the web and the SHIFT bot already use), DISCORD_SHIFT_GUILD_ID,
 * ELEMENTAL_GUILD_IDS (edition:ID entries).
 */
import { PermissionFlagsBits } from "discord.js";

import { parseGuildEntries } from "../../bot/src/elemental/env";
import { ELEMENT_KEYS, ELEMENT_LABELS, type ElementKey } from "../../lib/elemental/core";

import { UsageError, type Deps, type Env } from "./admin-db";
import { EDITIONS, type EditionKey } from "./seed";

// ---------------------------------------------------------------------------
// The plan's vocabulary
// ---------------------------------------------------------------------------

export const STAFF_KEYS = ["host", "helper", "mentor", "judge", "safety"] as const;
export const ROLE_KEYS = [...STAFF_KEYS, "paid", ...ELEMENT_KEYS] as const;
export type RoleKey = (typeof ROLE_KEYS)[number];
export const CHANNEL_KEYS = ["start_here", "news", "mirror", "reports", "campfire"] as const;
export type ChannelKey = (typeof CHANNEL_KEYS)[number];
/**
 * Channels staff made by hand that this script keeps reproducible, but the
 * bot does not read (so they are not in seed.json): the opening's stage and
 * the problem owners' Q&A forum.
 */
export const EXTRA_CHANNEL_KEYS = ["stage", "questions"] as const;
export type ExtraChannelKey = (typeof EXTRA_CHANNEL_KEYS)[number];
export const SETUP_CHANNEL_KEYS = [...CHANNEL_KEYS, ...EXTRA_CHANNEL_KEYS] as const;
export type SetupChannelKey = (typeof SETUP_CHANNEL_KEYS)[number];

const TITLE: Record<ElementKey, string> = { water: "Water", earth: "Earth", air: "Air", fire: "Fire", aether: "Aether" };

export const ROLE_NAMES: Record<RoleKey, string> = {
  host: "Host",
  helper: "Helper",
  mentor: "Mentor",
  judge: "Judge",
  safety: "Safety",
  paid: "Paid",
  ...TITLE,
};

/** Discord channel types used here. */
const TEXT = 0;
const VOICE = 2;
const CATEGORY = 4;
const STAGE = 13;
const FORUM = 15;

export const CHANNEL_SPECS: Record<SetupChannelKey, { name: string; type: number }> = {
  start_here: { name: "start-here", type: TEXT },
  news: { name: "news", type: TEXT },
  mirror: { name: "staff-testers", type: TEXT },
  reports: { name: "reports", type: TEXT },
  campfire: { name: "campfire", type: VOICE },
  stage: { name: "เวที", type: STAGE },
  questions: { name: "ถามเจ้าของโจทย์", type: FORUM },
};

/** The Q&A forum's tags: one per element, in Thai (facts.ts element names). */
export const QUESTION_TAGS: readonly string[] = ELEMENT_KEYS.map((e) => ELEMENT_LABELS[e].th);

export const categoryName = (element: ElementKey) => `${TITLE[element]} teams`;

/** Booked mentor talks happen in "ห้อง Discord ที่ N": voice channel mentor-N. */
export const MENTOR_ROOMS = 6;
export const MENTOR_CATEGORY = "Mentor rooms";
export const mentorRoomName = (n: number) => `mentor-${n}`;

function kindName(type: number): string {
  if (type === CATEGORY) return "category";
  if (type === VOICE) return "voice channel";
  if (type === STAGE) return "stage channel";
  if (type === FORUM) return "forum";
  return "channel";
}

const P = PermissionFlagsBits;
/** BigInt(0), not 0n: the root tsconfig targets ES6. */
const NONE = BigInt(0);
const READ = P.ViewChannel | P.ReadMessageHistory;
const POST = P.SendMessages | P.EmbedLinks | P.AttachFiles | P.AddReactions | P.UseApplicationCommands | P.SendMessagesInThreads;
const VOICE_IN = P.ViewChannel | P.Connect | P.Speak | P.UseVAD | P.ReadMessageHistory | P.SendMessages;
/** The bot's own overwrite where @everyone is denied (as bot/src/elemental/channels.ts BOT_ALLOW). */
const BOT = P.ViewChannel | P.SendMessages | P.ReadMessageHistory | P.EmbedLinks | P.AttachFiles;
/** /el is visible to members with this (registry.ts); the staff roles that use /el get it. */
export const EL_VISIBLE = P.ManageEvents;
/** Staff roles that use /el tools. Judge has none. */
export const EL_STAFF: readonly RoleKey[] = ["host", "helper", "mentor", "safety"];

/**
 * What the bot itself must hold server-wide (runbook section D; the integer
 * is BOT_PERMISSION_INTEGER, printed in --help): the section D list plus
 * Manage Events, which it grants to the staff roles. Discord lets a bot put
 * in a channel overwrite, allowed or denied, only a permission it holds, so
 * every bit any overwrite here or in bot/src/elemental/channels.ts uses is
 * on this list too (a test holds that): Connect, Speak and Use Voice
 * Activity for the voice rooms, Create Private Threads for the read-only
 * channels' deny. The script refuses to change anything while one is missing.
 */
export const BOT_NEEDS: { name: string; bit: bigint }[] = [
  { name: "Manage Roles", bit: P.ManageRoles },
  { name: "Manage Channels", bit: P.ManageChannels },
  { name: "Manage Events", bit: P.ManageEvents },
  { name: "View Channels", bit: P.ViewChannel },
  { name: "Send Messages", bit: P.SendMessages },
  { name: "Read Message History", bit: P.ReadMessageHistory },
  { name: "Embed Links", bit: P.EmbedLinks },
  { name: "Attach Files", bit: P.AttachFiles },
  { name: "Create Public Threads", bit: P.CreatePublicThreads },
  { name: "Create Private Threads", bit: P.CreatePrivateThreads },
  { name: "Send Messages in Threads", bit: P.SendMessagesInThreads },
  { name: "Pin Messages", bit: P.PinMessages },
  { name: "Add Reactions", bit: P.AddReactions },
  { name: "Use Application Commands", bit: P.UseApplicationCommands },
  { name: "Connect", bit: P.Connect },
  { name: "Speak", bit: P.Speak },
  { name: "Use Voice Activity", bit: P.UseVAD },
];

/** Section D's permission integer: BOT_NEEDS together. */
export const BOT_PERMISSION_INTEGER = BOT_NEEDS.reduce((sum, p) => sum | p.bit, NONE).toString();

export interface Overwrite {
  /** A role key, "everyone" or "bot". */
  who: RoleKey | "everyone" | "bot";
  allow: bigint;
  deny: bigint;
}

/** The overwrites each channel gets (runbook section E). */
export function channelOverwrites(key: SetupChannelKey): Overwrite[] {
  const staff = (keys: readonly RoleKey[], allow: bigint): Overwrite[] => keys.map((who) => ({ who, allow, deny: NONE }));
  switch (key) {
    case "start_here":
      // Everyone reads it and presses the picker's buttons; only staff and the bot write.
      return [
        { who: "everyone", allow: READ | P.UseApplicationCommands, deny: P.SendMessages | P.SendMessagesInThreads | P.CreatePublicThreads | P.CreatePrivateThreads },
        ...staff(STAFF_KEYS, READ | POST),
        { who: "bot", allow: BOT, deny: NONE },
      ];
    case "news":
      // Paid and staff see it; only staff and the bot post.
      return [
        { who: "everyone", allow: NONE, deny: P.ViewChannel },
        { who: "paid", allow: READ | P.AddReactions, deny: P.SendMessages | P.SendMessagesInThreads | P.CreatePublicThreads | P.CreatePrivateThreads },
        ...staff(STAFF_KEYS, READ | POST),
        { who: "bot", allow: BOT, deny: NONE },
      ];
    case "campfire":
      // The group voice call: Paid and staff, never a private room.
      return [
        { who: "everyone", allow: NONE, deny: P.ViewChannel | P.Connect },
        { who: "paid", allow: VOICE_IN, deny: NONE },
        ...staff(STAFF_KEYS, VOICE_IN),
        { who: "bot", allow: BOT, deny: NONE },
      ];
    case "mirror":
      // Host, Helper and Mentor only; the bot makes one thread per element here.
      return [
        { who: "everyone", allow: NONE, deny: P.ViewChannel },
        ...staff(["host", "helper", "mentor"], READ | POST),
        { who: "bot", allow: BOT | P.CreatePublicThreads | P.SendMessagesInThreads, deny: NONE },
      ];
    case "reports":
      // Safety and Host only.
      return [
        { who: "everyone", allow: NONE, deny: P.ViewChannel },
        ...staff(["safety", "host"], READ | POST),
        { who: "bot", allow: BOT, deny: NONE },
      ];
    case "stage":
      // The opening: every Paid student listens; staff (Judge included, it is the whole event) may speak.
      return [
        { who: "everyone", allow: NONE, deny: P.ViewChannel | P.Connect },
        { who: "paid", allow: P.ViewChannel | P.Connect, deny: NONE },
        ...staff(STAFF_KEYS, P.ViewChannel | P.Connect | P.Speak),
        { who: "bot", allow: BOT, deny: NONE },
      ];
    case "questions":
      // The problem owners' Q&A forum: a group space every Paid student and all staff can read and post in.
      return [
        { who: "everyone", allow: NONE, deny: P.ViewChannel },
        { who: "paid", allow: FORUM_POST, deny: NONE },
        ...staff(STAFF_KEYS, FORUM_POST),
        { who: "bot", allow: BOT | P.SendMessagesInThreads, deny: NONE },
      ];
  }
}

/** In the Q&A forum: read, start a post, answer in one, react. */
const FORUM_POST = P.ViewChannel | P.ReadMessageHistory | P.SendMessages | P.SendMessagesInThreads | P.AddReactions;

/**
 * The mentor rooms and their category: a group voice space every Paid student
 * and Host, Helper and Mentor may join. Judge gets nothing, so a Judge alone
 * cannot see them. Never a private room: anyone Paid can walk in.
 */
export function mentorRoomOverwrites(): Overwrite[] {
  return [
    { who: "everyone", allow: NONE, deny: P.ViewChannel | P.Connect },
    { who: "paid", allow: VOICE_IN, deny: NONE },
    ...(["host", "helper", "mentor"] as const).map((who): Overwrite => ({ who, allow: VOICE_IN, deny: NONE })),
    { who: "bot", allow: BOT, deny: NONE },
  ];
}

/** An element category: private; the bot makes team channels in it with their own overwrites. */
export function categoryOverwrites(): Overwrite[] {
  return [
    { who: "everyone", allow: NONE, deny: P.ViewChannel },
    { who: "bot", allow: BOT, deny: NONE },
  ];
}

/** Private spaces: nobody outside the plan may be allowed to see them. */
const PRIVATE: ReadonlySet<string> = new Set(["news", "campfire", "mirror", "reports", "stage", "questions"]);

/** Made in the event category (where #start-here is), when there is one. */
const IN_EVENT_CATEGORY: ReadonlySet<string> = new Set(["stage", "questions"]);

// ---------------------------------------------------------------------------
// Arguments
// ---------------------------------------------------------------------------

const SNOWFLAKE = /^[0-9]{17,20}$/;

export const USAGE = `usage: pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts --guild ID
         --edition elemental-2026|elemental-dryrun [--paid-role ID] [--role KEY=ID]... [--channel KEY=ID]...
         [--category ELEMENT=ID]... [--apply]

  --guild ID           the Elemental server (never the SHIFT server)
  --edition KEY        required: elemental-2026 (the real server) or elemental-dryrun (the rehearsal server);
                       must be what ELEMENTAL_GUILD_IDS binds --guild to
  --paid-role ID       the real server's Paid role: the web's ELEMENTAL_DISCORD_ROLE_ID
  --role KEY=ID        use this existing role for KEY (${ROLE_KEYS.join(", ")})
  --channel KEY=ID     use this existing channel for KEY (${SETUP_CHANNEL_KEYS.join(", ")})
  --category EL=ID     use this existing category for an element
  --apply              make the changes (without it: a dry run that only reads the server)

environment (never printed):
  DISCORD_SHIFT_BOT_TOKEN or DISCORD_BOT_TOKEN   the bot's token (the one the web uses)
  DISCORD_SHIFT_GUILD_ID                         the SHIFT server, which this refuses
  ELEMENTAL_GUILD_IDS                            the Elemental servers, each bound to its edition:
                                                 elemental-2026:<real id>,elemental-dryrun:<rehearsal id>
  ELEMENTAL_DISCORD_GUILD_ID, ELEMENTAL_DISCORD_ROLE_ID   optional: the web's Paid role for that server

Section D's permission integer for the bot's invite: ${BOT_PERMISSION_INTEGER}`;

export interface Options {
  guildId: string;
  edition: EditionKey;
  apply: boolean;
  help: boolean;
  paidRole: string | null;
  roles: Map<RoleKey, string>;
  channels: Map<SetupChannelKey, string>;
  categories: Map<ElementKey, string>;
}

function pair<K extends string>(flag: string, raw: string, keys: readonly K[]): [K, string] {
  const eq = raw.indexOf("=");
  const key = (eq > 0 ? raw.slice(0, eq).trim() : "") as K;
  const id = eq > 0 ? raw.slice(eq + 1).trim() : "";
  if (!keys.includes(key) || !SNOWFLAKE.test(id)) throw new UsageError(`${flag} takes KEY=ID with KEY one of ${keys.join(", ")}`);
  return [key, id];
}

export function parseArgs(argv: string[]): Options {
  let edition: EditionKey | null = null;
  const options: Options = {
    guildId: "",
    edition: "elemental-dryrun",
    apply: false,
    help: false,
    paidRole: null,
    roles: new Map(),
    channels: new Map(),
    categories: new Map(),
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const eq = arg.indexOf("=");
    const inline = arg.startsWith("--") && eq > 0;
    const flag = inline ? arg.slice(0, eq) : arg;
    const value = () => {
      const v = inline ? arg.slice(eq + 1) : argv[++i];
      if (v === undefined || v === "") throw new UsageError(`${flag} needs a value`);
      return v;
    };
    if (flag === "--apply") options.apply = true;
    else if (flag === "--help" || flag === "-h") options.help = true;
    else if (flag === "--guild") {
      const v = value().trim();
      if (!SNOWFLAKE.test(v)) throw new UsageError("--guild takes a Discord server id");
      options.guildId = v;
    } else if (flag === "--edition") {
      const v = value();
      if (!(v in EDITIONS)) throw new UsageError(`--edition takes ${Object.keys(EDITIONS).join(" or ")}`);
      edition = v as EditionKey;
    } else if (flag === "--paid-role") {
      const v = value().trim();
      if (!SNOWFLAKE.test(v)) throw new UsageError("--paid-role takes a role id");
      options.paidRole = v;
    } else if (flag === "--role") {
      const [k, id] = pair(flag, value(), ROLE_KEYS);
      options.roles.set(k, id);
    } else if (flag === "--channel") {
      const [k, id] = pair(flag, value(), SETUP_CHANNEL_KEYS);
      options.channels.set(k, id);
    } else if (flag === "--category") {
      const [k, id] = pair(flag, value(), ELEMENT_KEYS);
      options.categories.set(k, id);
    } else throw new UsageError(`unknown argument: ${arg}`);
  }
  if (!options.help && !options.guildId) throw new UsageError("--guild is required");
  // No default: the edition decides what is made (a Paid role or not), so it is always said out loud.
  if (!options.help && !edition) throw new UsageError(`--edition is required: ${Object.keys(EDITIONS).join(" or ")}`);
  if (edition) options.edition = edition;
  if (options.paidRole && options.roles.has("paid") && options.roles.get("paid") !== options.paidRole) {
    throw new UsageError("--paid-role and --role paid=... disagree");
  }
  if (options.paidRole) options.roles.set("paid", options.paidRole);
  return options;
}

// ---------------------------------------------------------------------------
// The server as Discord returns it
// ---------------------------------------------------------------------------

export interface RoleInfo {
  id: string;
  name: string;
  position: number;
  permissions: string;
  managed?: boolean;
}

export interface ChannelInfo {
  id: string;
  name: string;
  type: number;
  parent_id?: string | null;
  permission_overwrites?: { id: string; type: number; allow: string; deny: string }[];
  /** A forum's tags. */
  available_tags?: { id: string; name: string; moderated?: boolean; emoji_id?: string | null; emoji_name?: string | null }[];
}

export interface GuildState {
  guildId: string;
  botUserId: string;
  botRoleIds: string[];
  roles: RoleInfo[];
  channels: ChannelInfo[];
}

/** The slice of discord.js REST this script uses (a fake in tests). */
export interface Rest {
  get(route: string): Promise<unknown>;
  post(route: string, options: { body: unknown; reason?: string }): Promise<unknown>;
  put(route: string, options: { body: unknown; reason?: string }): Promise<unknown>;
  patch(route: string, options: { body: unknown; reason?: string }): Promise<unknown>;
}

const route = {
  me: "/users/@me",
  guild: (g: string) => `/guilds/${g}`,
  roles: (g: string) => `/guilds/${g}/roles`,
  role: (g: string, r: string) => `/guilds/${g}/roles/${r}`,
  channels: (g: string) => `/guilds/${g}/channels`,
  member: (g: string, u: string) => `/guilds/${g}/members/${u}`,
  channel: (c: string) => `/channels/${c}`,
  overwrite: (c: string, id: string) => `/channels/${c}/permissions/${id}`,
};

export async function readGuild(rest: Rest, guildId: string): Promise<GuildState> {
  const me = (await rest.get(route.me)) as { id: string };
  const member = (await rest.get(route.member(guildId, me.id))) as { roles?: string[] };
  const roles = (await rest.get(route.roles(guildId))) as RoleInfo[];
  const channels = (await rest.get(route.channels(guildId))) as ChannelInfo[];
  return { guildId, botUserId: me.id, botRoleIds: member.roles ?? [], roles, channels };
}

// ---------------------------------------------------------------------------
// The plan
// ---------------------------------------------------------------------------

export type Step =
  | { kind: "create_role"; key: RoleKey; name: string; permissions: bigint }
  | { kind: "grant_role"; key: RoleKey; roleId: string; permissions: bigint }
  | { kind: "create_channel"; key: string; name: string; type: number; overwrites: Overwrite[]; parentKey?: string; tags?: readonly string[] }
  | { kind: "overwrite"; key: string; channelId: string; overwrite: Overwrite }
  | { kind: "forum_tags"; key: string; channelId: string; tags: NonNullable<ChannelInfo["available_tags"]>; added: string[] };

export interface Plan {
  steps: Step[];
  /** Problems a person must fix in Discord (section D); the plan still runs. */
  warnings: string[];
  /** Refusals: nothing is changed while any is present. */
  refusals: string[];
  roleIds: Partial<Record<RoleKey, string>>;
  channelIds: Partial<Record<SetupChannelKey, string>>;
  categoryIds: Partial<Record<ElementKey, string>>;
  mentorCategoryId?: string;
  /** The category #start-here is in: where the stage and the Q&A forum are made. */
  eventCategoryId?: string;
  /** mentor-1 to mentor-N, in order (index 0 is room 1). */
  mentorRoomIds: (string | undefined)[];
  /** What already exists and is left as it is. */
  kept: string[];
}

const has = (perms: bigint, bit: bigint) => (perms & bit) === bit;
const big = (v: string | undefined) => BigInt(v ?? "0");

function findRole(state: GuildState, name: string): RoleInfo | undefined {
  const matches = state.roles.filter((r) => !r.managed && r.name.trim().toLowerCase() === name.toLowerCase());
  return matches.length === 1 ? matches[0] : undefined;
}

function findChannel(state: GuildState, name: string, type: number): ChannelInfo[] {
  return state.channels.filter((c) => c.type === type && c.name.toLowerCase() === name.toLowerCase());
}

/** Builds the plan from the server's current state. Pure. */
export function buildPlan(state: GuildState, options: Options, env: Env = {}): Plan {
  const plan: Plan = { steps: [], warnings: [], refusals: [], roleIds: {}, channelIds: {}, categoryIds: {}, mentorRoomIds: [], kept: [] };
  const everyone = state.roles.find((r) => r.id === state.guildId);
  const byId = new Map(state.roles.map((r) => [r.id, r]));
  const botRoles = state.botRoleIds.map((id) => byId.get(id)).filter((r): r is RoleInfo => Boolean(r));
  const botTop = Math.max(0, ...botRoles.map((r) => r.position));
  const botPerms = [everyone, ...botRoles].reduce((sum, r) => sum | big(r?.permissions), NONE);
  const isAdmin = has(botPerms, P.Administrator);
  const real = EDITIONS[options.edition].kind === "event";

  // Section D: the bot's own permissions. Preflight: with one missing, a
  // step would fail halfway (an overwrite may only use what the bot holds),
  // so nothing is changed until section D is done.
  if (!isAdmin) {
    const missing = BOT_NEEDS.filter((p) => !has(botPerms, p.bit)).map((p) => p.name);
    if (missing.length) plan.refusals.push(`The bot's role is missing: ${missing.join(", ")} (runbook D, integer ${BOT_PERMISSION_INTEGER}).`);
  }
  if (everyone && has(big(everyone.permissions), EL_VISIBLE)) {
    plan.warnings.push("@everyone has Manage Events, so every student would see /el (the tools still refuse them). Take it off @everyone.");
  }

  // Roles: given id, else the web's Paid role, else by name, else create.
  const webPaid = env.ELEMENTAL_DISCORD_GUILD_ID === state.guildId ? env.ELEMENTAL_DISCORD_ROLE_ID : undefined;
  for (const key of ROLE_KEYS) {
    const given = options.roles.get(key) ?? (key === "paid" && webPaid && SNOWFLAKE.test(webPaid) ? webPaid : undefined);
    let role: RoleInfo | undefined;
    if (given) {
      role = byId.get(given);
      if (!role) {
        plan.refusals.push(`Role ${key}: ${given} is not a role of this server.`);
        continue;
      }
    } else {
      role = findRole(state, ROLE_NAMES[key]);
    }
    const wantVisible = EL_STAFF.includes(key);
    if (!role) {
      if (key === "paid" && real) {
        plan.refusals.push(
          "The real server's Paid role must be the web's ELEMENTAL_DISCORD_ROLE_ID, and no role named Paid exists: pass --paid-role <that id>.",
        );
        continue;
      }
      plan.steps.push({ kind: "create_role", key, name: ROLE_NAMES[key], permissions: wantVisible ? EL_VISIBLE : NONE });
      continue;
    }
    plan.roleIds[key] = role.id;
    const canManage = isAdmin || role.position < botTop;
    if ((key === "paid" || (ELEMENT_KEYS as readonly string[]).includes(key)) && !canManage) {
      plan.warnings.push(`Drag the bot's role above ${role.name} (runbook D): the bot gives that role to students.`);
    }
    const perms = big(role.permissions);
    if (wantVisible && !has(perms, EL_VISIBLE) && !has(perms, P.Administrator) && !has(perms, P.ManageGuild)) {
      if (canManage) plan.steps.push({ kind: "grant_role", key, roleId: role.id, permissions: perms | EL_VISIBLE });
      else plan.warnings.push(`${role.name} is above the bot's role: give it Manage Events by hand so it sees /el.`);
    } else {
      plan.kept.push(`role ${key}: ${role.name}`);
    }
  }

  // Channels and categories: given id, else by name and type, else create.
  const place = (key: string, given: string | undefined, name: string, type: number, overwrites: Overwrite[], parentKey?: string, tags?: readonly string[]) => {
    let channel: ChannelInfo | undefined;
    if (given) {
      channel = state.channels.find((c) => c.id === given);
      if (!channel || channel.type !== type) {
        plan.refusals.push(`${key}: ${given} is ${channel ? "the wrong kind of channel" : "not a channel of this server"}.`);
        return;
      }
    } else {
      const found = findChannel(state, name, type);
      if (found.length > 1) {
        plan.refusals.push(`${key}: ${found.length} channels are named ${name}; pass the right one's id.`);
        return;
      }
      channel = found[0];
    }
    if (!channel) {
      plan.steps.push({ kind: "create_channel", key, name, type, overwrites, ...(parentKey ? { parentKey } : {}), ...(tags ? { tags } : {}) });
      return;
    }
    recordId(plan, key, channel.id);
    const current = new Map((channel.permission_overwrites ?? []).map((o) => [o.id, o]));
    let changes = 0;
    if (tags) {
      // Add the tags it lacks, keeping every tag (and its id) a person made.
      const have = channel.available_tags ?? [];
      const added = tags.filter((t) => !have.some((h) => h.name.trim() === t));
      if (added.length) {
        plan.steps.push({ kind: "forum_tags", key, channelId: channel.id, tags: have, added });
        changes += 1;
      }
    }
    for (const o of overwrites) {
      const id = whoId(o.who, state, plan);
      if (!id) continue; // a role this run creates: set when the channel is made, or on the next run
      const now = current.get(id);
      // Keep anything extra a person allowed, but make sure our allows and denies hold.
      const allow = (big(now?.allow) & ~o.deny) | o.allow;
      const deny = (big(now?.deny) & ~o.allow) | o.deny;
      if (!now || big(now.allow) !== allow || big(now.deny) !== deny) {
        plan.steps.push({ kind: "overwrite", key, channelId: channel.id, overwrite: { ...o, allow, deny } });
        changes += 1;
      }
    }
    if (channel.type === FORUM || channel.type === STAGE) {
      // Never moved; only said, so a dry run shows where staff put it.
      if (IN_EVENT_CATEGORY.has(key) && plan.eventCategoryId && channel.parent_id !== plan.eventCategoryId) {
        plan.warnings.push(`${key} (#${channel.name}) is not in the event category (where #start-here is). Left where it is.`);
      }
    }
    if (PRIVATE.has(key) || key.startsWith("category:") || key.startsWith("mentor_room:")) {
      const planned = new Set(overwrites.map((o) => whoId(o.who, state, plan)).filter(Boolean));
      for (const o of channel.permission_overwrites ?? []) {
        if (!planned.has(o.id) && has(big(o.allow), P.ViewChannel)) {
          plan.warnings.push(`${key} (#${channel.name}) also lets ${o.type === 0 ? "role" : "member"} ${o.id} see it. Check that is staff.`);
        }
      }
    }
    if (!changes) plan.kept.push(`${key}: #${channel.name}`);
  };

  for (const key of CHANNEL_KEYS) {
    const spec = CHANNEL_SPECS[key];
    place(key, options.channels.get(key), spec.name, spec.type, channelOverwrites(key));
  }
  const startHere = state.channels.find((c) => c.id === plan.channelIds.start_here);
  if (startHere?.parent_id) plan.eventCategoryId = startHere.parent_id;
  for (const key of EXTRA_CHANNEL_KEYS) {
    const spec = CHANNEL_SPECS[key];
    place(key, options.channels.get(key), spec.name, spec.type, channelOverwrites(key), "category:event", key === "questions" ? QUESTION_TAGS : undefined);
  }
  for (const element of ELEMENT_KEYS) {
    place(`category:${element}`, options.categories.get(element), categoryName(element), CATEGORY, categoryOverwrites());
  }
  place("category:mentor", undefined, MENTOR_CATEGORY, CATEGORY, mentorRoomOverwrites());
  for (let n = 1; n <= MENTOR_ROOMS; n++) {
    place(`mentor_room:${n}`, undefined, mentorRoomName(n), VOICE, mentorRoomOverwrites(), "category:mentor");
  }
  return plan;
}

/** Remembers where a planned key landed: an event channel, a category or a mentor room. */
function recordId(plan: Plan, key: string, id: string): void {
  if (key === "category:mentor") plan.mentorCategoryId = id;
  else if (key.startsWith("category:")) plan.categoryIds[key.slice("category:".length) as ElementKey] = id;
  else if (key.startsWith("mentor_room:")) plan.mentorRoomIds[Number(key.slice("mentor_room:".length)) - 1] = id;
  else plan.channelIds[key as SetupChannelKey] = id;
}

function whoId(who: Overwrite["who"], state: GuildState, plan: Plan): string | null {
  if (who === "everyone") return state.guildId;
  if (who === "bot") return state.botUserId;
  return plan.roleIds[who] ?? null;
}

// ---------------------------------------------------------------------------
// Applying it
// ---------------------------------------------------------------------------

const REASON = "Elemental setup (scripts/elemental/setup-guild.ts, runbook E)";

function overwriteBody(o: Overwrite, id: string, botUserId: string) {
  return { id, type: id === botUserId ? 1 : 0, allow: o.allow.toString(), deny: o.deny.toString() };
}

/** Runs the plan in order: roles, then channels, then overwrites. Returns lines describing each change. */
export async function applyPlan(rest: Rest, state: GuildState, plan: Plan): Promise<string[]> {
  const done: string[] = [];
  for (const step of plan.steps) {
    if (step.kind === "create_role") {
      const role = (await rest.post(route.roles(state.guildId), {
        body: { name: step.name, permissions: step.permissions.toString(), mentionable: false, hoist: false },
        reason: REASON,
      })) as { id: string };
      plan.roleIds[step.key] = role.id;
      done.push(`created role ${step.name}`);
    } else if (step.kind === "grant_role") {
      await rest.patch(route.role(state.guildId, step.roleId), { body: { permissions: step.permissions.toString() }, reason: REASON });
      done.push(`gave role ${step.key} Manage Events (to see /el)`);
    }
  }
  for (const step of plan.steps) {
    if (step.kind === "create_channel") {
      const overwrites = step.overwrites
        .map((o) => ({ o, id: whoId(o.who, state, plan) }))
        .filter((x): x is { o: Overwrite; id: string } => Boolean(x.id))
        .map(({ o, id }) => overwriteBody(o, id, state.botUserId));
      const parentId =
        step.parentKey === "category:mentor" ? plan.mentorCategoryId : step.parentKey === "category:event" ? plan.eventCategoryId : undefined;
      const channel = (await rest.post(route.channels(state.guildId), {
        body: {
          name: step.name,
          type: step.type,
          permission_overwrites: overwrites,
          ...(parentId ? { parent_id: parentId } : {}),
          ...(step.tags ? { available_tags: step.tags.map((name) => ({ name })) } : {}),
        },
        reason: REASON,
      })) as { id: string };
      recordId(plan, step.key, channel.id);
      done.push(`created ${kindName(step.type)} ${step.name}`);
    } else if (step.kind === "forum_tags") {
      await rest.patch(route.channel(step.channelId), {
        body: { available_tags: [...step.tags, ...step.added.map((name) => ({ name }))] },
        reason: REASON,
      });
      done.push(`added tags ${step.added.join(", ")} to ${step.key}`);
    } else if (step.kind === "overwrite") {
      const id = whoId(step.overwrite.who, state, plan)!;
      const { type, allow, deny } = overwriteBody(step.overwrite, id, state.botUserId);
      await rest.put(route.overwrite(step.channelId, id), { body: { type, allow, deny }, reason: REASON });
      done.push(`set ${step.overwrite.who}'s permissions on ${step.key}`);
    }
  }
  return done;
}

function describe(step: Step): string {
  switch (step.kind) {
    case "create_role":
      return `create role ${step.name}${step.permissions ? " (with Manage Events, to see /el)" : ""}`;
    case "grant_role":
      return `give role ${step.key} Manage Events (to see /el)`;
    case "create_channel":
      return `create ${kindName(step.type)} ${step.name} (${step.key})`;
    case "overwrite":
      return `set ${step.overwrite.who}'s permissions on ${step.key}`;
    case "forum_tags":
      return `add tags ${step.added.join(", ")} to ${step.key}`;
  }
}

/** The ids seed.json takes for this server (a role or channel this run did not make yet: "<new>"). */
export function seedFragment(guildId: string, edition: string, plan: Plan): Record<string, unknown> {
  return {
    guild_id: guildId,
    edition,
    role_ids: Object.fromEntries(ROLE_KEYS.map((k) => [k, plan.roleIds[k] ?? "<new>"])),
    channel_ids: {
      ...Object.fromEntries(CHANNEL_KEYS.map((k) => [k, plan.channelIds[k] ?? "<new>"])),
      // Room N of the owner page's "ห้อง Discord ที่ N" is entry N - 1.
      mentor_rooms: Array.from({ length: MENTOR_ROOMS }, (_, i) => plan.mentorRoomIds[i] ?? "<new>"),
    },
    element_category_ids: Object.fromEntries(ELEMENT_KEYS.map((e) => [e, [plan.categoryIds[e] ?? "<new>"]])),
  };
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

export interface SetupDeps extends Pick<Deps, "env" | "out" | "err"> {
  rest(token: string): Rest;
}

function errorText(error: unknown): string {
  const e = error as { status?: number; code?: number } | null;
  return e?.status ? `Discord ${e.status}${e.code ? ` (code ${e.code})` : ""}` : (error as Error)?.name ?? "error";
}

const BIND_HINT = "ELEMENTAL_GUILD_IDS=elemental-2026:<real id>,elemental-dryrun:<rehearsal id>";

/**
 * Why --guild may not be set up as --edition, or null. An explicit allowlist
 * (ELEMENTAL_GUILD_IDS, the bot.env value) in which every server is bound to
 * its edition, so a rehearsal setup cannot reach the live server and the
 * live setup cannot reach the rehearsal one. The web's real server
 * (ELEMENTAL_DISCORD_GUILD_ID, when set) is checked too.
 */
export function guildRefusal(options: Pick<Options, "guildId" | "edition">, shift: string, env: SetupDeps["env"]): string | null {
  const raw = env.ELEMENTAL_GUILD_IDS ?? "";
  if (!raw.split(",").some((p) => p.trim())) {
    return `ELEMENTAL_GUILD_IDS is not set. Give the Elemental servers (the bot.env value), each with its edition: ${BIND_HINT}`;
  }
  let entries: ReturnType<typeof parseGuildEntries>;
  try {
    entries = parseGuildEntries(raw);
  } catch (error) {
    return `${(error as Error).message}. Write it as ${BIND_HINT}`;
  }
  if (entries.some((e) => e.id === shift)) return "ELEMENTAL_GUILD_IDS includes the SHIFT server (DISCORD_SHIFT_GUILD_ID). Fix it first.";
  const mine = entries.filter((e) => e.id === options.guildId);
  if (!mine.length) return "--guild is not in ELEMENTAL_GUILD_IDS. This script only sets up the Elemental servers listed there.";
  const bound = mine.find((e) => e.edition)?.edition ?? null;
  if (!bound) return `ELEMENTAL_GUILD_IDS does not say which edition --guild is. Bind each server to its edition: ${BIND_HINT}`;
  if (!(bound in EDITIONS)) return `ELEMENTAL_GUILD_IDS binds --guild to ${bound}, which is not an edition (${Object.keys(EDITIONS).join(", ")}).`;
  if (bound !== options.edition) {
    return `--guild is bound to ${bound} in ELEMENTAL_GUILD_IDS, not to --edition ${options.edition}. Check you have the right server.`;
  }
  const others = new Set(entries.filter((e) => e.edition === options.edition && e.id !== options.guildId).map((e) => e.id));
  if (others.size) return `ELEMENTAL_GUILD_IDS binds ${options.edition} to more than one server. One server per edition.`;
  const webReal = env.ELEMENTAL_DISCORD_GUILD_ID?.trim();
  const kind = EDITIONS[options.edition].kind;
  if (webReal && kind === "rehearsal" && webReal === options.guildId) {
    return "--guild is the web's real Elemental server (ELEMENTAL_DISCORD_GUILD_ID); it is never set up as the rehearsal.";
  }
  if (webReal && kind === "event" && webReal !== options.guildId) {
    return `--guild is not the web's real Elemental server (ELEMENTAL_DISCORD_GUILD_ID), so it is not set up as ${options.edition}.`;
  }
  return null;
}

export async function run(argv: string[], deps: SetupDeps): Promise<number> {
  let options: Options;
  try {
    options = parseArgs(argv);
    if (options.help) {
      deps.out(USAGE);
      return 0;
    }
  } catch (error) {
    if (error instanceof UsageError) {
      deps.err(error.message);
      deps.err("");
      deps.err(USAGE);
      return 2;
    }
    throw error;
  }

  const shift = deps.env.DISCORD_SHIFT_GUILD_ID?.trim();
  if (!shift) {
    deps.err("Refused: DISCORD_SHIFT_GUILD_ID is not set, so this cannot check it is not about to change the SHIFT server.");
    deps.err("Run it with the web's env: pnpm exec dotenv -e .env.local -- tsx scripts/elemental/setup-guild.ts ...");
    return 1;
  }
  if (shift === options.guildId) {
    deps.err("Refused: that is the SHIFT server (DISCORD_SHIFT_GUILD_ID). This script only sets up Elemental servers.");
    return 1;
  }
  const refusal = guildRefusal(options, shift, deps.env);
  if (refusal) {
    deps.err(`Refused: ${refusal}`);
    return 1;
  }
  const token = deps.env.DISCORD_SHIFT_BOT_TOKEN || deps.env.DISCORD_BOT_TOKEN;
  if (!token) {
    deps.err("DISCORD_SHIFT_BOT_TOKEN or DISCORD_BOT_TOKEN is not set (the bot the web uses).");
    return 1;
  }
  const rest = deps.rest(token);

  let state: GuildState;
  try {
    state = await readGuild(rest, options.guildId);
  } catch (error) {
    deps.err(`Could not read the server (${errorText(error)}). Is the bot in it (runbook D)?`);
    return 1;
  }
  const plan = buildPlan(state, options, deps.env);
  deps.out(`${options.apply ? "Setting up" : "Dry run (nothing changes):"} Elemental server ${options.guildId} as ${options.edition}`);
  for (const line of plan.kept) deps.out(`  ok    ${line}`);
  for (const step of plan.steps) deps.out(`  ${options.apply ? "do " : "plan"}  ${describe(step)}`);
  for (const w of plan.warnings) deps.err(`  warning: ${w}`);
  if (plan.refusals.length) {
    for (const r of plan.refusals) deps.err(`  refused: ${r}`);
    deps.err("Nothing was changed.");
    return 1;
  }

  if (options.apply && plan.steps.length) {
    try {
      for (const line of await applyPlan(rest, state, plan)) deps.out(`  done  ${line}`);
      // A second pass sets the overwrites for roles this run just made, on channels that already existed.
      const again = buildPlan(await readGuild(rest, options.guildId), options, deps.env);
      for (const line of await applyPlan(rest, state, again)) deps.out(`  done  ${line}`);
      Object.assign(plan.roleIds, again.roleIds);
      Object.assign(plan.channelIds, again.channelIds);
      Object.assign(plan.categoryIds, again.categoryIds);
      plan.mentorCategoryId = again.mentorCategoryId ?? plan.mentorCategoryId;
      plan.eventCategoryId = again.eventCategoryId ?? plan.eventCategoryId;
      again.mentorRoomIds.forEach((id, i) => {
        if (id) plan.mentorRoomIds[i] = id;
      });
    } catch (error) {
      deps.err(`Stopped (${errorText(error)}). What is done stays done; run it again to finish.`);
      return 1;
    }
  }

  deps.out("");
  deps.out(options.apply || !plan.steps.length ? "Done. For seed.json:" : "seed.json, once applied (run again with --apply):");
  deps.out(JSON.stringify(seedFragment(options.guildId, options.edition, plan), null, 2));
  return 0;
}

if (require.main === module) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { REST } = require("discord.js") as typeof import("discord.js");
  run(process.argv.slice(2), {
    env: process.env,
    out: (line) => console.log(line),
    err: (line) => console.error(line),
    rest: (token) => new REST({ version: "10" }).setToken(token) as unknown as Rest,
  }).then(
    (code) => {
      process.exitCode = code;
    },
    (error: unknown) => {
      console.error(`Unexpected failure: ${error instanceof Error ? error.name : "unknown"}`);
      process.exitCode = 1;
    },
  );
}
