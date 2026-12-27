import "server-only";

import { teamRoomState, type TeamRoom, type TeamRoomMate } from "@/lib/hackathon/elemental/team-room";
import { ELEMENTAL_EVENT_EDITION } from "@/lib/supabase/elemental";
import { firstName } from "@/lib/supabase/hackathon-event-registrations";
import { createAdminClient } from "@/utils/supabase/admin";

type MateRow = {
  id: string;
  discord_user_id: string | null;
  discord_joined_at: string | null;
  hackathon_event_registration_members: { position: number; nickname: string | null; full_name: string }[] | null;
};

/**
 * The team's Discord room for the hackathon home (lib/hackathon/elemental/team-room.ts).
 * Reads the paid sign-ups on the web team (first names only, as the team
 * card already shows them, plus whether each is in the Discord server) and the
 * island mirror's status and channel. Service role, server only: the caller
 * passes the signed-in student's own registration and team.
 */
export async function loadTeamRoom(teamId: string, selfRegistrationId: string): Promise<TeamRoom> {
  const db = createAdminClient();
  const [island, regs] = await Promise.all([
    db
      .from("elemental_teams")
      .select("status, discord_channel_id")
      .eq("edition", ELEMENTAL_EVENT_EDITION)
      .eq("hackathon_team_id", teamId)
      .in("status", ["channel_pending", "active"])
      .maybeSingle(),
    db
      .from("hackathon_event_registrations")
      .select("id, discord_user_id, discord_joined_at, hackathon_event_registration_members(position, nickname, full_name)")
      .eq("team_id", teamId)
      .eq("status", "paid"),
  ]);
  if (island.error) throw new Error(`elemental_teams: ${island.error.code ?? "error"} ${island.error.message}`);
  if (regs.error) throw new Error(`hackathon_event_registrations: ${regs.error.code ?? "error"} ${regs.error.message}`);
  const row = island.data as { status: string; discord_channel_id: string | null } | null;
  const mates: TeamRoomMate[] = ((regs.data ?? []) as MateRow[]).map((r) => {
    const lead = [...(r.hackathon_event_registration_members ?? [])].sort((a, b) => a.position - b.position)[0];
    return {
      name: lead ? firstName(lead) : "",
      inDiscord: Boolean(r.discord_user_id && r.discord_joined_at),
      you: r.id === selfRegistrationId,
    };
  });
  return teamRoomState({
    islandStatus: row?.status ?? null,
    channelId: row?.discord_channel_id ?? null,
    guildId: process.env.ELEMENTAL_DISCORD_GUILD_ID ?? null,
    mates,
  });
}
