import "server-only";

import type { User } from "@supabase/supabase-js";

import { discordBotToken, guildFetch } from "@/lib/discord/guildJoin";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

/**
 * Who may open the mentors' team evidence page
 * (/hackathon/elemental/team-boards): the same people the bot puts on every
 * team board (bot/src/elemental/teamBoard.ts staffAccess), that is anyone
 * holding Host, Safety, Helper or Mentor in this edition's Discord server,
 * plus site admins. Never Judge on its own, never a student, never a problem
 * owner without a staff role.
 *
 * The person signs in to PassionSeed with Discord (or has Discord linked);
 * the server asks Discord for their roles with the bot token, and the role
 * ids come from the edition's elemental_settings row, never hardcoded.
 * There is no no-login link: it would open every team's notes to anyone
 * holding it.
 */

/** Discord roles that let a person read every team: the bot's board editors (Host, Safety) and viewers (Helper, Mentor). */
export const TEAM_VIEW_ROLES = ["host", "safety", "helper", "mentor"] as const;

export type MentorRefusal = "signed_out" | "no_discord" | "not_member" | "no_role" | "unavailable";
export type MentorAccess = { ok: true; via: "admin" | "discord" } | { ok: false; reason: MentorRefusal };

export type EditionGuild = { guildId: string; roleIds: Record<string, unknown> };

export type MentorAccessDeps = {
  isAdmin: (userId: string) => Promise<boolean>;
  guild: (edition: string) => Promise<EditionGuild | null>;
  /** The member's role ids, or "not_member" when they aren't in the server. Throws when Discord can't say. */
  memberRoles: (guildId: string, discordUserId: string) => Promise<string[] | "not_member">;
};

const SNOWFLAKE = /^\d{15,21}$/;

/** How long the page waits for Discord before it refuses (fails closed). */
export const DISCORD_TIMEOUT_MS = 5_000;

/** True when the member holds one of TEAM_VIEW_ROLES, by this edition's role ids. */
export function holdsTeamViewRole(memberRoles: readonly string[], roleIds: Record<string, unknown>): boolean {
  return TEAM_VIEW_ROLES.some((key) => {
    const id = roleIds[key];
    return typeof id === "string" && SNOWFLAKE.test(id) && memberRoles.includes(id);
  });
}

export const defaultMentorDeps: MentorAccessDeps = {
  async isAdmin(userId) {
    const supabase = await createClient();
    const { data, error } = await supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").limit(1);
    return !error && Boolean(data?.length);
  },
  async guild(edition) {
    const { data, error } = await createAdminClient()
      .from("elemental_settings")
      .select("guild_id, role_ids")
      .eq("edition", edition)
      .maybeSingle();
    if (error) throw error;
    const row = data as { guild_id: string | null; role_ids: Record<string, unknown> | null } | null;
    if (!row?.guild_id || !row.role_ids) return null;
    return { guildId: row.guild_id, roleIds: row.role_ids };
  },
  async memberRoles(guildId, discordUserId) {
    const botToken = discordBotToken();
    if (!botToken) throw new Error("not_configured");
    const res = await guildFetch(
      { botToken, guildId },
      `/members/${discordUserId}`,
      { method: "GET", signal: AbortSignal.timeout(DISCORD_TIMEOUT_MS) },
      "Elemental team boards: mentor check",
    );
    if (res.status === 404) return "not_member";
    if (!res.ok) throw Object.assign(new Error("discord"), { code: `discord_${res.status}` });
    const member = (await res.json().catch(() => null)) as { roles?: unknown } | null;
    return Array.isArray(member?.roles) ? member.roles.filter((r): r is string => typeof r === "string") : [];
  },
};

export async function checkMentorAccess(user: User | null, edition: string, deps: MentorAccessDeps = defaultMentorDeps): Promise<MentorAccess> {
  if (!user) return { ok: false, reason: "signed_out" };
  try {
    if (await deps.isAdmin(user.id)) return { ok: true, via: "admin" };

    const discord = extractDiscordIdentity(user);
    if (!discord || !SNOWFLAKE.test(discord.userId)) return { ok: false, reason: "no_discord" };

    const guild = await deps.guild(edition);
    if (!guild || !SNOWFLAKE.test(guild.guildId)) return { ok: false, reason: "unavailable" };

    const roles = await deps.memberRoles(guild.guildId, discord.userId);
    if (roles === "not_member") return { ok: false, reason: "not_member" };
    return holdsTeamViewRole(roles, guild.roleIds) ? { ok: true, via: "discord" } : { ok: false, reason: "no_role" };
  } catch (error) {
    const code = (error as { code?: string } | null)?.code ?? (error instanceof Error ? error.message : "unknown");
    console.error("[elemental mentor access] check failed", { code });
    return { ok: false, reason: "unavailable" };
  }
}
