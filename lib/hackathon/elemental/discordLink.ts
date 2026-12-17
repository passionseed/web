/**
 * The Elemental sign-up page, /hackathon/join/{payToken}, doubles as the
 * place a paid participant connects Discord. Pure helpers, shared by the
 * button, the auth callback and the proxy onboarding gate.
 */

export const ELEMENTAL_JOIN_PREFIX = "/hackathon/join/";

const PAY_TOKEN = /^[0-9a-f]{32}$/;

/** The Discord button on the sign-up page. Emails that say "press …" quote this, so they name the real button. */
export const ELEMENTAL_DISCORD_BUTTON_TH = "เข้า Discord ด้วยบัญชีของเรา";

/** Same scopes as the SHIFT join link: who they are, and leave to add them to the server. */
export const ELEMENTAL_DISCORD_SCOPES = "identify,email,guilds.join";

export function elementalJoinPath(token: string): string {
  return `${ELEMENTAL_JOIN_PREFIX}${token}`;
}

/** "ไม่ใช่ Discord ของคุณ?": the sign-up page's panel that undoes a Discord connected by mistake (discord-unlink.ts). */
export const NOT_MINE_LINK_TH = "ไม่ใช่ Discord ของคุณ?";

export function elementalNotMinePath(token: string): string {
  return `${elementalJoinPath(token)}?fix=discord`;
}

/** The pay token when `path` is exactly a sign-up page, else null. */
export function tokenFromElementalJoinPath(path: string): string | null {
  if (!path.startsWith(ELEMENTAL_JOIN_PREFIX)) return null;
  const token = path.slice(ELEMENTAL_JOIN_PREFIX.length).split(/[/?#]/)[0];
  return PAY_TOKEN.test(token) ? token : null;
}

/** Hackathon pages never bounce a signed-in visitor to /onboard. */
export function isHackathonPath(path: string): boolean {
  return path === "/hackathon" || path.startsWith("/hackathon/") || path.startsWith("/hackathon?");
}

/**
 * The permanent Discord link (HAC-117, Big 2026-12-07): one URL for every
 * student, any day. It signs them in, finds their paid sign-up by the
 * account, and connects Discord, adds them to the server or puts them back
 * in it (app/hackathon/discord/page.tsx).
 */
export const ELEMENTAL_DISCORD_PAGE = "/hackathon/discord";

/** Where the Discord round trip comes back to: the sign-up page (default) or the permanent link. */
export type ElementalDiscordReturn = "join" | "discord";

const RETURN_PARAM = "then";

/** True when `path` (with or without a query) is the permanent Discord link. */
export function isElementalDiscordPage(path: string): boolean {
  return path.split(/[?#]/)[0] === ELEMENTAL_DISCORD_PAGE;
}

/**
 * The page a finished Discord link lands on. `next` is the sign-up page the
 * callback was given; "?then=discord" on it means the student started on the
 * permanent link, so they go back there.
 */
export function elementalLinkReturnPath(next: string, token: string): string {
  const query = next.split("#")[0].split("?")[1] ?? "";
  return new URLSearchParams(query).get(RETURN_PARAM) === "discord" ? ELEMENTAL_DISCORD_PAGE : elementalJoinPath(token);
}

export function elementalDiscordCallbackUrl(token: string, origin: string, returnTo: ElementalDiscordReturn = "join"): string {
  const url = new URL("/auth/callback", origin);
  // OAuth must return to the origin holding the PKCE verifier cookie.
  if (url.hostname === "0.0.0.0" || url.hostname === "[::]") {
    url.hostname = "localhost";
  }
  url.searchParams.set("next", returnTo === "discord" ? `${elementalJoinPath(token)}?${RETURN_PARAM}=discord` : elementalJoinPath(token));
  return url.toString();
}

/**
 * discord_error on a sign-up whose Discord account already holds another
 * sign-up's island seat. The paid page reads it from the database, so a
 * revisit shows the conflict, never an old success.
 */
export const ISLAND_CONFLICT_ERROR = "island_conflict";

/** Discord 30001 "You are at the 100 server limit": the student's account is full. Pure, so pages and staff views can read a stored discord_error. */
export function isServerLimitError(message: string): boolean {
  return /"code":\s*30001\b/.test(message) || /100 server limit/i.test(message);
}

/** What the sign-up page says after the Discord round trip (?discord=…). */
export type ElementalDiscordOutcome =
  | "joined"
  | "not_member"
  /** Discord refused: the student's account is already in 100 servers (Discord error 30001). */
  | "server_limit"
  | "taken"
  | "conflict"
  /** The sign-up has an account: adding Discord must start from that account, signed in. */
  | "owner_session"
  | "not_paid"
  | "no_discord"
  /** This Discord already belongs to another PassionSeed account (Supabase 422 identity_already_exists). */
  | "identity_taken"
  /** Discord gave no verified email, so Supabase refused the sign-in. */
  | "email"
  | "auth"
  | "error";

const OUTCOMES: readonly ElementalDiscordOutcome[] = [
  "joined",
  "not_member",
  "server_limit",
  "taken",
  "conflict",
  "owner_session",
  "not_paid",
  "no_discord",
  "identity_taken",
  "email",
  "auth",
  "error",
];

export function parseElementalDiscordOutcome(value: string | undefined): ElementalDiscordOutcome | null {
  return OUTCOMES.find((o) => o === value) ?? null;
}

/**
 * The Discord outcome a page shows. The island conflict comes from the
 * database (discordConflict: discord_error 'island_conflict'), not the URL,
 * so a revisit or an old ?discord=joined link never shows success over it.
 * The URL's ?discord=conflict counts only while nothing stored says joined
 * (the redirect right after a callback whose record failed); a stale one on
 * a sign-up the database says is fine shows nothing.
 */
export function shownDiscordOutcome(
  reg: { discordJoined: boolean; discordConflict?: boolean },
  outcome: ElementalDiscordOutcome | null | undefined,
): ElementalDiscordOutcome | null {
  if (reg.discordConflict === true) return "conflict";
  if (outcome === "conflict") return reg.discordJoined ? null : "conflict";
  return outcome ?? null;
}
