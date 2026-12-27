import "server-only";

import { randomBytes } from "node:crypto";

import { sha256Hex } from "@/lib/seedstack/tokens";
import { createAdminClient } from "@/utils/supabase/admin";

/**
 * Fresh proof that this browser just read a code sent to the sign-up's own
 * email, for "ไม่ใช่ Discord ของคุณ?" (discord-unlink.ts). A signed-in session
 * whose email matches is not enough on its own: whether Supabase counts an
 * email as confirmed depends on auth settings (autoconfirm), so it proves
 * nothing about the mailbox.
 *
 * The email-code verify routes issue it right after the code is spent: a
 * random value, bound to the sign-up and the account it signed in to, good
 * for ten minutes and one unlink. The raw value rides in an httpOnly cookie
 * scoped to the sign-up pages; only a hash is stored, in the same table as
 * the Discord link state (hackathon_discord_link_states, same columns). The
 * hash is domain-separated, so a link state can never pass as an unlink proof
 * or the other way round.
 */

export const UNLINK_PROOF_COOKIE = "el_discord_unlink";
export const UNLINK_PROOF_TTL_SECONDS = 10 * 60;

const TABLE = "hackathon_discord_link_states";

export function unlinkProofCookieOptions(maxAge = UNLINK_PROOF_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    // The sign-up page and its server action, nothing else.
    path: "/hackathon/join",
    maxAge,
  };
}

const plausible = (proof: unknown): proof is string => typeof proof === "string" && /^[A-Za-z0-9_-]{32,100}$/.test(proof);

const proofHash = (proof: string) => sha256Hex(`elemental-discord-unlink:${proof}`);

/** A fresh proof for this sign-up and account. The raw value goes in the cookie, never in the database. */
export async function issueUnlinkProof(registrationId: string, userId: string, now: Date = new Date()): Promise<string> {
  const proof = randomBytes(32).toString("base64url");
  const { error } = await createAdminClient()
    .from(TABLE)
    .insert({
      state_hash: proofHash(proof),
      registration_id: registrationId,
      owner_user_id: userId,
      expires_at: new Date(now.getTime() + UNLINK_PROOF_TTL_SECONDS * 1000).toISOString(),
    });
  if (error) throw new Error(`unlink proof insert failed: ${error.message}`);
  return proof;
}

/** Whether the proof is live for this sign-up and account, without spending it (the page uses it to pick a state). */
export async function unlinkProofLive(
  proof: string | null | undefined,
  registrationId: string,
  userId: string,
  now: Date = new Date(),
): Promise<boolean> {
  if (!plausible(proof)) return false;
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .select("state_hash")
    .eq("state_hash", proofHash(proof))
    .eq("registration_id", registrationId)
    .eq("owner_user_id", userId)
    .is("consumed_at", null)
    .gt("expires_at", now.toISOString());
  if (error) {
    console.error("[elemental-discord-unlink] proof check failed:", error.message);
    return false;
  }
  return (data?.length ?? 0) > 0;
}

/**
 * Spends the proof for this sign-up and account: true once, for a live
 * proof; false when unknown, for another sign-up or account, expired or
 * spent. One conditional UPDATE, so two presses can't both spend it.
 */
export async function consumeUnlinkProof(
  proof: string | null | undefined,
  registrationId: string,
  userId: string,
  now: Date = new Date(),
): Promise<boolean> {
  if (!plausible(proof)) return false;
  const stamp = now.toISOString();
  const { data, error } = await createAdminClient()
    .from(TABLE)
    .update({ consumed_at: stamp })
    .eq("state_hash", proofHash(proof))
    .eq("registration_id", registrationId)
    .eq("owner_user_id", userId)
    .is("consumed_at", null)
    .gt("expires_at", stamp)
    .select("state_hash");
  if (error) {
    console.error("[elemental-discord-unlink] proof spend failed:", error.message);
    return false;
  }
  return (data?.length ?? 0) > 0;
}
