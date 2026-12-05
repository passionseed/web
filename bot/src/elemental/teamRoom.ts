import { ButtonBuilder, ButtonStyle, ActionRowBuilder } from "discord.js";

import type { ElementalRuntime, ElementalSettings } from "./context";
import { ROOM } from "./copy/teamRoom";
import { cid } from "./ids";
import { ELEMENTS, TEAM_CHANNEL_STAFF, holds, isElement, isStaff, roleId, type ElementKey } from "./roles";
import { memberRolesPort } from "./staffcheck";
import { STAFF_IDS_FN, STAFF_TTL_MS } from "./teamBoard";

/**
 * Team rooms (Big, 2026-12-04): a team's text channel and voice room are
 * named after its project, and each text channel holds one pinned control
 * panel (features/teamroom.ts) with a Private/Open toggle and an optional
 * element picker.
 *
 * Names. Project names already pass the island's name check (2 to 60
 * characters, refusePii), so they may name a room. The text channel is a
 * Discord-safe slug of it (Thai kept, lowercased, anything else a dash); the
 * voice room is the name as typed. When two live teams share a slug, or a
 * server channel already has it, each of those teams gets its plot number as
 * a suffix (rocket-03, "Rocket (03)"), so names stay unique without depending
 * on who synced first. A name with nothing left after slugging falls back to
 * the plot name (fire-07). The plot name always stays in the channel topic,
 * so staff still find a team by its plot.
 *
 * Open. Stored with no migration: a room is Open while its text channel holds
 * a Paid role overwrite. Open adds that overwrite to the text channel (every
 * Paid student may read and post) and to the voice room (and connect). Staff
 * rules stay as they are: Host, Helper and Mentor keep their role overwrites
 * (voice: View, never Connect), Judge and Safety get none. Discord merges role
 * overwrites allow-over-deny, so a staff account that also holds Paid would
 * get in through Paid; every such staff account the island knows (is_staff
 * rows, elemental_bot_staff_ids) gets a member overwrite, which beats any
 * role: Judge-only or Safety-only staff are denied View, Host, Helper and
 * Mentor are denied Connect in the voice room. Open never adds a person,
 * only every Paid student, so it never makes a private adult-student space.
 */

/** Discord's cap on a channel name. */
export const CHANNEL_NAME_MAX = 100;

const pad = (slot: number) => String(slot).padStart(2, "0");

/** A Discord-safe text channel name: letters (Thai too), marks, digits, _ and -; lowercased; "" when nothing is left. */
export function channelSlug(raw: string): string {
  const slug = raw
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}_-]+/gu, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
  return [...slug].slice(0, CHANNEL_NAME_MAX - 5).join("").replace(/-+$/, "");
}

/** The voice room's name: the project name as typed, spaces collapsed. */
export function voiceName(raw: string): string {
  return [...raw.replace(/\s+/g, " ").trim()].slice(0, CHANNEL_NAME_MAX - 6).join("").trim();
}

export interface NamedTeam {
  team_id: string;
  slot: number;
  element: ElementKey;
  project_name: string;
}

export interface RoomNames {
  text: string;
  voice: string;
  topic: string;
}

/** "fire-07": element and plot. The fallback name, and always in the topic. */
export function slotName(element: ElementKey, slot: number): string {
  return `${element}-${pad(slot)}`;
}

/**
 * The names a team's rooms should have now. `others` are the live teams of
 * the edition (this one may be among them); `reserved` the names of server
 * channels that are not team rooms.
 */
export function teamRoomNames(team: NamedTeam, others: readonly NamedTeam[], reserved: ReadonlySet<string> = new Set()): RoomNames {
  const fallback = slotName(team.element, team.slot);
  const topic = ROOM.topic(team.slot, team.element, fallback);
  const base = channelSlug(team.project_name);
  const voice = voiceName(team.project_name);
  if (!base) return { text: fallback, voice: voice || fallback, topic };
  const clash = (other: NamedTeam) => {
    if (other.team_id === team.team_id) return false;
    const theirs = channelSlug(other.project_name);
    // Theirs, or theirs with a plot suffix ("rocket-03" named by another team).
    return theirs === base || (theirs !== "" && `${theirs}-${pad(other.slot)}` === base);
  };
  const dup = reserved.has(base) || others.some(clash);
  return dup ? { text: `${base}-${pad(team.slot)}`, voice: `${voice || fallback} (${pad(team.slot)})`, topic } : { text: base, voice: voice || fallback, topic };
}

// ---------------------------------------------------------------------------
// Staff guards for an Open room
// ---------------------------------------------------------------------------

export interface StaffGuards {
  /** Staff with no team-room role (Judge, Safety only) who hold Paid: denied View in an Open room. */
  hide: string[];
  /** Host, Helper or Mentor who hold Paid: denied Connect in an Open voice room. */
  noConnect: string[];
}

/** Sorts known staff by their roles now; people not in the server or without Paid need no guard. */
export function staffGuards(settings: ElementalSettings, roles: readonly (readonly [string, readonly string[] | null])[]): StaffGuards {
  const paid = roleId(settings, "paid");
  const out: StaffGuards = { hide: [], noConnect: [] };
  for (const [id, held] of roles) {
    if (!held || !isStaff(held, settings)) continue;
    if (paid && !held.includes(paid)) continue;
    if (TEAM_CHANNEL_STAFF.some((key) => holds(held, settings, key))) out.noConnect.push(id);
    else out.hide.push(id);
  }
  return out;
}

const GUARDS = new WeakMap<ElementalRuntime, Map<string, { at: number; guards: StaffGuards }>>();

/** The guild's staff guards, re-read every STAFF_TTL_MS. Throws when staff or their roles cannot be read. */
export async function guildStaffGuards(rt: ElementalRuntime, guildId: string, settings: ElementalSettings, now = Date.now()): Promise<StaffGuards> {
  let cache = GUARDS.get(rt);
  if (!cache) GUARDS.set(rt, (cache = new Map()));
  const hit = cache.get(guildId);
  if (hit && now - hit.at < STAFF_TTL_MS) return hit.guards;
  const rows = await rt.api.rows<Record<string, string>>(STAFF_IDS_FN, guildId);
  const ids = rows.map((r) => Object.values(r)[0]).filter((v): v is string => typeof v === "string");
  const port = memberRolesPort(rt, guildId);
  const roles = await Promise.all(ids.map(async (id) => [id, await port.roles(id)] as const));
  const guards = staffGuards(settings, roles);
  cache.set(guildId, { at: now, guards });
  return guards;
}

/** Tests can drop the cache. */
export function forgetStaffGuards(rt: ElementalRuntime): void {
  GUARDS.delete(rt);
}

/** Whether a text channel is Open: it holds the Paid role's overwrite. */
export function isOpenRoom(settings: ElementalSettings, channel: { roleOverwrites?: readonly string[] } | undefined): boolean {
  const paid = roleId(settings, "paid");
  return Boolean(paid && channel?.roleOverwrites?.includes(paid));
}

// ---------------------------------------------------------------------------
// The panel
// ---------------------------------------------------------------------------

/** posts kind for the pinned panel (elemental_bot_post_claim; free-form, no migration). */
export const PANEL_POST_KIND = "team_panel";

/**
 * Custom ids. el|trtoggle, el|trelem, el|trvoice and el|trkick carry no id:
 * the team is the channel the panel sits in, re-read on every press, so the
 * panel keeps working after a restart, a rename or an element change.
 * el|trelset|<team uuid> is the element select on the private answer.
 */
export const ROOM_ACTIONS = { toggle: "trtoggle", element: "trelem", elementSet: "trelset", voice: "trvoice", kick: "trkick" } as const;

/**
 * What the panel shows. The voice room's lock (Big, 2026-12-05) is its own:
 * the voice room is unlocked while it holds the Paid role's overwrite, the
 * same way the text channel is Open. Open/Private sets both; the voice
 * buttons touch the voice room only.
 */
export interface PanelState {
  open: boolean;
  voiceOpen: boolean;
}

/** Who may press the panel: the team's own members, and Host or Safety. Never other teams, never other staff. */
export function canUsePanel(
  who: { userId: string; memberRoleIds: readonly string[]; settings: ElementalSettings },
  team: { member_ids: readonly string[] },
): boolean {
  if (holds(who.memberRoleIds, who.settings, "host") || holds(who.memberRoleIds, who.settings, "safety")) return true;
  if (isStaff(who.memberRoleIds, who.settings)) return false;
  return team.member_ids.includes(who.userId);
}

export function panelRows(state: PanelState): ActionRowBuilder<ButtonBuilder>[] {
  const { open, voiceOpen } = state;
  return [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(cid(ROOM_ACTIONS.toggle))
        .setLabel(open ? ROOM.closeButton : ROOM.openButton)
        .setEmoji(open ? "🔒" : "🔓")
        .setStyle(open ? ButtonStyle.Secondary : ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(cid(ROOM_ACTIONS.element)).setLabel(ROOM.elementButton).setEmoji("🧭").setStyle(ButtonStyle.Secondary),
    ),
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(cid(ROOM_ACTIONS.voice))
        .setLabel(voiceOpen ? ROOM.voiceLockButton : ROOM.voiceUnlockButton)
        .setEmoji(voiceOpen ? "🔒" : "🔓")
        .setStyle(voiceOpen ? ButtonStyle.Primary : ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(cid(ROOM_ACTIONS.kick)).setLabel(ROOM.kickButton).setEmoji("👢").setStyle(ButtonStyle.Danger),
    ),
  ];
}

export function panelMessage(state: PanelState) {
  return { content: ROOM.panel(state), components: panelRows(state) };
}

/** The custom ids a panel from before the voice buttons lacks; the audit updates it once (channels.ts refreshPanel). */
export const PANEL_IDS = [cid(ROOM_ACTIONS.toggle), cid(ROOM_ACTIONS.voice), cid(ROOM_ACTIONS.kick)] as const;

/** The voice room members a Kick disconnects: anyone not on the team, never the bot. */
export function voiceOutsiders(connected: readonly string[], team: { member_ids: readonly string[] }, botUserId: string | null): string[] {
  return connected.filter((id) => id !== botUserId && !team.member_ids.includes(id));
}

/** Elements a team may move to: every other one. */
export function otherElements(current: ElementKey): ElementKey[] {
  return ELEMENTS.filter((e) => e !== current && isElement(e));
}
