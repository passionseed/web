import "server-only";

import { describeFailure, discordBotToken, guildFetch, type GuildConfig } from "@/lib/discord/guildJoin";

/**
 * Staff tools for SHIFT High orientation (/admin/shift/high/students): find a student in the
 * PassionSeed Discord server and give them roles, through the PassionSeed bot. The token never
 * leaves the server and is never printed; errors carry Discord's status and short body only.
 */

const REASON = "SHIFT High orientation (admin)";
/** The cohort role every SHIFT High round 1 student gets. */
export const R1_ROLE_NAME = "SHIFT High R1";
/** Team roles in the server start with this. */
export const R1_TEAM_ROLE_PREFIX = "R1 ·";

function config(): GuildConfig | null {
  const botToken = discordBotToken();
  const guildId = process.env.DISCORD_SHIFT_GUILD_ID;
  return botToken && guildId ? { botToken, guildId } : null;
}

export type GuildPerson = { id: string; username: string; displayName: string | null; nick: string | null };
export type GuildRole = { id: string; name: string };

type MemberBody = { nick?: string | null; user?: { id: string; username: string; global_name?: string | null } };

/** Members of the server whose username or nickname starts with `query`. Up to 8. */
export async function searchGuildMembers(query: string): Promise<{ ok: true; people: GuildPerson[] } | { ok: false; message: string }> {
  const c = config();
  if (!c) return { ok: false, message: "ยังไม่ได้ตั้งค่าบอท Discord" };
  const res = await guildFetch(c, `/members/search?query=${encodeURIComponent(query)}&limit=8`, { method: "GET" }, REASON);
  if (!res.ok) return { ok: false, message: await describeFailure(res) };
  const body = (await res.json()) as MemberBody[];
  return {
    ok: true,
    people: body
      .filter((m) => m.user)
      .map((m) => ({ id: m.user!.id, username: m.user!.username, displayName: m.user!.global_name ?? null, nick: m.nick ?? null })),
  };
}

/** Whether this Discord user is in the server. */
export async function isGuildMember(discordId: string): Promise<boolean | null> {
  const c = config();
  if (!c) return null;
  const res = await guildFetch(c, `/members/${discordId}`, { method: "GET" }, REASON);
  if (res.ok) return true;
  if (res.status === 404) return false;
  return null;
}

/** The R1 cohort role and the "R1 ·" team roles. */
export async function shiftHighRoles(): Promise<{ cohort: GuildRole | null; teams: GuildRole[] }> {
  const c = config();
  if (!c) return { cohort: null, teams: [] };
  const res = await guildFetch(c, "/roles", { method: "GET" }, REASON);
  if (!res.ok) return { cohort: null, teams: [] };
  const roles = ((await res.json()) as GuildRole[]).map((r) => ({ id: r.id, name: r.name }));
  return {
    cohort: roles.find((r) => r.name === R1_ROLE_NAME) ?? null,
    teams: roles.filter((r) => r.name.startsWith(R1_TEAM_ROLE_PREFIX)).sort((a, b) => a.name.localeCompare(b.name, "th")),
  };
}

export type GiveRolesResult = { ok: true } | { ok: false; notMember: boolean; message: string };

/** Adds roles to someone already in the server. */
export async function giveRoles(discordId: string, roleIds: string[]): Promise<GiveRolesResult> {
  const c = config();
  if (!c) return { ok: false, notMember: false, message: "ยังไม่ได้ตั้งค่าบอท Discord" };
  for (const roleId of roleIds) {
    const res = await guildFetch(c, `/members/${discordId}/roles/${roleId}`, { method: "PUT" }, REASON);
    if (res.status === 404) return { ok: false, notMember: true, message: "ยังไม่ได้เข้า Discord" };
    if (!res.ok) return { ok: false, notMember: false, message: await describeFailure(res) };
  }
  return { ok: true };
}
