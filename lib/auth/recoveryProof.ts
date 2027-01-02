import type { createClient } from "@/utils/supabase/server";
import { accountHint } from "./accountHint";

/** How long after opening a reset link the new password can be saved. */
export const RECOVERY_WINDOW_SECONDS = 15 * 60;
/** Clock drift allowed between Supabase and this server. */
const CLOCK_SKEW_SECONDS = 60;

/** Left when a reset link is asked for, so the link itself stays on Supabase's allow list unchanged. */
export const RESET_NEXT_COOKIE = "ps_reset_next";

/**
 * Whether verified token claims say this session was opened by a password
 * reset link, recently. Supabase Auth writes `amr: [{ method, timestamp }]`
 * itself: exchanging the code from a reset link records "recovery", with the
 * time of the exchange, and refreshing the token does not move it. Google,
 * Discord and password sessions say "oauth" or "password".
 */
export function hasRecentRecovery(claims: unknown, nowSeconds = Date.now() / 1000): boolean {
  const amr = (claims as { amr?: unknown } | null)?.amr;
  if (!Array.isArray(amr)) return false;
  return amr.some((entry) => {
    const { method, timestamp } = (entry ?? {}) as { method?: unknown; timestamp?: unknown };
    if (method !== "recovery" || typeof timestamp !== "number") return false;
    const age = nowSeconds - timestamp;
    return age >= -CLOCK_SKEW_SECONDS && age <= RECOVERY_WINDOW_SECONDS;
  });
}

/**
 * The account a reset link just opened in this browser, or null. `getClaims`
 * checks the token's signature, so editing the cookie cannot fake it.
 */
export async function recoveringAccount(
  supabase: Awaited<ReturnType<typeof createClient>>
): Promise<{ hint: string | null } | null> {
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data || !hasRecentRecovery(data.claims)) return null;
  return { hint: accountHint(data.claims.email) };
}
