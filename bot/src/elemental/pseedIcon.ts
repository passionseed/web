import type { ElementalRuntime } from "./context";

/**
 * The PassionSeed icon as a Discord emoji, for friendly bot posts: an emoji
 * named "pseed" on the server, else one on the bot's own application (Discord
 * Developer Portal, the app's Emojis tab: usable in every server), else 🌱.
 * Looked up at most every 10 minutes per server, so an emoji uploaded later
 * shows up without a restart. Never throws.
 */
export const PSEED_EMOJI_NAME = "pseed";
export const PSEED_FALLBACK = "🌱";
const TTL_MS = 10 * 60 * 1000;

const CACHE = new WeakMap<ElementalRuntime, Map<string, { icon: string; at: number }>>();

export async function pseedIcon(rt: ElementalRuntime, guildId: string, now = Date.now()): Promise<string> {
  let cache = CACHE.get(rt);
  if (!cache) CACHE.set(rt, (cache = new Map()));
  const hit = cache.get(guildId);
  if (hit && now - hit.at < TTL_MS) return hit.icon;
  let icon = PSEED_FALLBACK;
  try {
    const own = rt.client.guilds?.cache.get(guildId)?.emojis.cache.find((e) => e.name === PSEED_EMOJI_NAME && e.available !== false);
    if (own) icon = own.toString();
    else {
      const app = rt.client.application ? await rt.client.application.emojis.fetch() : null;
      const shared = app?.find((e) => e.name === PSEED_EMOJI_NAME);
      if (shared) icon = shared.toString();
    }
  } catch (error) {
    console.warn(`[elemental] pseed emoji not looked up: ${error instanceof Error ? error.name : "unknown"}`);
  }
  cache.set(guildId, { icon, at: now });
  return icon;
}
