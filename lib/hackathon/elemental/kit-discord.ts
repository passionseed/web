import "server-only";

import { discordBotToken } from "@/lib/discord/guildJoin";

/**
 * Posts a kit decision into the team's own Discord room, with the PassionSeed
 * bot (the one that already adds members to the Elemental server). The text
 * comes from kitDecisionMessage, which never holds an address or phone.
 * Returns false on any failure (no bot token, no access to the room); the
 * admin page then shows the text to copy instead. Logs only the HTTP status.
 */
export async function postKitDecisionToTeamRoom(channelId: string, content: string): Promise<boolean> {
  const token = discordBotToken();
  if (!token || !/^\d{5,25}$/.test(channelId)) return false;
  try {
    const res = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error(`[kit requests] team room post failed: ${res.status}`);
    return res.ok;
  } catch {
    console.error("[kit requests] team room post failed: network");
    return false;
  }
}
