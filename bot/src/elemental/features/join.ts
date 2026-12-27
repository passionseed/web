import {
  ApplicationCommandOptionType,
  ButtonStyle,
  ChannelType,
  ComponentType,
  Routes,
  type ChatInputCommandInteraction,
  type RESTPostAPIChannelMessageJSONBody,
} from "discord.js";

import { refusePii } from "../../../../lib/elemental/core/index";
import { ElementalError } from "../api";
import { enqueueTeamChannel, isLive, type TeamJson } from "../channels";
import { notify, say, type ElCtx, type ElementalFeature, type ElementalRuntime, type RepliableInteraction } from "../context";
import { COMMON } from "../copy/common";
import { JOIN } from "../copy/join";
import { WELCOME, WELCOME_HEADING, WELCOME_ROOM_NAMES, type WelcomeRooms } from "../copy/welcome";
import { cid } from "../ids";
import { withRetry } from "../queue";
import { ticketButton } from "./ticket";
import { ELEMENTS, elementRoleIds, isElement, roleId, type ElementKey, type RoleKey } from "../roles";

/**
 * /join code: (E12) and the element picker.
 *
 * /join: #start-here only, ephemeral. elemental_bot_claim takes the guild id,
 * so the edition always comes from the guild's settings row: a rehearsal code
 * in the real guild is refused in SQL (wrong_edition). On success the bot
 * adds exactly the Paid role. Discord refusing the role (403: the bot's role
 * sits below Paid) costs the student nothing: the claim stands, they get a
 * friendly line, and staff get one alert.
 *
 * Picker: a Host posts five element buttons with /el picker. A click runs
 * elemental_bot_set_element first (claimed, not on a live team: SQL decides),
 * then swaps the element role so exactly one is held.
 *
 * Welcome: /el welcome (Host only) edits the bot's own latest welcome in
 * #start-here in place, or posts it when there is none. It links ถามทีมงาน,
 * เวที and the campfire by name, as the server has them, and pings nobody.
 *
 * Nothing the person typed is logged, echoed or sent anywhere but the claim
 * call, and only after it looks like a code.
 */

export const CLAIM_FN = "elemental_bot_claim";
export const SET_ELEMENT_FN = "elemental_bot_set_element";
export const MEMBER_GET_FN = "elemental_bot_member_get";
export const PICK_ACTION = "pick";
export const ROOM_HELP_ACTION = "roomhelp";

/** The hackathon home: sign in with the sign-up email, then connect Discord (app/hackathon/elemental/home). */
export const ELEMENTAL_HOME_URL = "https://www.passionseed.org/hackathon/elemental/home";

/** What elemental_bot_claim and elemental_bot_member_get return. */
export interface ClaimResult {
  member_id: string;
  edition: string;
  edition_kind: "event" | "rehearsal";
  already: boolean;
  is_staff: boolean;
  element_pick: string | null;
  team: Record<string, unknown> | null;
}

/** Same alphabet and length as elemental_issue_claims (no 0, 1, I, O). */
const CODE = /^[A-HJ-NP-Z2-9]{8}$/;

/** As SQL does: uppercase, drop everything but letters and digits ("abcd-efgh" works). */
export function normalizeCode(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Refusals from elemental_bot_claim the person can act on. */
const CLAIM_REFUSALS: Record<string, string> = {
  unknown_code: JOIN.unknownCode,
  code_used: JOIN.codeUsed,
  wrong_edition: JOIN.wrongEdition,
  wrong_event: JOIN.wrongEvent,
  not_paid: JOIN.notPaid,
  registration_not_found: JOIN.registrationNotFound,
  already_claimed: JOIN.alreadyClaimed,
  unknown_guild: COMMON.notSetUp,
};

const PICK_REFUSALS: Record<string, string> = {
  not_claimed: JOIN.notClaimed,
  on_team: JOIN.onTeam,
  unknown_guild: COMMON.notSetUp,
};

// ---------------------------------------------------------------------------
// Discord REST: role edits and posts, with 429 retry (a 403 is not retried)
// ---------------------------------------------------------------------------

/** Tries per Discord call; discord.js already waits out most 429s itself. */
const DISCORD_ATTEMPTS = 3;
const AUDIT_REASON = "Elemental /join";

function rest(rt: ElementalRuntime) {
  return rt.client.rest;
}

export function isForbidden(error: unknown): boolean {
  return (error as { status?: unknown } | null)?.status === 403;
}

async function addRole(rt: ElementalRuntime, guildId: string, userId: string, role: string): Promise<void> {
  await withRetry(() => rest(rt).put(Routes.guildMemberRole(guildId, userId, role), { reason: AUDIT_REASON }), {
    maxAttempts: DISCORD_ATTEMPTS,
  });
}

async function removeRole(rt: ElementalRuntime, guildId: string, userId: string, role: string): Promise<void> {
  await withRetry(() => rest(rt).delete(Routes.guildMemberRole(guildId, userId, role), { reason: AUDIT_REASON }), {
    maxAttempts: DISCORD_ATTEMPTS,
  });
}

async function postMessage(rt: ElementalRuntime, channelId: string, body: RESTPostAPIChannelMessageJSONBody): Promise<void> {
  await withRetry(() => rest(rt).post(Routes.channelMessages(channelId), { body }), { maxAttempts: DISCORD_ATTEMPTS });
}

// ---------------------------------------------------------------------------
// Staff alerts: one per guild and problem, then quiet for a while
// ---------------------------------------------------------------------------

export const ALERT_COOLDOWN_MS = 30 * 60_000;
const ALERTS = new WeakMap<ElementalRuntime, Map<string, number>>();

/** Where staff alerts go: the staff mirror channel, else #reports. */
export function staffAlertChannel(ctx: Pick<ElCtx, "settings">): string | null {
  return ctx.settings.channels.mirror ?? ctx.settings.channels.reports ?? null;
}

/**
 * Posts text to the staff channel once per (guild, key) per cooldown, so 200
 * students hitting the same role problem make one alert, not 200. Never
 * names a student. Never throws.
 */
export async function staffAlert(ctx: ElCtx, key: string, text: string, now: () => number = Date.now): Promise<boolean> {
  const sent = ALERTS.get(ctx.rt) ?? new Map<string, number>();
  ALERTS.set(ctx.rt, sent);
  const mapKey = `${ctx.guildId}:${key}`;
  const last = sent.get(mapKey);
  if (last !== undefined && now() - last < ALERT_COOLDOWN_MS) return false;
  const channelId = staffAlertChannel(ctx);
  if (!channelId) {
    console.error(`[elemental] staff alert ${key}: no staff channel set`);
    return false;
  }
  sent.set(mapKey, now());
  try {
    await postMessage(ctx.rt, channelId, { content: text, allowed_mentions: { parse: [] } });
    return true;
  } catch (error) {
    sent.delete(mapKey);
    console.error(`[elemental] staff alert ${key} failed: ${(error as Error)?.name ?? "error"}`);
    return false;
  }
}

type RoleOutcome = "ok" | "missing_role" | "forbidden" | "failed";

/** Reports a role failure to staff (once) and logs its kind, never the person. */
async function reportRoleProblem(ctx: ElCtx, outcome: RoleOutcome, key: RoleKey, where: string): Promise<void> {
  if (outcome === "forbidden") await staffAlert(ctx, "roles_forbidden", JOIN.staffRoleForbidden);
  else if (outcome === "missing_role") await staffAlert(ctx, `role_missing_${key}`, JOIN.staffRoleMissing(key));
  else if (outcome === "failed") {
    // The student is told staff know, so staff must hear about it too.
    console.error(`[elemental] ${where}: role change failed`);
    await staffAlert(ctx, "roles_failed", JOIN.staffRoleFailed);
  }
}

async function roleCall(task: () => Promise<void>): Promise<RoleOutcome> {
  try {
    await task();
    return "ok";
  } catch (error) {
    return isForbidden(error) ? "forbidden" : "failed";
  }
}

/** Adds the Paid role unless the member already holds it. */
async function ensurePaid(ctx: ElCtx): Promise<RoleOutcome> {
  const paid = roleId(ctx.settings, "paid");
  if (!paid) return "missing_role";
  if (ctx.memberRoleIds.includes(paid)) return "ok";
  return roleCall(() => addRole(ctx.rt, ctx.guildId, ctx.userId, paid));
}

// The member's role list comes from the interaction payload, a snapshot taken
// when the button was clicked. Two quick clicks (fire, then water) would both
// see the roles from before either ran, and leave both element roles on (or,
// fire-water-fire, none). So clicks run one at a time per member, and the
// element roles the bot itself just set override the stale snapshot for a
// short while.

/** How long the bot's own element-role change outranks the interaction's snapshot. */
const RECENT_SWAP_MS = 60_000;
const PICK_LOCKS = new WeakMap<ElementalRuntime, Map<string, Promise<void>>>();
const RECENT_SWAPS = new WeakMap<ElementalRuntime, Map<string, { at: number; held: string }>>();

function perRuntime<V>(store: WeakMap<ElementalRuntime, Map<string, V>>, rt: ElementalRuntime): Map<string, V> {
  const map = store.get(rt) ?? new Map<string, V>();
  store.set(rt, map);
  return map;
}

/** Runs task after every earlier task with the same key has settled. */
async function oneAtATime(rt: ElementalRuntime, key: string, task: () => Promise<void>): Promise<void> {
  const locks = perRuntime(PICK_LOCKS, rt);
  const run = (locks.get(key) ?? Promise.resolve()).then(task);
  const tail = run.then(
    () => undefined,
    () => undefined
  );
  locks.set(key, tail);
  try {
    await run;
  } finally {
    if (locks.get(key) === tail) locks.delete(key);
  }
}

/** Element role ids the member holds: the bot's own recent change if any, else the snapshot. */
function heldElementRoles(ctx: ElCtx, now: number): Set<string> {
  const recent = perRuntime(RECENT_SWAPS, ctx.rt).get(`${ctx.guildId}:${ctx.userId}`);
  if (recent && now - recent.at < RECENT_SWAP_MS) return new Set([recent.held]);
  return new Set(elementRoleIds(ctx.settings).filter((e) => ctx.memberRoleIds.includes(e.roleId)).map((e) => e.roleId));
}

/** Adds element's role, then removes every other element role the member holds. */
async function swapElementRole(ctx: ElCtx, element: ElementKey, now: () => number = Date.now): Promise<RoleOutcome> {
  const target = roleId(ctx.settings, element);
  if (!target) return "missing_role";
  const recent = perRuntime(RECENT_SWAPS, ctx.rt);
  const key = `${ctx.guildId}:${ctx.userId}`;
  const held = heldElementRoles(ctx, now());
  // Until this swap finishes cleanly, nothing is known for sure: fall back to the snapshot.
  recent.delete(key);
  if (!held.has(target)) {
    const added = await roleCall(() => addRole(ctx.rt, ctx.guildId, ctx.userId, target));
    if (added !== "ok") return added;
  }
  for (const other of elementRoleIds(ctx.settings)) {
    if (other.element === element || !held.has(other.roleId)) continue;
    const removed = await roleCall(() => removeRole(ctx.rt, ctx.guildId, ctx.userId, other.roleId));
    if (removed !== "ok") return removed;
  }
  recent.set(key, { at: now(), held: target });
  return "ok";
}

// ---------------------------------------------------------------------------
// /join code:
// ---------------------------------------------------------------------------

function refusal(error: unknown, table: Record<string, string>): string | null {
  return error instanceof ElementalError ? (table[error.code] ?? null) : null;
}

function joinedText(result: ClaimResult | null, again: boolean): string {
  const lines: string[] = [again ? JOIN.joinedAgain : JOIN.joined];
  if (result && isElement(result.element_pick)) lines.push(JOIN.currentElement(result.element_pick));
  return lines.join("\n");
}

async function runJoin(i: ChatInputCommandInteraction, ctx: ElCtx): Promise<void> {
  const startHere = ctx.settings.channels.start_here;
  if (startHere && ctx.channelId !== startHere) {
    await notify(i, JOIN.wrongChannel(startHere));
    return;
  }

  const typed = i.options.getString("code", true);
  const code = normalizeCode(typed);
  if (!CODE.test(code)) {
    // Not a code: no database call. Say so without repeating it, and if it
    // looks like a contact, say that instead.
    const pii = refusePii({ code: typed });
    await notify(i, pii.ok ? JOIN.unknownCode : JOIN.codeLooksLikeContact);
    return;
  }

  let result: ClaimResult;
  try {
    result = await ctx.api.call<ClaimResult>(CLAIM_FN, ctx.guildId, code, ctx.userId);
  } catch (error) {
    const text = refusal(error, CLAIM_REFUSALS);
    if (!text) throw error;
    if (error instanceof ElementalError && error.code === "already_claimed") {
      await repairPaid(ctx);
    }
    await notify(i, text);
    return;
  }

  const outcome = await ensurePaid(ctx);
  if (outcome !== "ok") {
    await reportRoleProblem(ctx, outcome, "paid", "/join");
    await say(i, JOIN.rolePending);
    return;
  }
  await say(i, joinedText(result, result.already === true));
}

/**
 * Already a member of this edition (another code, or staff linked them): put
 * the Paid role back if it went missing. Best effort, quiet on failure.
 */
async function repairPaid(ctx: ElCtx): Promise<void> {
  const paid = roleId(ctx.settings, "paid");
  if (!paid || ctx.memberRoleIds.includes(paid)) return;
  try {
    const member = await ctx.api.call<ClaimResult | null>(MEMBER_GET_FN, ctx.guildId, ctx.userId);
    if (!member || member.is_staff) return;
  } catch {
    return;
  }
  const outcome = await ensurePaid(ctx);
  if (outcome !== "ok") await reportRoleProblem(ctx, outcome, "paid", "/join repair");
}

// ---------------------------------------------------------------------------
// Element picker
// ---------------------------------------------------------------------------

export function pickerMessage(): RESTPostAPIChannelMessageJSONBody {
  return {
    content: JOIN.pickerPost,
    allowed_mentions: { parse: [] },
    components: [
      {
        type: ComponentType.ActionRow,
        components: ELEMENTS.map((element) => ({
          type: ComponentType.Button as const,
          style: ButtonStyle.Secondary as const,
          label: JOIN.pickerButton(element),
          custom_id: cid(PICK_ACTION, element),
        })),
      },
    ],
  };
}

async function runPostPicker(i: ChatInputCommandInteraction, ctx: ElCtx): Promise<void> {
  const channelId = ctx.settings.channels.start_here ?? ctx.channelId;
  if (!channelId) {
    await notify(i, JOIN.pickerNoChannel);
    return;
  }
  await postMessage(ctx.rt, channelId, pickerMessage());
  await say(i, JOIN.pickerPosted(channelId));
}

// ---------------------------------------------------------------------------
// The #start-here welcome
// ---------------------------------------------------------------------------

interface ApiChannel {
  id: string;
  name?: string | null;
  type: number;
}

interface ApiMessage {
  id: string;
  content?: string;
  author?: { id?: string };
}

const WELCOME_ROOM_TYPES: Record<keyof WelcomeRooms, number> = {
  ask: ChannelType.GuildText,
  stage: ChannelType.GuildStageVoice,
  campfire: ChannelType.GuildVoice,
};

/** Letters, marks and digits only, lowercased: "🔥 campfire", "🔥-campfire" and "campfire" are one name. */
function roomKey(name: string): string {
  return name.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
}

/** The welcome's rooms in this server, by name and kind of channel; null when one is missing. */
export function welcomeRooms(channels: readonly ApiChannel[]): WelcomeRooms {
  const find = (key: keyof WelcomeRooms) =>
    channels.find((c) => c.type === WELCOME_ROOM_TYPES[key] && roomKey(c.name ?? "") === roomKey(WELCOME_ROOM_NAMES[key]))?.id ?? null;
  return { ask: find("ask"), stage: find("stage"), campfire: find("campfire") };
}

/** The newest message the bot itself wrote that is a welcome, or null. */
export function ownWelcomeId(messages: readonly ApiMessage[], botUserId: string): string | null {
  const mine = messages.filter((m) => m.author?.id === botUserId && (m.content ?? "").startsWith(WELCOME_HEADING));
  mine.sort((a, b) => (BigInt(b.id) > BigInt(a.id) ? 1 : -1));
  return mine[0]?.id ?? null;
}

/** The channel's latest 100 messages and its pins (an old welcome may be pinned). Pins are best effort. */
async function welcomeCandidates(rt: ElementalRuntime, channelId: string): Promise<ApiMessage[]> {
  const recent = (await withRetry(() => rest(rt).get(Routes.channelMessages(channelId), { query: new URLSearchParams({ limit: "100" }) }), {
    maxAttempts: DISCORD_ATTEMPTS,
  })) as ApiMessage[];
  let pinned: ApiMessage[] = [];
  try {
    const raw = (await rest(rt).get(Routes.channelMessagesPins(channelId))) as ApiMessage[] | { items?: { message: ApiMessage }[] };
    pinned = Array.isArray(raw) ? raw : (raw.items ?? []).map((p) => p.message);
  } catch {
    // Not allowed to read pins, or none: the recent messages are enough.
  }
  return [...(Array.isArray(recent) ? recent : []), ...pinned];
}

function homeButton() {
  return { type: ComponentType.Button as const, style: ButtonStyle.Link as const, label: JOIN.homeButton, url: ELEMENTAL_HOME_URL };
}

/** A private answer with the web home button under it. */
function withHomeButton(content: string) {
  return { content, components: [{ type: ComponentType.ActionRow as const, components: [homeButton()] }] };
}

/** Under the welcome: "can't see your team room?" (a private check), "contact staff" (features/ticket.ts) and the web home, where a seat gets its Discord. */
export function welcomeComponents() {
  return [
    {
      type: ComponentType.ActionRow as const,
      components: [
        { type: ComponentType.Button as const, style: ButtonStyle.Primary as const, label: JOIN.roomHelpButton, custom_id: cid(ROOM_HELP_ACTION) },
        ticketButton(),
        homeButton(),
      ],
    },
  ];
}

/**
 * "Can't see your team room?" (Big, 2026-12-05): students who joined the
 * server from an invite link, not from their seat page, are in Discord but
 * not linked to their sign-up, so no team room appears. Private answer:
 * not linked -> the two web steps and a button to the home; linked -> their
 * room (and the Paid role and the room's permissions re-applied), or why
 * there is none yet.
 */
async function runRoomHelp(i: RepliableInteraction, ctx: ElCtx): Promise<void> {
  const member = await ctx.api.call<ClaimResult | null>(MEMBER_GET_FN, ctx.guildId, ctx.userId);
  if (!member) {
    await say(i, withHomeButton(JOIN.roomHelpNotLinked(i.user.username)));
    return;
  }
  if (member.is_staff) {
    await notify(i, JOIN.roomHelpStaff);
    return;
  }
  await repairPaid(ctx);
  const team = member.team as Partial<TeamJson> | null;
  if (!team?.team_id || !isLive(team.status)) {
    await say(i, withHomeButton(JOIN.roomHelpNoTeam));
    return;
  }
  // Re-applies the room's people and permissions in the background; the answer doesn't wait.
  void enqueueTeamChannel(ctx.rt, ctx.guildId, team.team_id).catch(() => undefined);
  await notify(i, team.channel_id ? JOIN.roomHelpRoom(team.channel_id) : JOIN.roomHelpPending);
}

async function runWelcome(i: ChatInputCommandInteraction, ctx: ElCtx): Promise<void> {
  const channelId = ctx.settings.channels.start_here;
  if (!channelId) {
    await notify(i, WELCOME.noChannel);
    return;
  }
  const botUserId = ctx.rt.client.user?.id ?? ((await rest(ctx.rt).get(Routes.user("@me"))) as { id: string }).id;
  const channels = (await withRetry(() => rest(ctx.rt).get(Routes.guildChannels(ctx.guildId)), { maxAttempts: DISCORD_ATTEMPTS })) as ApiChannel[];
  const rooms = welcomeRooms(Array.isArray(channels) ? channels : []);
  // Channel links never ping; nothing else in it could.
  const body = { content: WELCOME.post(rooms), allowed_mentions: { parse: [] }, components: welcomeComponents() };
  const existing = ownWelcomeId(await welcomeCandidates(ctx.rt, channelId), botUserId);
  if (existing) {
    await withRetry(() => rest(ctx.rt).patch(Routes.channelMessage(channelId, existing), { body }), { maxAttempts: DISCORD_ATTEMPTS });
  } else {
    await postMessage(ctx.rt, channelId, body);
  }
  const missing = (Object.keys(rooms) as (keyof WelcomeRooms)[]).filter((k) => !rooms[k]).map((k) => WELCOME_ROOM_NAMES[k]);
  await say(i, [existing ? WELCOME.edited(channelId) : WELCOME.posted(channelId), ...(missing.length ? [WELCOME.missingRooms(missing)] : [])].join("\n"));
}

async function runPick(i: RepliableInteraction, ctx: ElCtx, args: string[]): Promise<void> {
  const element = (args[0] ?? "").trim().toLowerCase();
  if (!isElement(element)) {
    await notify(i, COMMON.failed);
    return;
  }
  // The database write and the role swap run as one step per member, so the
  // last click wins in both places.
  await oneAtATime(ctx.rt, `${ctx.guildId}:${ctx.userId}`, () => pickElement(i, ctx, element));
}

async function pickElement(i: RepliableInteraction, ctx: ElCtx, element: ElementKey): Promise<void> {
  try {
    await ctx.api.call(SET_ELEMENT_FN, ctx.guildId, ctx.userId, element);
  } catch (error) {
    const text = refusal(error, PICK_REFUSALS);
    if (!text) throw error;
    await notify(i, text);
    return;
  }
  const outcome = await swapElementRole(ctx, element);
  if (outcome !== "ok") {
    await reportRoleProblem(ctx, outcome, element, "el|pick");
    await say(i, JOIN.pickRolePending(element));
    return;
  }
  await say(i, JOIN.picked(element));
}

// ---------------------------------------------------------------------------
// The feature
// ---------------------------------------------------------------------------

export const feature: ElementalFeature = {
  name: "join",
  commands: [
    {
      name: "join",
      description: JOIN.commandDescription,
      options: [
        {
          type: ApplicationCommandOptionType.String,
          name: "code",
          description: JOIN.codeDescription,
          required: true,
          min_length: 4,
          max_length: 32,
        },
      ],
    },
  ],
  staffSubcommands: [
    {
      type: ApplicationCommandOptionType.Subcommand,
      name: "picker",
      description: JOIN.pickerDescription,
    },
    {
      type: ApplicationCommandOptionType.Subcommand,
      name: "welcome",
      description: WELCOME.description,
    },
  ],
  commandHandlers: {
    join: { ack: "ephemeral", run: runJoin },
    // Host only (Host always passes a gate; "host" is the only role listed).
    "el picker": { ack: "ephemeral", gate: ["host"], run: runPostPicker },
    "el welcome": { ack: "ephemeral", gate: ["host"], run: runWelcome },
  },
  actions: {
    [PICK_ACTION]: { ack: "ephemeral", run: runPick },
    // Anyone in the server, linked or not: the answer is private and names only their own room.
    [ROOM_HELP_ACTION]: { ack: "ephemeral", run: runRoomHelp },
  },
};
