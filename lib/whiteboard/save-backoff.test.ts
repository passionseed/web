import { isBoardBusyError, SAVE_RETRY_BASE_MS, SAVE_RETRY_MAX_MS, saveRetryDelay } from "./save-backoff";

describe("saveRetryDelay", () => {
  it("waits 2.5 to 5 seconds after the first failure", () => {
    expect(saveRetryDelay(1, () => 0)).toBe(SAVE_RETRY_BASE_MS / 2);
    expect(saveRetryDelay(1, () => 1)).toBe(SAVE_RETRY_BASE_MS);
  });

  it("doubles with each failure in a row", () => {
    expect(saveRetryDelay(2, () => 1)).toBe(10_000);
    expect(saveRetryDelay(3, () => 1)).toBe(20_000);
    expect(saveRetryDelay(4, () => 1)).toBe(40_000);
  });

  it("never waits more than a minute", () => {
    expect(saveRetryDelay(5, () => 1)).toBe(SAVE_RETRY_MAX_MS);
    expect(saveRetryDelay(500, () => 1)).toBe(SAVE_RETRY_MAX_MS);
  });

  it("treats zero failures like the first", () => {
    expect(saveRetryDelay(0, () => 1)).toBe(SAVE_RETRY_BASE_MS);
  });
});

describe("isBoardBusyError", () => {
  it("knows a lock or statement timeout from Postgres", () => {
    expect(isBoardBusyError({ code: "55P03", message: "canceling statement due to lock timeout" })).toBe(true);
    expect(isBoardBusyError({ code: "57014", message: "canceling statement due to statement timeout" })).toBe(true);
  });

  it("knows an aborted request", () => {
    expect(isBoardBusyError({ code: "", message: "AbortError: This operation was aborted" })).toBe(true);
    expect(isBoardBusyError(new DOMException("timed out", "TimeoutError"))).toBe(true);
  });

  it("leaves real failures alone", () => {
    expect(isBoardBusyError({ code: "P0001", message: "whiteboard x not found" })).toBe(false);
    expect(isBoardBusyError(null)).toBe(false);
    expect(isBoardBusyError("boom")).toBe(false);
  });
});
