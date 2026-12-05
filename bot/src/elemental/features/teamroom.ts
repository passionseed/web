import { ComponentType, PermissionFlagsBits } from "discord.js";

import { candidateSlots } from "../../../../lib/elemental/island/sectors";
import { ElementalError } from "../api";
import { channelPort, enqueueTeamChannel, isLive, setTeamRoomOpen, setTeamVoiceOpen, type GuildChannelPort, type TeamJson } from "../channels";
import { notify, say, type ComponentOrModal, type ElCtx, type ElementalFeature } from "../context";
import { ROOM } from "../copy/teamRoom";
import { cid, isUuid } from "../ids";
import { isElement, type ElementKey } from "../roles";
import { ROOM_ACTIONS, canUsePanel, isOpenRoom, otherElements, panelMessage, voiceOutsiders, type PanelState } from "../teamRoom";
import { postNewBoardNotice, within } from "./teamops";

/**
 * The team room panel's buttons (Big, 2026-12-04). The panel is pinned in each
 * team's text channel by the channel sync (channels.ts ensurePanel). Every
 * press re-reads the team from the channel it was pressed in, so it survives
 * restarts, renames and element changes. Only the team's own members, Host
 * and Safety may press (teamRoom.ts canUsePanel); every answer is private.
 *
 * - el|trtoggle: Private <-> Open, on the guild's channel queue
 *   (setTeamRoomOpen). The panel itself is updated to the state the room
 *   ended up in. A team with fewer than 2 students in the server stays private.
 * - el|trelem: the element picker (optional). Refused once the team has
 *   handed in with /handin (the hand-in is the team's "ship" note:
 *   elemental_bot_canvas_target answers kind 'ship' only when handin_url is set).
 * - el|trelset|<team uuid>: the picked element. The same move as
 *   /el team-set-element (new plot, category, canvas link cleared, board
 *   renamed by the sync), audited in SQL with the student as actor.
 * - el|trvoice: locks or unlocks the voice room only (Big, 2026-12-05), as
 *   the toggle does on the guild's channel queue (setTeamVoiceOpen). The
 *   text channel keeps its Open/Private state.
 * - el|trkick: locks the voice room (so nobody comes straight back) and
 *   disconnects everyone in it who is not on the team. Any member may press
 *   it. Needs Move Members on the bot's server role; without it the room is
 *   still locked and the person is told.
 * Voice presses post one line in the team's text channel (who pressed,
 * never a ping) so the whole team sees it; the panel shows the new state.
 */

export const CANVAS_TARGET_FN = "elemental_bot_canvas_target";
export const SET_ELEMENT_FN = "elemental_bot_team_set_element";

type LiveTeam = TeamJson & { slot: number };

/** The live team whose text channel this is, or null. */
async function teamOfChannel(ctx: ElCtx): Promise<LiveTeam | null> {
  if (!ctx.channelId) return null;
  const team = await ctx.api.call<TeamJson | null>("elemental_bot_team_get", ctx.guildId, null, null, ctx.channelId);
  if (!team || !isLive(team.status) || team.channel_id !== ctx.channelId || typeof team.slot !== "number") return null;
  return team as LiveTeam;
}

/** Whether the team has handed in (/handin): then its element is locked. */
export async function handedIn(ctx: Pick<ElCtx, "api" | "guildId">, teamId: string): Promise<boolean> {
  try {
    const target = await ctx.api.call<{ kind?: string } | null>(CANVAS_TARGET_FN, ctx.guildId, teamId);
    return target?.kind === "ship";
  } catch (error) {
    if (error instanceof ElementalError && error.code === "entry_not_found") return false;
    throw error;
  }
}

/** The team, when this person may use its panel; otherwise the refusal is already said. */
async function panelTeam(i: ComponentOrModal, ctx: ElCtx): Promise<LiveTeam | null> {
  const team = await teamOfChannel(ctx);
  if (!team) {
    await notify(i, ROOM.noTeam);
    return null;
  }
  if (!canUsePanel(ctx, team)) {
    await notify(i, ROOM.notYourTeam);
    return null;
  }
  return team;
}

async function runToggle(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const team = await panelTeam(i, ctx);
  if (!team) return;
  const port = channelPort(ctx.rt, ctx.guildId);
  const before = (await port.list()).find((c) => c.id === team.channel_id);
  const want = !isOpenRoom(ctx.settings, before);
  let outcome: Awaited<ReturnType<typeof setTeamRoomOpen>> | "queued";
  try {
    outcome = await within(setTeamRoomOpen(ctx.rt, ctx.guildId, team.team_id, want, port));
  } catch (error) {
    const e = error as { code?: unknown; status?: number; name?: string };
    console.error(`[elemental] team room toggle failed (${typeof e?.code === "string" ? e.code : e?.status ?? e?.name ?? "error"})`);
    await notify(i, ROOM.failed);
    return;
  }
  if (outcome === "queued") {
    await notify(i, ROOM.queued);
    return;
  }
  const state = await panelState(ctx, port, team);
  const open = state.open;
  // The panel shows the state the room ended up in.
  await say(i, { ...panelMessage(state), allowedMentions: { parse: [] } }).catch(() => undefined);
  await notify(i, open !== want ? ROOM.cannotOpen : open ? ROOM.nowOpen : ROOM.nowPrivate);
}

/** The panel's state as Discord holds it now. */
async function panelState(ctx: ElCtx, port: GuildChannelPort, team: LiveTeam): Promise<PanelState> {
  const channels = await port.list();
  const byId = (id: string | null | undefined) => (id ? channels.find((c) => c.id === id) : undefined);
  return { open: isOpenRoom(ctx.settings, byId(team.channel_id)), voiceOpen: isOpenRoom(ctx.settings, byId(team.voice_channel_id)) };
}

/** One line in the team's text channel for the whole team; a mention there never pings. */
async function announce(port: GuildChannelPort, channelId: string, content: string): Promise<void> {
  await port.send(channelId, { content, allowedMentions: { parse: [] } }).catch((error: unknown) => {
    console.warn(`[elemental] team panel line not posted (${logCode(error)})`);
  });
}

function logCode(error: unknown): string {
  const e = error as { code?: unknown; status?: number; name?: string };
  return typeof e?.code === "string" ? e.code : String(e?.status ?? e?.name ?? "error");
}

/** The team's voice room id, when Discord still has it. */
async function voiceRoomOf(port: GuildChannelPort, team: LiveTeam): Promise<string | null> {
  const id = team.voice_channel_id;
  return id && (await port.list()).some((c) => c.id === id) ? id : null;
}

async function runVoiceToggle(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const team = await panelTeam(i, ctx);
  if (!team) return;
  const port = channelPort(ctx.rt, ctx.guildId);
  if (!(await voiceRoomOf(port, team))) {
    await notify(i, ROOM.noVoice);
    return;
  }
  const want = !(await panelState(ctx, port, team)).voiceOpen;
  let outcome: Awaited<ReturnType<typeof setTeamVoiceOpen>> | "queued";
  try {
    outcome = await within(setTeamVoiceOpen(ctx.rt, ctx.guildId, team.team_id, want, port));
  } catch (error) {
    console.error(`[elemental] team voice toggle failed (${logCode(error)})`);
    await notify(i, ROOM.failed);
    return;
  }
  if (outcome === "queued") {
    await notify(i, ROOM.queued);
    return;
  }
  const after = await panelState(ctx, port, team);
  await say(i, { ...panelMessage(after), allowedMentions: { parse: [] } }).catch(() => undefined);
  if (after.voiceOpen !== want) {
    await notify(i, ROOM.cannotOpenVoice);
    return;
  }
  await announce(port, team.channel_id!, want ? ROOM.voiceOpenedBy(ctx.userId) : ROOM.voiceLockedBy(ctx.userId));
}

async function runKick(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const team = await panelTeam(i, ctx);
  if (!team) return;
  const port = channelPort(ctx.rt, ctx.guildId);
  const voiceId = await voiceRoomOf(port, team);
  if (!voiceId) {
    await notify(i, ROOM.noVoice);
    return;
  }
  // Lock first, so nobody who is taken out can walk straight back in.
  const wasOpen = (await panelState(ctx, port, team)).voiceOpen;
  if (wasOpen) {
    try {
      const locked = await within(setTeamVoiceOpen(ctx.rt, ctx.guildId, team.team_id, false, port));
      if (locked === "queued") console.warn("[elemental] team voice lock still queued at a kick");
    } catch (error) {
      console.error(`[elemental] team voice lock before kick failed (${logCode(error)})`);
      await notify(i, ROOM.failed);
      return;
    }
    await say(i, { ...panelMessage(await panelState(ctx, port, team)), allowedMentions: { parse: [] } }).catch(() => undefined);
  }

  const connected = port.voiceMembers ? await port.voiceMembers(voiceId).catch(() => null) : null;
  const outsiders = voiceOutsiders(connected ?? [], team, port.botUserId());
  const canMove = Boolean(port.disconnect) && (!port.botHas || (await port.botHas(PermissionFlagsBits.MoveMembers)));
  if (outsiders.length === 0 || !canMove) {
    if (wasOpen) await announce(port, team.channel_id!, ROOM.voiceLockedBy(ctx.userId));
    await notify(i, outsiders.length === 0 ? ROOM.noOutsiders : ROOM.kickNoPermission);
    return;
  }
  const reason = ROOM.kickReason(team.slot);
  const results = await Promise.allSettled(outsiders.map((id) => port.disconnect!(voiceId, id, reason)));
  const failed = results.filter((r) => r.status === "rejected").length;
  for (const r of results) if (r.status === "rejected") console.error(`[elemental] team voice kick failed (${logCode(r.reason)})`);
  const done = outsiders.length - failed;
  await announce(port, team.channel_id!, failed ? ROOM.kickPartial(ctx.userId, done, failed) : ROOM.kickedBy(ctx.userId, done));
}

async function runElementAsk(i: ComponentOrModal, ctx: ElCtx): Promise<void> {
  const team = await panelTeam(i, ctx);
  if (!team) return;
  if (await handedIn(ctx, team.team_id)) {
    await notify(i, ROOM.elementLocked);
    return;
  }
  await say(i, {
    content: ROOM.pickElement(team.element),
    components: [
      {
        type: ComponentType.ActionRow,
        components: [
          {
            type: ComponentType.StringSelect,
            custom_id: cid(ROOM_ACTIONS.elementSet, team.team_id),
            placeholder: ROOM.pickPlaceholder,
            options: otherElements(team.element).map((e) => ({ label: ROOM.elementOption(e), value: e })),
          },
        ],
      },
    ],
  });
}

async function runElementSet(i: ComponentOrModal, ctx: ElCtx, args: string[]): Promise<void> {
  const [teamId] = args;
  const picked = "values" in i && Array.isArray(i.values) ? i.values[0] : null;
  if (!isUuid(teamId) || !isElement(picked)) {
    await say(i, { content: ROOM.stale, components: [] });
    return;
  }
  const team = await panelTeam(i, ctx);
  if (!team) return;
  if (team.team_id !== teamId) {
    await say(i, { content: ROOM.stale, components: [] });
    return;
  }
  if (await handedIn(ctx, team.team_id)) {
    await say(i, { content: ROOM.elementLocked, components: [] });
    return;
  }
  const element: ElementKey = picked;
  if (team.element === element) {
    await say(i, { content: ROOM.sameElement(element), components: [] });
    return;
  }
  const moved = await ctx.api.call<TeamJson & { old_slot: number; old_element: ElementKey; changed: boolean }>(
    SET_ELEMENT_FN,
    ctx.guildId,
    ctx.userId,
    team.slot,
    element,
    candidateSlots(element),
  );
  if (!moved.changed || typeof moved.slot !== "number") {
    await say(i, { content: ROOM.sameElement(element), components: [] });
    return;
  }
  // As /el team-set-element: the sync moves both rooms and renames the board; then "link a canvas on the new board".
  const synced = enqueueTeamChannel(ctx.rt, ctx.guildId, moved.team_id);
  const notice = postNewBoardNotice(ctx.rt, ctx.guildId, moved.team_id);
  const channel = await within(synced);
  if (channel !== "queued") await within(notice, 2_000);
  await say(i, { content: ROOM.elementChanged({ from: moved.old_element, to: moved.element, slot: moved.slot }), components: [] });
}

export const feature: ElementalFeature = {
  name: "teamroom",
  actions: {
    // No staff gate: students press these. canUsePanel checks the team, Host and Safety.
    [ROOM_ACTIONS.toggle]: { ack: "update", run: runToggle },
    [ROOM_ACTIONS.element]: { ack: "ephemeral", run: runElementAsk },
    [ROOM_ACTIONS.elementSet]: { ack: "update", run: runElementSet },
    [ROOM_ACTIONS.voice]: { ack: "update", run: runVoiceToggle },
    [ROOM_ACTIONS.kick]: { ack: "update", run: runKick },
  },
};
