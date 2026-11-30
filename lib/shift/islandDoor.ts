/**
 * The island's front door for a signed-out visitor who has been on the
 * island before: one Discord button instead of the whole invitation story
 * (prologue, bottle, letter, seal). Pure on purpose, so the rule is
 * unit-testable; the page (app/shift/island/page.tsx) reads the cookie and
 * the client (components/shift/island/islandSeen.ts) writes it.
 *
 * The door opens when:
 * - the link asks for it (`?at=door`),
 * - the link points somewhere inside the island (`?at=board`, `?do=today`...),
 *   so the student signs in and lands there, not on a story,
 * - the island was opened from the phone's home screen (`?src=home`), or
 * - this browser has been in the game before (the seen cookie).
 *
 * `?at=story` always shows the invitation, for a first-timer who was sent the
 * door by mistake. `?at=seal` (back from sign-in to the seal) is the invite's.
 */

/** Set by the game once it loads on this browser; mirrors the localStorage flag. No PII: just "1". */
export const SEEN_COOKIE = "shift_island_seen";
/** The localStorage key for the same flag. */
export const SEEN_KEY = "shift-island:seen";

export const ISLAND_PATH = "/shift/island";
/** `?at=` values the invitation owns: never forwarded as a deep link. */
const INVITE_AT = new Set(["door", "story", "seal"]);
/** A deep-link value: a short lowercase slug, nothing that could carry a path or a URL. */
const SLUG = /^[a-z][a-z0-9_-]{0,23}$/;

export interface DoorParams {
  at?: unknown;
  do?: unknown;
  src?: unknown;
}

function slug(value: unknown): string | null {
  return typeof value === "string" && SLUG.test(value) ? value : null;
}

/** `?src=` values worth carrying through sign-in, so the open is still recorded where it came from. */
const SRC = new Set(["home", "reminder", "link"]);

function deepLinkQuery(params: DoorParams): URLSearchParams {
  const query = new URLSearchParams();
  const at = slug(params.at);
  if (at && !INVITE_AT.has(at)) query.set("at", at);
  const doing = slug(params.do);
  if (doing) query.set("do", doing);
  return query;
}

/**
 * The island address the Discord sign-in comes back to: the deep link's `at`
 * and `do`, plus a known `src` when there is a deep link, nothing else.
 */
export function deepLinkNext(params: DoorParams): string {
  const query = deepLinkQuery(params);
  if (query.toString() !== "" && typeof params.src === "string" && SRC.has(params.src)) query.set("src", params.src);
  const search = query.toString();
  return search ? `${ISLAND_PATH}?${search}` : ISLAND_PATH;
}

/** For a signed-out visitor: skip the story and show the one Discord button. */
export function opensAtDoor(params: DoorParams & { seen: boolean }): boolean {
  const at = slug(params.at);
  if (at === "story" || at === "seal") return false;
  if (at === "door") return true;
  if (deepLinkQuery(params).toString() !== "") return true;
  if (params.src === "home") return true;
  return params.seen;
}
