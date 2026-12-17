/**
 * When a board save fails, how long the browser waits before trying again, and how the
 * server says "too busy, come back later".
 *
 * Every open board used to retry on the same fixed 5 s beat, so after an outage all of
 * them hit the database together and kept it down (2026-12-05 workshop). Retries now back
 * off exponentially with full jitter, so browsers spread out instead of moving in step.
 */

/** First retry waits up to this long. */
export const SAVE_RETRY_BASE_MS = 2_000;
/** No retry waits longer than this. */
export const SAVE_RETRY_CAP_MS = 60_000;

/**
 * The server gives up on a save after this long and answers 503, well inside Vercel's
 * 10 s function limit, so a stuck database never holds the function open until it is killed.
 */
export const SAVE_TIMEOUT_MS = 6_000;
/** Seconds the server asks the browser to wait after a 503. The browser adds jitter on top. */
export const SAVE_RETRY_AFTER_S = 5;

/**
 * Delay before retry number `attempt` (0 for the first retry): a random point in
 * [0, min(cap, base * 2^attempt)). `random` is injectable for tests.
 */
export function saveRetryDelay(attempt: number, random: () => number = Math.random): number {
  const ceiling = Math.min(SAVE_RETRY_CAP_MS, SAVE_RETRY_BASE_MS * 2 ** Math.max(0, attempt));
  return Math.floor(random() * ceiling);
}

/** A Retry-After header (seconds or an HTTP date) in milliseconds, or null if absent or unreadable. */
export function parseRetryAfter(header: string | null | undefined, now = Date.now()): number | null {
  if (!header) return null;
  const value = header.trim();
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const at = Date.parse(value);
  return Number.isNaN(at) ? null : Math.max(0, at - now);
}

/** Statuses that mean "the server is overloaded, try later" rather than "this save is wrong". */
export const RETRY_AFTER_STATUSES = new Set([429, 503, 504]);

/**
 * How long to wait before retry `attempt`. When the server sent Retry-After with an overload
 * status, wait at least that long, plus the jittered backoff so browsers told the same
 * number still spread out. Never more than the cap.
 */
export function nextSaveDelay(
  attempt: number,
  failure?: { status?: number; retryAfterMs?: number | null },
  random: () => number = Math.random,
): number {
  const backoff = saveRetryDelay(attempt, random);
  const floor =
    failure?.status !== undefined && RETRY_AFTER_STATUSES.has(failure.status) ? (failure.retryAfterMs ?? 0) : 0;
  return Math.min(SAVE_RETRY_CAP_MS, floor + backoff);
}

/**
 * True when a database error means Postgres or PostgREST is overloaded rather than the save
 * being bad: a statement timeout (57014), PostgREST failing to get a connection (PGRST003),
 * or our own abort after SAVE_TIMEOUT_MS.
 */
export function isOverloadError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, name, message } = error as { code?: unknown; name?: unknown; message?: unknown };
  if (code === "57014" || code === "PGRST003" || code === "ABORT_ERR") return true;
  if (name === "AbortError" || name === "TimeoutError") return true;
  return typeof message === "string" && /^(AbortError|TimeoutError)\b/.test(message);
}
