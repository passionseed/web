import {
  isOverloadError,
  nextSaveDelay,
  parseRetryAfter,
  SAVE_RETRY_BASE_MS,
  SAVE_RETRY_CAP_MS,
  saveRetryDelay,
} from "./save-retry";

const almostOne = () => 0.999999;

describe("saveRetryDelay", () => {
  it("doubles the ceiling each attempt from the base, up to the cap", () => {
    const ceilings = [0, 1, 2, 3, 4, 5, 6, 10].map((n) => saveRetryDelay(n, almostOne) + 1);
    expect(ceilings).toEqual([2_000, 4_000, 8_000, 16_000, 32_000, 60_000, 60_000, 60_000]);
  });

  it("uses full jitter: anywhere from 0 to the ceiling", () => {
    expect(saveRetryDelay(3, () => 0)).toBe(0);
    expect(saveRetryDelay(3, () => 0.5)).toBe(8_000);
    for (let i = 0; i < 200; i++) {
      const d = saveRetryDelay(2);
      expect(d).toBeGreaterThanOrEqual(0);
      expect(d).toBeLessThan(4 * SAVE_RETRY_BASE_MS);
    }
  });

  it("spreads many browsers out instead of retrying in step", () => {
    const delays = new Set(Array.from({ length: 30 }, () => saveRetryDelay(1)));
    expect(delays.size).toBeGreaterThan(20);
  });
});

describe("parseRetryAfter", () => {
  it("reads seconds and HTTP dates", () => {
    expect(parseRetryAfter("5")).toBe(5_000);
    const now = Date.parse("2026-12-05T06:15:00Z");
    expect(parseRetryAfter("Sat, 05 Dec 2026 06:15:10 GMT", now)).toBe(10_000);
  });

  it("ignores missing or unreadable headers", () => {
    expect(parseRetryAfter(null)).toBeNull();
    expect(parseRetryAfter("")).toBeNull();
    expect(parseRetryAfter("soon")).toBeNull();
  });
});

describe("nextSaveDelay", () => {
  it("is plain backoff without a server hint", () => {
    expect(nextSaveDelay(0, undefined, () => 0.5)).toBe(1_000);
    expect(nextSaveDelay(0, { status: 500, retryAfterMs: 30_000 }, () => 0.5)).toBe(1_000);
  });

  it("waits at least Retry-After on 503, 504 and 429, plus jitter", () => {
    for (const status of [503, 504, 429]) {
      expect(nextSaveDelay(0, { status, retryAfterMs: 5_000 }, () => 0)).toBe(5_000);
      expect(nextSaveDelay(0, { status, retryAfterMs: 5_000 }, () => 0.5)).toBe(6_000);
    }
  });

  it("never waits past the cap", () => {
    expect(nextSaveDelay(10, { status: 503, retryAfterMs: 120_000 }, almostOne)).toBe(SAVE_RETRY_CAP_MS);
  });
});

describe("isOverloadError", () => {
  it("spots statement timeouts, connection-pool timeouts and aborts", () => {
    expect(isOverloadError({ code: "57014", message: "canceling statement due to statement timeout" })).toBe(true);
    expect(isOverloadError({ code: "PGRST003", message: "Timed out acquiring connection from connection pool." })).toBe(true);
    expect(isOverloadError({ name: "AbortError" })).toBe(true);
    expect(isOverloadError({ name: "TimeoutError" })).toBe(true);
    expect(isOverloadError({ code: "", message: "AbortError: This operation was aborted" })).toBe(true);
  });

  it("leaves real save errors alone", () => {
    expect(isOverloadError({ code: "42501", message: "permission denied" })).toBe(false);
    expect(isOverloadError(new Error("boom"))).toBe(false);
    expect(isOverloadError(null)).toBe(false);
  });
});
