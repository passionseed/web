/**
 * "Connect Discord" from a sign-up's own account adds Discord to it
 * (linkIdentity). When that Discord already belongs to another PassionSeed
 * account (usually the student's own, made with "sign in with Discord"),
 * Supabase refuses with 422 identity_already_exists and the callback sends
 * them back to the sign-up page with ?discord=identity_taken. The page then
 * retries once as a plain Discord sign-in, which reaches that other account,
 * and the callback adds its Discord to the sign-up with the owner's one-time
 * state (discordJoin.ts, discordJoinsSecondAccount).
 *
 * The retry runs only in the browser that pressed the button, once per
 * press: the press leaves a mark here, and the page spends it. A shared
 * ?discord=identity_taken link, a reload, or a second failure finds no mark
 * and shows the message and the button instead of leaving for Discord.
 * The retry itself still asks the server first, so only the sign-up's own
 * account, signed in, can start it (prepareElementalDiscordLink).
 */

const KEY = "el_discord_signin_retry";
/** As long as the owner's state: a mark older than that is from another visit. */
export const SIGNIN_RETRY_TTL_MS = 10 * 60 * 1000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStore(): Store | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Right before leaving to link Discord: this press may retry once. */
export function armDiscordSignInRetry(token: string, store: Store | null = browserStore(), now = Date.now()): void {
  try {
    store?.setItem(KEY, JSON.stringify({ token, at: now }));
  } catch {
    // Storage off (private mode): no automatic retry, the button still works.
  }
}

/** The link didn't leave after all (it fell back to a plain sign-in): nothing to retry. */
export function disarmDiscordSignInRetry(store: Store | null = browserStore()): void {
  try {
    store?.removeItem(KEY);
  } catch {
    // Nothing stored.
  }
}

/** True once, for a fresh mark from this sign-up's press; the mark is gone either way. */
export function takeDiscordSignInRetry(token: string, store: Store | null = browserStore(), now = Date.now()): boolean {
  try {
    const raw = store?.getItem(KEY);
    if (!raw) return false;
    store?.removeItem(KEY);
    const mark = JSON.parse(raw) as { token?: unknown; at?: unknown };
    return mark.token === token && typeof mark.at === "number" && mark.at <= now && now - mark.at < SIGNIN_RETRY_TTL_MS;
  } catch {
    return false;
  }
}
