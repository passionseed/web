import fs from "node:fs";
import path from "node:path";

import { Routes, type Client } from "discord.js";

import { hostAvatarPng } from "./island/host";

/**
 * The bot's look in the SHIFT server only: its guild nickname "P'Seed", a
 * guild avatar of P'Seed (island/host.ts, 256 px, nearest neighbour) and a
 * profile banner of the Elemental Hackathon key art (bot/assets/pseed-banner.jpg:
 * the sponsor cover, public/hackathon/elemental/sponsor/cover.webp, cropped to
 * Discord's 5:2 around the fire and the heap), so the island's host is who
 * posts the round, the call and the live island there.
 *
 * One call, PATCH /guilds/{guild}/members/@me with nick, avatar and banner: Discord's
 * per-server profile for the bot's own member. The global username and avatar
 * are never touched, so every other server and every DM keep the bot as it
 * is. (A DM shows the global profile; the DM cards carry P'Seed's portrait
 * themselves.)
 *
 * Idempotent: once per start, when the bot is ready, it reads its own member
 * from the cache, and does nothing when the nickname is already P'Seed and a guild
 * avatar and banner are set. So a restart never re-uploads them (Discord rate
 * limits profile changes), and a staff member who renames the bot keeps that
 * name only until the next restart. To keep a hand-made look, switch it off:
 * SHIFT_BOT_IDENTITY=off.
 *
 * Never throws: a missing permission (Change Nickname) or a rate limit is
 * logged once with its code, and the bot runs as it is.
 */

export const HOST_NICK = "P'Seed";

/** The banner file, relative to the repo root (/app in the image, which ships bot/). */
export const BANNER_FILE = "bot/assets/pseed-banner.jpg";

/** The banner JPEG: the Elemental Hackathon cover, 1600 x 640 (5:2). */
export function hostBannerJpg(): Buffer {
  return fs.readFileSync(path.join(process.cwd(), BANNER_FILE));
}

/** False when SHIFT_BOT_IDENTITY is "off": the bot then never changes its server profile. */
export function identityEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env.SHIFT_BOT_IDENTITY ?? "").trim().toLowerCase() !== "off";
}

/** What the bot's own member in the guild looks like now, as far as the cache knows. */
export interface OwnMember {
  nick: string | null;
  /** The guild avatar's hash; null when the bot uses its global avatar in this server. */
  avatar: string | null;
  /** The guild banner's hash; null when none is set in this server. */
  banner: string | null;
}

type IdentityBody = { nick: string; avatar?: string; banner?: string };

const dataUri = (bytes: Buffer, type = "image/png") => `data:${type};base64,${bytes.toString("base64")}`;

/** The PATCH body to send, or null when the bot already looks like P'Seed there. Pure, for the tests. */
export function identityPatch(me: OwnMember | null, avatarPng: () => Buffer, bannerJpg: () => Buffer): IdentityBody | null {
  const nickOk = me?.nick === HOST_NICK;
  const avatarOk = Boolean(me?.avatar);
  const bannerOk = Boolean(me?.banner);
  if (nickOk && avatarOk && bannerOk) return null;
  const body: IdentityBody = { nick: HOST_NICK };
  if (!avatarOk) body.avatar = dataUri(avatarPng());
  if (!bannerOk) body.banner = dataUri(bannerJpg(), "image/jpeg");
  return body;
}

type IdentityClient = Pick<Client, "guilds" | "rest">;

/**
 * Sets the guild nickname and avatar when they are not P'Seed yet. Returns
 * what happened: "off", "same", "set" or "failed".
 */
export async function applyIdentity(
  client: IdentityClient,
  guildId: string,
  opts: { env?: NodeJS.ProcessEnv; log?: (line: string) => void } = {}
): Promise<"off" | "same" | "set" | "failed"> {
  const log = opts.log ?? ((line: string) => console.log(line));
  if (!identityEnabled(opts.env)) return "off";
  try {
    const member = client.guilds.cache.get(guildId)?.members.me ?? null;
    const me: OwnMember | null = member
      ? { nick: member.nickname ?? null, avatar: member.avatar ?? null, banner: member.banner ?? null }
      : null;
    const body = identityPatch(me, hostAvatarPng, hostBannerJpg);
    if (!body) return "same";
    await client.rest.patch(Routes.guildMember(guildId, "@me"), { body, reason: "SHIFT High Island: the bot is P'Seed in this server" });
    const parts = ["nick", body.avatar && "avatar", body.banner && "banner"].filter(Boolean).join(", ");
    log(`[shift-quests] server profile set: ${parts} (P'Seed)`);
    return "set";
  } catch (error) {
    const e = error as { code?: unknown; status?: unknown; name?: string };
    log(`[shift-quests] server profile not changed: ${e?.code ?? e?.name ?? "unknown"}${e?.status ? ` (${e.status})` : ""}`);
    return "failed";
  }
}
