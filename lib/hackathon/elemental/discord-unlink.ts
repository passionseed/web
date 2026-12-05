import "server-only";

import type { User } from "@supabase/supabase-js";

import { describeFailure, guildFetch } from "@/lib/discord/guildJoin";
import { checkRateLimit } from "@/lib/expert-interview/rate-limiter";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

import { consumeUnlinkProof, unlinkProofLive } from "./discord-unlink-proof";
import { elementalGuild } from "./discordJoin";

/**
 * "ไม่ใช่ Discord ของคุณ?" on a paid Elemental sign-up: undo a Discord that
 * was connected by mistake, usually a friend's Discord still signed in on a
 * shared device when the student pressed "เชื่อม Discord". That moved the
 * sign-up to the friend's account and put the friend's Discord on the
 * student's island team (completeElementalDiscordLink, discordJoin.ts).
 *
 * Proof of ownership is the sign-up's own email (contact_email), the same
 * anchor the email code uses: the viewer must be signed in to the account
 * for that address AND hold a fresh, one-use proof that they just read a
 * code sent there (discord-unlink-proof.ts), bound to this sign-up and that
 * account. A confirmed email on the session alone is not proof (Supabase may
 * autoconfirm sign-ups), and the pay link alone never unlinks: anyone holding
 * it could then take the seat.
 *
 * Undoing it, as staff did by hand on 5 Dec 2026:
 *   1. the sign-up goes to the contact-email account, and its Discord fields
 *      are cleared (compare-and-set on the row as read, like claimSignUp);
 *   2. the old Discord's island member row loses its team (team_id null). The
 *      row is kept, so when the right Discord links, the island sync returns
 *      'relinked' and restores the team and element pick. A trigger sets the
 *      team's reconcile_at and the bot drops the old Discord from the room;
 *   3. an elemental_audit row.
 * Then, best effort, the event role comes off the old Discord unless another
 * paid sign-up for the event still holds that Discord, and when the old
 * Discord was added to the owner's own account (linkIdentity), it is taken
 * off that account too: otherwise it could still sign in to it, and the next
 * "เชื่อม Discord" would skip linkIdentity (ConnectDiscord.tsx).
 */

export type DiscordUnlinkOutcome =
  /** Done: the page shows "เชื่อม Discord" again. */
  | "unlinked"
  /** No session: the pay link alone never unlinks. */
  | "signed_out"
  /** Signed in, but not as the sign-up's own email. */
  | "not_owner"
  /** No live proof from the email code for this sign-up and account: get a code first. */
  | "no_proof"
  /** Nothing to undo (already undone, or never linked). */
  | "no_discord"
  /** The sign-up changed between the read and the write: read it again. */
  | "changed"
  | "rate_limited"
  | "error";

/** Unlinks per sign-up per hour. A real mistake needs one; a second covers a retry. */
export const UNLINK_LIMIT = 3;

export const UNLINK_AUDIT_ACTION = "discord_unlinked_by_owner";

type UnlinkRow = {
  id: string;
  status: string;
  eventSlug: string;
  userId: string | null;
  contactEmail: string | null;
  discordUserId: string | null;
  linkedAt: string | null;
  firstMemberId: string | null;
};

const normalEmail = (email: string | null | undefined) => (email ? email.trim().toLowerCase() : null);

/** The viewer is signed in to the account whose verified email is the sign-up's contact email. */
export function isContactOwner(user: Pick<User, "email" | "email_confirmed_at"> | null, contactEmail: string | null): boolean {
  const email = normalEmail(user?.email);
  return Boolean(email && user?.email_confirmed_at && email === normalEmail(contactEmail));
}

async function loadUnlinkRow(token: string): Promise<UnlinkRow | null> {
  const { data, error } = await createAdminClient()
    .from("hackathon_event_registrations")
    .select("id, status, event_slug, user_id, contact_email, discord_user_id, linked_at, hackathon_event_registration_members(id, position)")
    .eq("pay_token", token)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const first = [...((data.hackathon_event_registration_members ?? []) as Array<{ id: string; position: number }>)].sort(
    (a, b) => a.position - b.position,
  )[0];
  return {
    id: data.id,
    status: data.status,
    eventSlug: data.event_slug,
    userId: data.user_id,
    contactEmail: normalEmail(data.contact_email),
    discordUserId: data.discord_user_id,
    linkedAt: data.linked_at,
    firstMemberId: first?.id ?? null,
  };
}

/**
 * For the page: whether the signed-in viewer may press "undo" now (signed in
 * as the contact email, holding a live proof). Doesn't spend the proof; the
 * unlink checks and spends it again.
 */
export async function viewerCanUnlink(token: string, user: User | null, proof: string | null | undefined): Promise<boolean> {
  if (!user || !proof) return false;
  try {
    const row = await loadUnlinkRow(token);
    if (!row || row.status !== "paid" || !isContactOwner(user, row.contactEmail)) return false;
    return await unlinkProofLive(proof, row.id, user.id);
  } catch (error) {
    console.error("[elemental-discord-unlink] could not read the sign-up:", error instanceof Error ? error.message : error);
    return false;
  }
}

/** Step 1: compare-and-set on the row as read, plain eq/is filters only (see claimSignUp in discordJoin.ts). */
async function releaseSignUp(row: UnlinkRow, ownerId: string): Promise<boolean> {
  const claim = createAdminClient()
    .from("hackathon_event_registrations")
    .update({
      user_id: ownerId,
      linked_at: row.linkedAt ?? new Date().toISOString(),
      discord_user_id: null,
      discord_username: null,
      discord_joined_at: null,
      discord_error: null,
    })
    .eq("id", row.id)
    .eq("status", "paid")
    .eq("discord_user_id", row.discordUserId as string);
  const { data, error } = await (row.userId ? claim.eq("user_id", row.userId) : claim.is("user_id", null))
    .select("id")
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

/** Step 2: the old Discord's island row leaves the team and is kept for the 'relinked' sync. */
async function clearIslandTeam(row: UnlinkRow, oldDiscordId: string): Promise<{ island: "cleared" | "none" | "error"; edition: string | null }> {
  if (!row.firstMemberId) return { island: "none", edition: null };
  const { data, error } = await createAdminClient()
    .from("elemental_members")
    .update({ team_id: null, updated_at: new Date().toISOString() })
    .eq("registration_member_id", row.firstMemberId)
    .eq("discord_user_id", oldDiscordId)
    .select("edition");
  if (error) {
    console.error("[elemental-discord-unlink] island member not cleared:", error.message);
    return { island: "error", edition: null };
  }
  const rows = (data ?? []) as Array<{ edition: string }>;
  return rows.length ? { island: "cleared", edition: rows[0].edition } : { island: "none", edition: null };
}

/**
 * Best effort: the event role comes off the old Discord, unless another paid
 * sign-up for the event holds it. The nickname is left alone. Never throws.
 */
export async function removeEventRoleIfUnused(eventSlug: string, discordUserId: string): Promise<"removed" | "kept" | "skipped" | "error"> {
  try {
    const { count, error } = await createAdminClient()
      .from("hackathon_event_registrations")
      .select("id", { count: "exact", head: true })
      .eq("event_slug", eventSlug)
      .eq("status", "paid")
      .eq("discord_user_id", discordUserId);
    if (error) throw error;
    if ((count ?? 0) > 0) return "kept";
    const guild = elementalGuild();
    if (!guild) return "skipped";
    const res = await guildFetch(
      guild.config,
      `/members/${discordUserId}/roles/${guild.roleId}`,
      { method: "DELETE" },
      "Elemental: Discord unlinked by the sign-up's owner",
    );
    // 404: not in the server (or the role is gone), so there is nothing to take off.
    if (res.ok || res.status === 404) return "removed";
    console.error("[elemental-discord-unlink] role not removed:", await describeFailure(res));
    return "error";
  } catch (error) {
    console.error("[elemental-discord-unlink] role not removed:", error instanceof Error ? error.message : error);
    return "error";
  }
}

/** Best effort: the old Discord stops signing in to the owner's account. Never throws. */
async function unlinkOwnerIdentity(user: User, discordUserId: string): Promise<"unlinked" | "none" | "error"> {
  const identity = user.identities?.find((i) => i.provider === "discord" && i.id === discordUserId);
  if (!identity) return "none";
  try {
    const { error } = await (await createClient()).auth.unlinkIdentity(identity);
    if (!error) return "unlinked";
    console.error("[elemental-discord-unlink] Discord identity not unlinked:", error.message);
  } catch (error) {
    console.error("[elemental-discord-unlink] Discord identity not unlinked:", error instanceof Error ? error.message : error);
  }
  return "error";
}

/**
 * Undo the sign-up's Discord for its proven owner: `user` from
 * supabase.auth.getUser() on the server, `proof` from the httpOnly cookie the
 * email-code verify set. Re-checks everything here and spends the proof.
 */
export async function unlinkElementalDiscord(
  token: string,
  user: User | null,
  proof: string | null | undefined,
): Promise<DiscordUnlinkOutcome> {
  try {
    const row = await loadUnlinkRow(token);
    if (!row || row.status !== "paid") return "error";
    if (!user) return "signed_out";
    if (!isContactOwner(user, row.contactEmail)) return "not_owner";
    const oldDiscordId = row.discordUserId;
    if (!oldDiscordId) return "no_discord";

    // Fails closed: if the limiter can't count, nothing changes.
    const limit = await checkRateLimit(`elemental-discord-unlink:registration:${row.id}`, UNLINK_LIMIT);
    if (!limit.allowed) return "rate_limited";
    // One use: a lost race below still spends it, and the student asks for a new code.
    if (!(await consumeUnlinkProof(proof, row.id, user.id))) return "no_proof";

    if (!(await releaseSignUp(row, user.id))) return "changed";

    const { island, edition } = await clearIslandTeam(row, oldDiscordId);
    const role = await removeEventRoleIfUnused(row.eventSlug, oldDiscordId);
    const identity = await unlinkOwnerIdentity(user, oldDiscordId);
    const { error: auditError } = await createAdminClient()
      .from("elemental_audit")
      .insert({
        edition,
        actor: null,
        action: UNLINK_AUDIT_ACTION,
        target: oldDiscordId,
        detail: { registration_id: row.id, island, role, identity },
      });
    if (auditError) console.error("[elemental-discord-unlink] audit not written:", auditError.message);
    return "unlinked";
  } catch (error) {
    console.error("[elemental-discord-unlink] failed:", error instanceof Error ? error.message : error);
    return "error";
  }
}
