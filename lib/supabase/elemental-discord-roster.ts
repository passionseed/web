import "server-only";

import type { User } from "@supabase/supabase-js";

import { ELEMENTAL } from "@/components/hackathon/poster/elemental/facts";
import { guildFetch } from "@/lib/discord/guildJoin";
import { elementalCommunityLinks } from "@/lib/hackathon/elemental/community-links";
import { discordErrorLabel, discordStep, rosterBucket, type DiscordStep, type RosterBucket } from "@/lib/hackathon/elemental/discord-page";
import { elementalGuild } from "@/lib/hackathon/elemental/discordJoin";
import type { TeamRoom } from "@/lib/hackathon/elemental/team-room";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { loadTeamRoom } from "@/lib/supabase/elemental-team-room";
import { homePayTokenFor } from "@/lib/supabase/hackathon-event-registrations";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Reads for the permanent Discord link (/hackathon/discord) and its staff
 * roster (/admin/hackathon/elemental/discord), HAC-117. "In the server" is
 * asked of Discord live, because discord_joined_at only says the bot added
 * them once: a student who left since still has it.
 */

const DISCORD_TIMEOUT_MS = 4000;
const SNOWFLAKE = /^\d{5,25}$/;
/** Discord's page size for GET /guilds/{id}/members. */
const MEMBER_PAGE = 1000;
const MAX_MEMBER_PAGES = 5;

/** Whether this Discord is in the event server right now; null when Discord can't be asked. */
export async function liveGuildMember(discordUserId: string): Promise<boolean | null> {
  const guild = elementalGuild();
  if (!guild || !SNOWFLAKE.test(discordUserId)) return null;
  try {
    const res = await guildFetch(
      guild.config,
      `/members/${discordUserId}`,
      { method: "GET", signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS) },
      "Elemental: Discord link check",
    );
    if (res.status === 404) return false;
    return res.ok ? true : null;
  } catch {
    return null;
  }
}

/**
 * Every member id in the event server, in a few calls (1000 a page). null when
 * Discord refuses (listing members needs the bot's Server Members intent), or
 * when the list may be partial (over MAX_MEMBER_PAGES pages, or a stuck cursor).
 */
export async function listGuildMemberIds(): Promise<Set<string> | null> {
  const guild = elementalGuild();
  if (!guild) return null;
  const ids = new Set<string>();
  let after = "0";
  try {
    for (let page = 0; page < MAX_MEMBER_PAGES; page++) {
      const res = await guildFetch(
        guild.config,
        `/members?limit=${MEMBER_PAGE}&after=${after}`,
        { method: "GET", signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS * 2) },
        "Elemental: staff Discord roster",
      );
      if (!res.ok) {
        console.error("[elemental-discord] member list failed:", res.status);
        return null;
      }
      const members = (await res.json()) as { user?: { id?: string } }[];
      for (const m of members) if (m.user?.id) ids.add(m.user.id);
      if (members.length < MEMBER_PAGE) return ids;
      const next = members[members.length - 1]?.user?.id;
      // A cursor that doesn't move would list the same page forever.
      if (!next || next === after) return null;
      after = next;
    }
    // More members than we page through: a partial list would call people
    // "left" who are in the server, so fall back to the recorded join.
    return null;
  } catch (error) {
    console.error("[elemental-discord] member list failed:", error instanceof Error ? error.message : error);
    return null;
  }
}

type RegRow = {
  id: string;
  status: string;
  team_id: string | null;
  team_name: string | null;
  user_id: string | null;
  contact_email: string | null;
  discord_user_id: string | null;
  discord_username: string | null;
  linked_at: string | null;
  discord_joined_at: string | null;
  discord_error: string | null;
  paid_at: string | null;
  hackathon_event_registration_members: { position: number; nickname: string | null; full_name: string }[] | null;
};

const REG_SELECT =
  "id, status, team_id, team_name, user_id, contact_email, discord_user_id, discord_username, linked_at, discord_joined_at, discord_error, paid_at, hackathon_event_registration_members(position, nickname, full_name)";

export type DiscordPageData = {
  token: string;
  hasAccount: boolean;
  discordUsername: string | null;
  step: DiscordStep;
  room: TeamRoom | null;
  invite: string | null;
};

/** The signed-in student's view of the permanent link; null when the account holds no paid sign-up. */
export async function loadDiscordPage(user: User): Promise<DiscordPageData | null> {
  const token = await homePayTokenFor(ELEMENTAL.slug, user.id, extractDiscordIdentity(user)?.userId ?? null);
  if (!token) return null;
  const { data, error } = await createAdminClient().from("hackathon_event_registrations").select(REG_SELECT).eq("pay_token", token).maybeSingle();
  if (error) throw error;
  const row = data as RegRow | null;
  if (!row || row.status !== "paid") return null;
  const [inServer, room] = await Promise.all([
    row.discord_user_id ? liveGuildMember(row.discord_user_id) : Promise.resolve(null),
    row.team_id
      ? loadTeamRoom(row.team_id, row.id).catch((err: unknown) => {
          console.error("[elemental-discord] team room", err);
          return null;
        })
      : Promise.resolve(null),
  ]);
  return {
    token,
    hasAccount: Boolean(row.user_id),
    discordUsername: row.discord_user_id ? row.discord_username : null,
    step: discordStep({ linked: Boolean(row.discord_user_id), joinedRecorded: Boolean(row.discord_joined_at), inServer, error: row.discord_error }),
    room,
    invite: elementalCommunityLinks().discord,
  };
}

export type RosterRow = {
  id: string;
  name: string;
  teamName: string | null;
  contactEmail: string | null;
  discordUsername: string | null;
  bucket: RosterBucket;
  reason: string | null;
  paidAt: string | null;
};

export type DiscordRoster = {
  totals: { paid: number; linked: number; joinedRecorded: number; inServerLive: number | null };
  chase: RosterRow[];
  counts: Record<RosterBucket, number>;
  live: boolean;
};

/** Every paid sign-up of the event, bucketed; `chase` holds everyone not in the server, most actionable first. */
export async function loadDiscordRoster(eventSlug: string = ELEMENTAL.slug): Promise<DiscordRoster> {
  const [regs, memberIds] = await Promise.all([
    createAdminClient().from("hackathon_event_registrations").select(REG_SELECT).eq("event_slug", eventSlug).eq("status", "paid"),
    listGuildMemberIds(),
  ]);
  if (regs.error) throw regs.error;
  const rows = (regs.data ?? []) as RegRow[];
  const counts: Record<RosterBucket, number> = { no_account: 0, no_discord: 0, not_in_server: 0, conflict: 0, ok: 0 };
  const chase: RosterRow[] = [];
  let linked = 0;
  let joinedRecorded = 0;
  let inServerLive = 0;
  for (const r of rows) {
    const input = {
      hasAccount: Boolean(r.user_id),
      linked: Boolean(r.discord_user_id),
      joinedRecorded: Boolean(r.discord_joined_at),
      inServer: memberIds && r.discord_user_id ? memberIds.has(r.discord_user_id) : null,
      error: r.discord_error,
    };
    if (input.linked) linked++;
    if (input.joinedRecorded) joinedRecorded++;
    if (input.inServer === true) inServerLive++;
    const bucket = rosterBucket(input);
    counts[bucket]++;
    if (bucket === "ok") continue;
    const first = [...(r.hackathon_event_registration_members ?? [])].sort((a, b) => a.position - b.position)[0];
    chase.push({
      id: r.id,
      name: first ? first.full_name : "(no member row)",
      teamName: r.team_name,
      contactEmail: r.contact_email,
      discordUsername: r.discord_username,
      bucket,
      reason:
        discordErrorLabel(r.discord_error) ??
        (bucket === "not_in_server"
          ? input.inServer
            ? "In the server by invite, never added by the bot (no event role)"
            : r.discord_joined_at
              ? "Left the server after joining"
              : "Join never recorded"
          : null),
      paidAt: r.paid_at,
    });
  }
  const order: RosterBucket[] = ["conflict", "not_in_server", "no_discord", "no_account"];
  chase.sort((a, b) => order.indexOf(a.bucket) - order.indexOf(b.bucket) || (a.paidAt ?? "").localeCompare(b.paidAt ?? ""));
  return {
    totals: { paid: rows.length, linked, joinedRecorded, inServerLive: memberIds ? inServerLive : null },
    chase,
    counts,
    live: Boolean(memberIds),
  };
}
