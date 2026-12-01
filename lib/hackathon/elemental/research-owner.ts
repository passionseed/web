import "server-only";

import type { User } from "@supabase/supabase-js";

import { extractDiscordIdentity } from "@/lib/projectseed/discord";
import { getRegistrationForResearch, type OwnedRegistration } from "@/lib/supabase/hackathon-research";
import { createClient } from "@/utils/supabase/server";

export type OwnerView =
  | { kind: "missing" }
  | { kind: "unpaid" }
  | { kind: "signed_out" }
  | { kind: "not_linked" }
  | { kind: "other_account" }
  | { kind: "owner"; reg: OwnedRegistration; userId: string };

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
  return { kind: "owner", reg, userId: user.id };
}
