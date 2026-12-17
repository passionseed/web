import type { UserContextMenuCommandInteraction } from "discord.js";

import { say, type ElCtx, type ElementalFeature } from "../context";
import { TEAM_LOOKUP } from "../copy/teamlookup";
import { isElement, type ElementKey, type StaffRole } from "../roles";

/**
 * "ทีมของคนนี้": right-click a member > Apps. Staff see which team the member
 * is on: plot, project, element, the team's rooms, members (mentions that
 * never ping), mentor talks, tester entries, the last board edit, hand-in, and
 * a link to the team-boards page. Always ephemeral.
 *
 * Gate: Host, Safety, Helper, Mentor, the people who can read every team
 * board. Never Judge alone, never students. SQL audits every lookup.
 * The answer is built from an allowlist of fields: never a student's name,
 * school, contact or registration id.
 */

export const TEAM_LOOKUP_COMMAND = "ทีมของคนนี้";
/** Host always passes; these are the rest. */
export const LOOKUP_GATE: readonly StaffRole[] = ["safety", "helper", "mentor"];
export const LOOKUP_FN = "elemental_bot_team_lookup";
export const TEAM_BOARDS_URL = "https://passionseed.org/hackathon/elemental/team-boards";
/** Discord's cap is 2000; leave room. */
export const LOOKUP_BUDGET = 1_900;

/** What elemental_bot_team_lookup returns. */
export interface LookupReply {
  claimed: boolean;
  is_staff?: boolean;
  team?: {
    slot?: number | null;
    element?: string | null;
    project_name?: string | null;
    channel_id?: string | null;
    voice_channel_id?: string | null;
    member_ids?: unknown[];
  } | null;
  mentor?: {
    accepted?: number;
    next?: { slot?: string; mentor_name?: string | null; status?: string; room?: number | null } | null;
  };
  testers?: number;
  board_edited_at?: string | null;
  handin_at?: string | null;
  handin_late?: boolean;
}

const SNOWFLAKE = /^\d{17,20}$/;
const snowflake = (v: unknown): string | null => (typeof v === "string" && SNOWFLAKE.test(v) ? v : null);
const count = (v: unknown): number => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : 0);
const time = (v: unknown): string | null => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);

function clip(text: string): string {
  return text.length <= LOOKUP_BUDGET ? text : `${text.slice(0, LOOKUP_BUDGET - 1)}…`;
}

/** The answer for one target, from an allowlist of fields only. */
export function lookupText(userId: string, reply: LookupReply | null, testerCap: number): string {
  if (!reply || reply.claimed !== true) return TEAM_LOOKUP.notClaimed(userId);
  const team = reply.team;
  if (!team) return reply.is_staff ? TEAM_LOOKUP.staff(userId) : TEAM_LOOKUP.noTeam(userId);

  const slot = typeof team.slot === "number" && Number.isInteger(team.slot) ? team.slot : null;
  const element: ElementKey | null = isElement(team.element) ? team.element : null;
  const name = (typeof team.project_name === "string" ? team.project_name : "").slice(0, 80);
  const members = (Array.isArray(team.member_ids) ? team.member_ids : []).map(snowflake).filter((id): id is string => Boolean(id));

  const next = reply.mentor?.next;
  const nextSlot = time(next?.slot);
  const status = next?.status === "pending" || next?.status === "confirmed" ? next.status : null;
  const room = typeof next?.room === "number" && Number.isInteger(next.room) ? next.room : null;
  const mentorName = (typeof next?.mentor_name === "string" ? next.mentor_name : "").slice(0, 60);

  const boardAt = time(reply.board_edited_at);
  const handinAt = time(reply.handin_at);

  const lines = [
    TEAM_LOOKUP.head(slot, name, element),
    TEAM_LOOKUP.rooms(snowflake(team.channel_id), snowflake(team.voice_channel_id)),
    TEAM_LOOKUP.members(members),
    TEAM_LOOKUP.mentorAccepted(count(reply.mentor?.accepted)),
    nextSlot && status ? TEAM_LOOKUP.mentorNext(nextSlot, mentorName, status, room) : TEAM_LOOKUP.mentorNone,
    TEAM_LOOKUP.testers(count(reply.testers), testerCap),
    boardAt ? TEAM_LOOKUP.boardEdited(boardAt) : TEAM_LOOKUP.boardNever,
    handinAt ? TEAM_LOOKUP.handedIn(handinAt, reply.handin_late === true) : TEAM_LOOKUP.notHandedIn,
    TEAM_LOOKUP.boards(element ? `${TEAM_BOARDS_URL}?el=${element}` : TEAM_BOARDS_URL),
  ];
  return clip(lines.join("\n"));
}

async function runLookup(i: UserContextMenuCommandInteraction, ctx: ElCtx): Promise<void> {
  const target = i.targetUser;
  if (target.bot) return say(i, TEAM_LOOKUP.bot);
  const reply = await ctx.api.call<LookupReply | null>(LOOKUP_FN, ctx.guildId, ctx.userId, target.id);
  // say() never lets a mention ping (allowedMentions parse: []); set here too so it cannot drift.
  await say(i, { content: lookupText(target.id, reply, ctx.settings.testerCap), allowedMentions: { parse: [] } });
}

export const feature: ElementalFeature = {
  name: "teamlookup",
  userCommands: {
    [TEAM_LOOKUP_COMMAND]: { ack: "ephemeral", gate: LOOKUP_GATE, run: runLookup },
  },
};
