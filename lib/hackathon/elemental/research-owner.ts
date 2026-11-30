import "server-only";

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
  if (user.id !== reg.userId) return { kind: "other_account" };
  return { kind: "owner", reg, userId: user.id };
}
