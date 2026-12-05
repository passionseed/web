"use server";

import { cookies } from "next/headers";

import {
  DISCORD_LINK_STATE_COOKIE,
  discordLinkStateCookieOptions,
  issueDiscordLinkState,
} from "@/lib/hackathon/elemental/discord-link-state";
import { isPayToken } from "@/lib/supabase/hackathon-event-registrations";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

export type PrepareDiscordResult = { ok: true } | { ok: false; reason: "owner_session" | "error" };

/**
 * Runs right before "Connect Discord" leaves for Discord (security review of
 * #451). A sign-up with no account yet needs nothing: the pay link can still
 * connect Discord, as before. Once it has an account, only that account,
 * signed in here, may add a Discord: it gets a one-time state, bound to the
 * sign-up and itself, in an httpOnly cookie that /auth/callback spends
 * (lib/hackathon/elemental/discord-link-state.ts). Anyone else holding the
 * pay link gets "owner_session" and never reaches Discord.
 */
export async function prepareElementalDiscordLink(token: unknown): Promise<PrepareDiscordResult> {
  if (typeof token !== "string" || !isPayToken(token)) return { ok: false, reason: "error" };
  try {
    const { data: row, error } = await createAdminClient()
      .from("hackathon_event_registrations")
      .select("id, status, user_id")
      .eq("pay_token", token)
      .maybeSingle();
    if (error) throw error;
    // Unpaid or missing: the callback gives the real answer; nothing to bind.
    if (!row || row.status !== "paid" || !row.user_id) return { ok: true };

    const {
      data: { user },
    } = await (await createClient()).auth.getUser();
    if (!user || user.id !== row.user_id) return { ok: false, reason: "owner_session" };

    const state = await issueDiscordLinkState(row.id, row.user_id);
    (await cookies()).set(DISCORD_LINK_STATE_COOKIE, state, discordLinkStateCookieOptions());
    return { ok: true };
  } catch (error) {
    console.error("[elemental-discord] prepare failed:", error instanceof Error ? error.message : error);
    return { ok: false, reason: "error" };
  }
}
