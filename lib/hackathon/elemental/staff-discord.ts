/**
 * Posts one line to staff on Discord as the PassionSeed bot, in #admin-chat on the
 * Passion Seed server. Reuses DISCORD_BOT_TOKEN, so a new form needs no new secret.
 * Used by the Demo Day guest form and the gallery's contact form.
 */

/** #admin-chat, Passion Seed server. */
export const ADMIN_CHAT_CHANNEL_ID = "1289134224624058398";

const DISCORD_API = "https://discord.com/api/v10";
const TIMEOUT_MS = 4000;

export type StaffPost = "sent" | "skipped" | "failed";

/**
 * Text typed on a public form, made inert: markdown escaped, no mentions (`@`, `<@id>`,
 * `<#channel>`), and no clickable links, so a name can't phish staff with a URL.
 */
export function plain(text: string): string {
  return text
    .replace(/([\\`*_~|<>#\[\]()])/g, "\\$1")
    .replace(/@/g, "@\u200b")
    .replace(/:\/\//g, ":\u200b//");
}

/** Never throws, never logs the content. `source` names the caller in the server log. */
export async function postToStaffChat(content: string, { source, channelId }: { source: string; channelId?: string }): Promise<StaffPost> {
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token) return "skipped";
  try {
    const res = await fetch(`${DISCORD_API}/channels/${channelId || ADMIN_CHAT_CHANNEL_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
      // flags 4 = SUPPRESS_EMBEDS: no link previews.
      body: JSON.stringify({ content, allowed_mentions: { parse: [] }, flags: 4 }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.ok) return "sent";
    console.error(`[${source}] discord post failed`, res.status);
    return "failed";
  } catch (error) {
    console.error(`[${source}] discord post failed`, error instanceof Error ? error.name : "error");
    return "failed";
  }
}
