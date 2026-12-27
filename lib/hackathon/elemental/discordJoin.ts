import type { User } from "@supabase/supabase-js";

import {
  discordBotToken,
  discordTokenOwner,
  joinGuildWithRoles,
  type GuildJoinResult,
} from "@/lib/discord/guildJoin";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { claimIslandConflict, syncElementalMemberQuietly } from "@/lib/supabase/elemental-bridge";
import { homePayTokenFor, unclaimedPaidTokenForEmail } from "@/lib/supabase/hackathon-event-registrations";
import { createAdminClient } from "@/utils/supabase/admin";

import { consumeDiscordLinkState } from "./discord-link-state";
import { isServerLimitError, type ElementalDiscordOutcome } from "./discordLink";
import { notifyElementalIslandConflict } from "./notify";

/**
 * Server side of "Connect Discord" on a paid Elemental sign-up page. Right
 * after the Discord OAuth exchange, in one pass:
 *   1. the sign-up is linked to the PassionSeed account Discord signed into
 *      (hackathon_event_registrations.user_id), which is then exempt from
 *      the onboard (public.has_hackathon_registration)
 *   2. the bot adds them to the hackathon Discord server with the event role
 *   3. that Discord account becomes an Elemental island member
 *      (elemental_sync_member_from_registration), so they never type a
 *      /join code. It runs before the guild join, and the join waits for its
 *      answer:
 *      - state 'conflict' (the Discord account already holds another paid
 *        sign-up's seat): no join, the page says to ask staff (never
 *        success), and staff get one ping with the registration id only,
 *        claimed in one conditional update (elemental_claim_island_conflict)
 *        so concurrent callbacks ping once;
 *      - a database error: not confirmed, so no join either; the page says
 *        to try again or contact staff ("error"). Pressing the button again
 *        retries it.
 * Every step is idempotent, so pressing the button again is always safe.
 *
 * Env: ELEMENTAL_DISCORD_GUILD_ID and ELEMENTAL_DISCORD_ROLE_ID. Without
 * them the account still links and the page falls back to the invite link.
 */

type LinkRow = {
  id: string;
  status: string;
  user_id: string | null;
  discord_user_id: string | null;
  linked_at: string | null;
  discord_joined_at: string | null;
  discord_error: string | null;
  nickname: string | null;
};

export { ISLAND_CONFLICT_ERROR, isServerLimitError } from "./discordLink";

export function elementalGuild() {
  const botToken = discordBotToken();
  const guildId = process.env.ELEMENTAL_DISCORD_GUILD_ID;
  const roleId = process.env.ELEMENTAL_DISCORD_ROLE_ID;
  return botToken && guildId && roleId ? { config: { botToken, guildId }, roleId } : null;
}

async function loadRow(token: string): Promise<LinkRow | null> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("id, status, user_id, discord_user_id, linked_at, discord_joined_at, discord_error, hackathon_event_registration_members(position, nickname, full_name)")
    .eq("pay_token", token)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const first = [...(data.hackathon_event_registration_members ?? [])].sort((a, b) => a.position - b.position)[0];
  return {
    id: data.id,
    status: data.status,
    user_id: data.user_id,
    discord_user_id: data.discord_user_id,
    linked_at: data.linked_at,
    discord_joined_at: data.discord_joined_at,
    discord_error: (data as { discord_error?: string | null }).discord_error ?? null,
    nickname: first ? first.nickname || first.full_name.split(" ")[0] : null,
  };
}

/** The sign-up, or null when it's missing or can't be read (logged). */
async function readSignUp(token: string): Promise<LinkRow | null> {
  try {
    return await loadRow(token);
  } catch (error) {
    console.error("[elemental-discord] failed to load sign-up:", error instanceof Error ? error.message : error);
    return null;
  }
}

/**
 * The sign-up made its account with the email code and has no Discord yet:
 * Discord comes in as a second account (its email differs from the
 * sign-up's), so it joins the server but the sign-up stays with the email
 * account. That second account then counts as the sign-up's owner
 * (research-owner.ts), so it's only allowed when the owner started it
 * (discord-link-state.ts): never on the pay link alone.
 */
function discordJoinsSecondAccount(row: LinkRow, userId: string): boolean {
  return Boolean(row.user_id && row.user_id !== userId && !row.discord_user_id);
}

/** Why this sign-up can't be linked to `userId`, or null when it can. */
function linkBlocker(row: LinkRow, userId: string): ElementalDiscordOutcome | null {
  if (row.status === "cancelled") return "error";
  if (row.status !== "paid") return "not_paid";
  if (row.user_id && row.user_id !== userId && !discordJoinsSecondAccount(row, userId)) return "taken";
  return null;
}

/**
 * Compare-and-set on the row just read, so two accounts can't both claim it.
 * Plain eq/is filters only, never or=: PostgREST before 14.4 re-applies an
 * or= filter to the RETURNING row and fails with 42703 "column
 * hackathon_event_registrations.user_id does not exist" (supabase/supabase#47283).
 * That broke every link 29-30 Nov 2026.
 */
function claimSignUp(row: LinkRow, userId: string, discord: { userId: string; username: string | null }) {
  const table = createAdminClient().from("hackathon_event_registrations");
  const discordFields = { discord_user_id: discord.userId, discord_username: discord.username };
  if (discordJoinsSecondAccount(row, userId)) {
    // The sign-up stays with its email account; only the Discord fields are added.
    return table
      .update(discordFields)
      .eq("id", row.id)
      .eq("status", "paid")
      .eq("user_id", row.user_id as string)
      .is("discord_user_id", null);
  }
  // Still unclaimed, or already this account's when they press it again.
  const claim = table
    .update({ ...discordFields, user_id: userId, linked_at: row.linked_at ?? new Date().toISOString() })
    .eq("id", row.id)
    .eq("status", "paid");
  return row.user_id ? claim.eq("user_id", row.user_id) : claim.is("user_id", null);
}

export async function joinElementalGuild(input: {
  discordUserId: string;
  accessToken: string | null;
  nickname: string | null;
}): Promise<GuildJoinResult> {
  const guild = elementalGuild();
  if (!guild) {
    return { ok: false, state: "not_configured", message: "ELEMENTAL_DISCORD_GUILD_ID, ELEMENTAL_DISCORD_ROLE_ID or bot token missing" };
  }
  return joinGuildWithRoles({
    config: guild.config,
    discordUserId: input.discordUserId,
    roleIds: async () => [guild.roleId],
    accessToken: input.accessToken,
    nickname: input.nickname,
    reason: "Elemental hackathon sign-up",
    logTag: "elemental-discord",
  });
}

/**
 * Called from /auth/callback right after the Discord OAuth exchange.
 * `linkState` is the owner's one-time state from the httpOnly cookie
 * (discord-link-state.ts); a sign-up that already has an account accepts a
 * Discord on a different account only with it.
 */
export async function completeElementalDiscordLink(input: {
  token: string;
  user: User;
  providerToken: string | null | undefined;
  linkState?: string | null;
}): Promise<ElementalDiscordOutcome> {
  let row = await readSignUp(input.token);
  if (!row) return "error";
  const discord = extractDiscordIdentity(input.user);

  // This Discord is already the sign-up's own (HAC-117): proving it again only
  // puts it back in the server. Nothing to claim, so no owner state is
  // needed, whichever PassionSeed account the Discord signed into.
  if (discord && isLinkedDiscord(row, discord.userId)) return finishJoin(row, discord.userId, input.providerToken);

  const blocked = linkBlocker(row, input.user.id);
  if (blocked) return blocked;
  if (!discord) return "no_discord";

  const secondAccount = discordJoinsSecondAccount(row, input.user.id);
  // Spent before any write: the owner started this, for this sign-up, in the last ten minutes, once.
  if (secondAccount && !(await consumeDiscordLinkState(input.linkState, row.id, row.user_id as string))) {
    return "owner_session";
  }
  const { data: linked, error } = await claimSignUp(row, input.user.id, discord).select("id").maybeSingle();
  if (error) {
    console.error("[elemental-discord] failed to link sign-up:", error.message);
    return "error";
  }
  if (!linked) {
    // The row changed between the read and the write. A second callback for
    // this same account (two tabs, a double press) may have linked it first,
    // which is fine; anything else gets the answer a fresh read gives.
    const fresh = await readSignUp(input.token);
    if (!fresh) return "error";
    if (fresh.status !== "paid") return linkBlocker(fresh, input.user.id) ?? "error";
    const mine = secondAccount ? fresh.discord_user_id === discord.userId : fresh.user_id === input.user.id;
    if (!mine) {
      const lost = linkBlocker(fresh, input.user.id);
      if (lost) return lost;
      console.error("[elemental-discord] link matched no row, yet the sign-up is still paid and unclaimed");
      return "error";
    }
    row = fresh;
  }

  return finishJoin(row, discord.userId, input.providerToken);
}

/** A paid sign-up whose stored Discord is exactly this one. */
function isLinkedDiscord(row: LinkRow, discordUserId: string): boolean {
  return row.status === "paid" && row.discord_user_id === discordUserId;
}

/**
 * The linked sign-up's island seat, then the server. Idempotent: run again
 * by every press, and by the permanent link to put a student who left (or
 * whose first join failed) back in the server.
 */
async function finishJoin(row: LinkRow, discordUserId: string, providerToken: string | null | undefined): Promise<ElementalDiscordOutcome> {
  // The island seat first: an account that already holds another sign-up's
  // seat must not be told it worked, and must not be added again.
  const island = await syncElementalMemberQuietly(row.id);
  // Unconfirmed is not success: without the island's answer this could be a
  // second sign-up's account, so no guild join and a neutral "try again".
  if (island === "error") return "error";
  if (island === "conflict") {
    // One ping per sign-up, not one per press or per concurrent callback.
    if (await claimIslandConflict(row.id)) await notifyElementalIslandConflict(row.id);
    return "conflict";
  }

  const owner = await discordTokenOwner(providerToken);
  const result = await joinElementalGuild({
    discordUserId,
    accessToken: owner === discordUserId ? providerToken ?? null : null,
    nickname: row.nickname,
  });

  const update = result.ok
    ? { discord_joined_at: row.discord_joined_at ?? new Date().toISOString(), discord_error: null }
    : { discord_error: result.state === "not_member" ? "not_in_server" : result.message.slice(0, 300) };
  // Recorded only while this sign-up is still paid and still this Discord's:
  // a parallel unlink or relink in between must not be overwritten.
  const { error: saveError } = await createAdminClient()
    .from("hackathon_event_registrations")
    .update(update)
    .eq("id", row.id)
    .eq("status", "paid")
    .eq("discord_user_id", discordUserId);
  if (saveError) console.error("[elemental-discord] failed to record Discord state:", saveError.message);

  if (result.ok) return "joined";
  if (result.state === "not_member") return "not_member";
  // Only the student can fix this one (leave a server), so say so instead of "try again".
  if (isServerLimitError(result.message)) return "server_limit";
  console.error("[elemental-discord] guild join failed:", result.message);
  return "error";
}

/**
 * The permanent link's half of the callback (HAC-117): the student signed in
 * with Discord on /hackathon/discord, so find their paid sign-up by the
 * account or the Discord (or, never claimed, by the verified email) and finish it. null when the account has no seat
 * (the page explains), or when it wasn't a Discord sign-in.
 */
export async function completeElementalDiscordFromAccount(input: {
  user: User;
  providerToken: string | null | undefined;
  eventSlug: string;
}): Promise<ElementalDiscordOutcome | null> {
  const discord = extractDiscordIdentity(input.user);
  if (!discord) return null;
  let token: string | null;
  try {
    token = await homePayTokenFor(input.eventSlug, input.user.id, discord.userId);
    // Paid but never signed in: the one unclaimed sign-up under this account's verified email.
    if (!token && input.user.email_confirmed_at) token = await unclaimedPaidTokenForEmail(input.eventSlug, input.user.email);
  } catch (error) {
    console.error("[elemental-discord] seat lookup failed:", error instanceof Error ? error.message : error);
    return "error";
  }
  if (!token) return null;
  return completeElementalDiscordLink({ token, user: input.user, providerToken: input.providerToken });
}
