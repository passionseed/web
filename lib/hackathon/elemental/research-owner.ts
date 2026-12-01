import "server-only";

import type { User } from "@supabase/supabase-js";

import { researchVoice, type ResearchVoice } from "@/lib/hackathon/elemental/research";
import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { getRegistrationForResearch, type OwnedRegistration } from "@/lib/supabase/hackathon-research";
import { createClient } from "@/utils/supabase/server";

export type OwnerView =
  | { kind: "missing" }
  | { kind: "unpaid" }
  | { kind: "signed_out" }
  | { kind: "not_linked" }
  | { kind: "other_account" }
  | { kind: "owner"; reg: OwnedRegistration; userId: string; user: User };

/**
 * The signed-in account owns the sign-up: it is the linked account, or it
 * signs in with the Discord linked to the sign-up. The second case is #455's
 * fallback, when Discord couldn't be added to the email-code account and came
 * in as its own account; the home finds the sign-up the same way. That
 * Discord is attached only when the sign-up's own account started the
 * connect (discord-link-state.ts), never on the pay link alone.
 */
export function ownsRegistration(reg: Pick<OwnedRegistration, "userId" | "discordUserId">, user: User): boolean {
  if (reg.userId && reg.userId === user.id) return true;
  const discord = extractDiscordIdentity(user);
  return Boolean(reg.discordUserId && discord && discord.userId === reg.discordUserId);
}

/**
 * The signed-in viewer owns the sign-up behind this pay token
 * (ownsRegistration). False when signed out, for any other account, and while
 * the sign-up has no account yet.
 */
export async function viewerOwnsSignUp(token: string): Promise<boolean> {
  const reg = await getRegistrationForResearch(token);
  if (!reg?.userId || reg.status === "cancelled") return false;
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  return Boolean(user && ownsRegistration(reg, user));
}

/**
 * Who is looking at a sign-up's questionnaire or hand-in page. Only the
 * PassionSeed account the sign-up was linked to (by connecting Discord) may
 * answer or hand in; the pay link alone is not enough.
 */
export async function ownerView(token: string): Promise<OwnerView> {
  const reg = await getRegistrationForResearch(token);
  if (!reg || reg.status === "cancelled") return { kind: "missing" };
  if (reg.status !== "paid") return { kind: "unpaid" };
  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  if (!reg.userId) return { kind: "not_linked" };
  if (!user) return { kind: "signed_out" };
  if (!ownsRegistration(reg, user)) return { kind: "other_account" };
  return { kind: "owner", reg, userId: user.id, user };
}

/** Identities that aren't an OAuth sign-in. */
const NOT_OAUTH = new Set(["email", "phone", "anonymous"]);

/**
 * How this session signed in: its Discord, whether the JWT's amr says
 * "oauth", and whether the account has another OAuth provider that "oauth"
 * could also mean (research.ts, researchVoice).
 */
export function sessionSignIn(user: User, amr: unknown) {
  const methods = Array.isArray(amr)
    ? amr.map((e) => (typeof e === "string" ? e : (e as { method?: unknown } | null)?.method))
    : [];
  return {
    discordId: extractDiscordIdentity(user)?.userId ?? null,
    viaOAuth: methods.includes("oauth"),
    otherOAuth: (user.identities ?? []).some((i) => i.provider !== "discord" && !NOT_OAUTH.has(i.provider)),
  };
}

/**
 * Whether the signed-in session may give the sign-up's student research
 * choice (research.ts, researchVoice). The sign-in method comes from the
 * session's verified JWT (getClaims), the identities from getUser.
 */
export async function researchVoiceOf(reg: Pick<OwnedRegistration, "discordUserId">, user: User): Promise<ResearchVoice> {
  if (!reg.discordUserId) return "no_discord";
  const { data, error } = await (await createClient()).auth.getClaims();
  if (error || !data || data.claims.sub !== user.id) return "other_session";
  return researchVoice(reg.discordUserId, sessionSignIn(user, data.claims.amr));
}
