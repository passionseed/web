import "server-only";

import { randomBytes } from "node:crypto";

import { sha256Hex } from "@/lib/seedstack/tokens";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Once a sign-up has an account (the email code made one), adding Discord to
 * it must be started by that account, not by whoever holds the pay link
 * (security review of #451). The signed-in owner asks for a state before the
 * Discord round trip: a random value, bound to the sign-up and the owner,
 * good for ten minutes and for one use. Only its sha256 is stored
 * (hackathon_discord_link_states); the raw value rides in an httpOnly cookie
 * that only /auth/callback sees, and the callback spends it before attaching
 * the Discord. A sign-up with no account yet needs no state: the pay link
 * alone can still connect Discord, as before.
 */

export const DISCORD_LINK_STATE_COOKIE = "el_discord_link";
export const DISCORD_LINK_STATE_TTL_SECONDS = 10 * 60;

export function discordLinkStateCookieOptions(maxAge = DISCORD_LINK_STATE_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax: sent on the top-level redirect back from Discord and Supabase.
    sameSite: "lax" as const,
    path: "/auth/callback",
    maxAge,
  };
}

const plausible = (state: unknown): state is string =>
  typeof state === "string" && /^[A-Za-z0-9_-]{32,100}$/.test(state);

/** A fresh state for this sign-up and its owner. The raw value goes in the cookie, never in the database. */
export async function issueDiscordLinkState(
  registrationId: string,
  ownerUserId: string,
  now: Date = new Date(),
): Promise<string> {
  const state = randomBytes(32).toString("base64url");
  const { error } = await createAdminClient()
    .from("hackathon_discord_link_states")
    .insert({
      state_hash: sha256Hex(state),
      registration_id: registrationId,
      owner_user_id: ownerUserId,
      expires_at: new Date(now.getTime() + DISCORD_LINK_STATE_TTL_SECONDS * 1000).toISOString(),
    });
  if (error) throw new Error(`discord link state insert failed: ${error.message}`);
  return state;
}

/**
 * Spends a state for this sign-up and owner: true once, for an unexpired
 * state, false otherwise (unknown, another sign-up or owner, expired or used).
 * One conditional UPDATE, so two callbacks can't both spend it.
 */
export async function consumeDiscordLinkState(
  state: string | null | undefined,
  registrationId: string,
  ownerUserId: string,
  now: Date = new Date(),
): Promise<boolean> {
  if (!plausible(state)) return false;
  const stamp = now.toISOString();
  const { data, error } = await createAdminClient()
    .from("hackathon_discord_link_states")
    .update({ consumed_at: stamp })
    .eq("state_hash", sha256Hex(state))
    .eq("registration_id", registrationId)
    .eq("owner_user_id", ownerUserId)
    .is("consumed_at", null)
    .gt("expires_at", stamp)
    .select("state_hash");
  if (error) {
    console.error("[elemental-discord] link state check failed:", error.message);
    return false;
  }
  return (data?.length ?? 0) > 0;
}
