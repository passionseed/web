/**
 * How long a board waits before trying a failed save again.
 *
 * A fixed retry made every open board hit a struggling database in step
 * (4-5 Dec: saves queued behind each other until Postgres stalled). Each
 * failure in a row doubles the wait, up to a minute, with jitter so boards
 * spread out. One good save starts again from the shortest wait.
 */
export const SAVE_RETRY_BASE_MS = 5_000;
export const SAVE_RETRY_MAX_MS = 60_000;

export function saveRetryDelay(failures: number, random: () => number = Math.random): number {
  const step = Math.max(0, failures - 1);
  const ceiling = Math.min(SAVE_RETRY_MAX_MS, SAVE_RETRY_BASE_MS * 2 ** Math.min(step, 10));
  // Between half and all of the ceiling: never sooner than half, never in lockstep.
  return Math.round(ceiling / 2 + random() * (ceiling / 2));
}

/** Postgres or the network said the board is busy: the save may simply be tried again later. */
export function isBoardBusyError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, message, name } = error as { code?: unknown; message?: unknown; name?: unknown };
  // 55P03 lock_not_available (lock_timeout), 57014 query_canceled (statement_timeout).
  if (code === "55P03" || code === "57014") return true;
  return name === "AbortError" || name === "TimeoutError" || (typeof message === "string" && /AbortError|TimeoutError/.test(message));
}
