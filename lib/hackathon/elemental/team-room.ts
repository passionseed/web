/**
 * The team's Discord room, as the hackathon home explains it (Big,
 * 2026-12-05: students kept asking "ไม่เห็นช่องแชทของทีม"). The bot opens a
 * team's text and voice rooms only once at least 2 of its students are in the
 * Discord server (bot/src/elemental/channels.ts MIN_CHANNEL_MEMBERS: never one
 * student alone with staff). On 5 Dec, 31 teams waited because only one
 * member had connected Discord, and nothing told them why.
 *
 * Pure: the page passes in what lib/supabase/elemental-team-room.ts read.
 */

/** bot/src/elemental/channels.ts MIN_CHANNEL_MEMBERS (a test keeps them equal). */
export const ROOM_MIN_STUDENTS = 2;

/** A paid sign-up on the team. inDiscord: connected Discord and the bot put them in the server. */
export type TeamRoomMate = { name: string; inDiscord: boolean; you: boolean };

export type TeamRoom =
  /** The rooms exist and this team can see them. url: null when the server id isn't set. */
  | { state: "open"; url: string | null }
  /** Enough students are in Discord; the bot's sweep (every 3 minutes) is making the rooms. */
  | { state: "opening" }
  /** Fewer than 2 in Discord. waitingFor: teammates (not you) who still have to connect. */
  | { state: "waiting"; inDiscord: number; waitingFor: string[]; youInDiscord: boolean }
  /** The only paid person on the team: no room until someone joins. */
  | { state: "alone" };

export function teamRoomState(input: {
  /** The island mirror's status (elemental_teams), null when the team isn't on the island yet. */
  islandStatus: string | null;
  channelId: string | null;
  guildId: string | null;
  mates: readonly TeamRoomMate[];
}): TeamRoom {
  const { mates } = input;
  if (mates.length < ROOM_MIN_STUDENTS) return { state: "alone" };
  const inDiscord = mates.filter((m) => m.inDiscord).length;
  if (inDiscord < ROOM_MIN_STUDENTS) {
    return {
      state: "waiting",
      inDiscord,
      waitingFor: mates.filter((m) => !m.inDiscord && !m.you).map((m) => m.name),
      youInDiscord: mates.some((m) => m.you && m.inDiscord),
    };
  }
  if (input.islandStatus === "active" && input.channelId) {
    return { state: "open", url: input.guildId ? `https://discord.com/channels/${input.guildId}/${input.channelId}` : null };
  }
  return { state: "opening" };
}
