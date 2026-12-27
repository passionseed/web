/**
 * The page a SHIFT High student opens from the Discord bot's "เชื่อมบัญชี"
 * button (bot/src/elemental/features/shifthigh.ts). It adds Discord to the
 * signed-in PassionSeed account (Supabase linkIdentity), so the bot can find
 * the account by Discord id (auth.identities, provider 'discord').
 * Pure helpers, shared by the page, its button and the auth callback.
 */

export const SHIFT_HIGH_DISCORD_PAGE = "/shift-high/discord";

/** Who they are on Discord, nothing more: no guilds.join, the bot is already in their server. */
export const SHIFT_HIGH_DISCORD_SCOPES = "identify,email";

export type ShiftHighDiscordOutcome = "identity_taken" | "email" | "auth";

/** /auth/callback, coming back to this page. */
export function shiftHighDiscordCallbackUrl(origin: string): string {
  const url = new URL("/auth/callback", origin);
  // OAuth must return to the origin holding the PKCE verifier cookie.
  if (url.hostname === "0.0.0.0" || url.hostname === "[::]") url.hostname = "localhost";
  url.searchParams.set("next", SHIFT_HIGH_DISCORD_PAGE);
  return url.toString();
}

/** True when `path` (with or without a query) is this page. */
export function isShiftHighDiscordPage(path: string): boolean {
  return path.split(/[?#]/)[0] === SHIFT_HIGH_DISCORD_PAGE;
}

/**
 * What the page says after a refused link: null when nothing failed (the
 * Discord is already on this same account).
 */
export function shiftHighDiscordOutcome(
  reason: "discord_identity_exists" | "discord_email" | "discord_auth",
  linkedToSelf: boolean
): ShiftHighDiscordOutcome | null {
  switch (reason) {
    case "discord_identity_exists":
      return linkedToSelf ? null : "identity_taken";
    case "discord_email":
      return "email";
    default:
      return "auth";
  }
}

export function parseShiftHighDiscordOutcome(value: unknown): ShiftHighDiscordOutcome | null {
  return value === "identity_taken" || value === "email" || value === "auth" ? value : null;
}

type Identity = { provider?: string; identity_data?: Record<string, unknown> | null };

/**
 * The account's Discord, if it has one: linked, and the name to show so a
 * student can tell a wrong Discord at a glance. Never the Discord id or email.
 */
export function discordOnAccount(identities: readonly Identity[] | null | undefined): { linked: boolean; name: string | null } {
  const discord = (identities ?? []).find((i) => i.provider === "discord");
  if (!discord) return { linked: false, name: null };
  const data = discord.identity_data ?? {};
  const claims = (data.custom_claims ?? {}) as Record<string, unknown>;
  const pick = [claims.global_name, data.full_name, data.name, data.user_name].find(
    (v): v is string => typeof v === "string" && v.trim().length > 0
  );
  return { linked: true, name: pick ? pick.trim().slice(0, 64) : null };
}
