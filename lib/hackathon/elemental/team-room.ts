/**
 * The team's Discord room, as the hackathon home explains it (Big,
 * 2026-12-05: students kept asking "ไม่เห็นช่องแชทของทีม"). The bot opens a
 * team's text and voice rooms as soon as one of its students is in the
 * Discord server (bot/src/elemental/channels.ts MIN_CHANNEL_MEMBERS); staff
 * join the room with the second student, so no student is ever alone with
 * staff. Teammates who haven't connected Discord aren't in the room yet, so
 * the card names them.
 *
 * Pure: the page passes in what lib/supabase/elemental-team-room.ts read.
 */

/** bot/src/elemental/channels.ts MIN_CHANNEL_MEMBERS (a test keeps them equal). */
export const ROOM_MIN_STUDENTS = 1;

/** A paid sign-up on the team. inDiscord: connected Discord and the bot put them in the server. */
export type TeamRoomMate = { name: string; inDiscord: boolean; you: boolean };

export type TeamRoom =
  /** The rooms exist. url: null when the server id isn't set. waitingFor: teammates not in Discord yet (never you). */
  | { state: "open"; url: string | null; waitingFor: string[] }
  /** You're in Discord; the bot's sweep (every 3 minutes) is making the rooms. */
  | { state: "opening"; waitingFor: string[] }
  /** You haven't connected Discord yet, so there is no room for you. */
  | { state: "connect" };

export function teamRoomState(input: {
  /** The island mirror's status (elemental_teams), null when the team isn't on the island yet. */
  islandStatus: string | null;
  channelId: string | null;
  guildId: string | null;
  mates: readonly TeamRoomMate[];
}): TeamRoom {
  const { mates } = input;
  if (!mates.some((m) => m.you && m.inDiscord)) return { state: "connect" };
  const waitingFor = mates.filter((m) => !m.inDiscord && !m.you).map((m) => m.name);
  if (input.islandStatus === "active" && input.channelId) {
    return { state: "open", url: input.guildId ? `https://discord.com/channels/${input.guildId}/${input.channelId}` : null, waitingFor };
  }
  return { state: "opening", waitingFor };
}
