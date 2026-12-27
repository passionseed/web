/** @jest-environment node */
import { PATCH } from "./route";
import { patchBoard } from "@/lib/supabase/whiteboards";
import { SAVE_RETRY_AFTER_S, SAVE_TIMEOUT_MS } from "@/lib/whiteboard/save-retry";

jest.mock("@/lib/supabase/whiteboards", () => ({
  patchBoard: jest.fn(),
  loadElements: jest.fn(async () => []),
  deleteBoard: jest.fn(),
  removeMember: jest.fn(),
}));
jest.mock("@/lib/whiteboard/route-guard", () => ({
  readJson: (request: Request) => request.json(),
  guardBoard: jest.fn(async () => ({ ok: true, viewer: { id: "user-1" }, role: "editor" })),
}));

const BOARD = "11111111-1111-4111-8111-111111111111";
const save = () =>
  PATCH(
    new Request(`https://example.invalid/api/whiteboards/${BOARD}`, {
      method: "PATCH",
      body: JSON.stringify({ elements: [{ id: "a", type: "rectangle", version: 1, x: 0, y: 0 }] }),
    }),
    { params: Promise.resolve({ id: BOARD }) },
  );

const mockPatch = patchBoard as jest.MockedFunction<typeof patchBoard>;
let warn: jest.SpyInstance;
let errorLog: jest.SpyInstance;
beforeEach(() => {
  warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  errorLog = jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  warn.mockRestore();
  errorLog.mockRestore();
});

describe("PATCH /api/whiteboards/[id]", () => {
  it("saves normally", async () => {
    mockPatch.mockResolvedValueOnce({ corrected: [], dropped: [] });
    const res = await save();
    expect(res.status).toBe(200);
    expect(mockPatch.mock.calls[0][2]).toBeInstanceOf(AbortSignal);
  });

  it("gives up after the timeout with 503 and Retry-After instead of hanging", async () => {
    // AbortSignal.timeout runs on Node's own timers; stand in for it and fire it by hand.
    const timer = new AbortController();
    const timeout = jest.spyOn(AbortSignal, "timeout").mockReturnValueOnce(timer.signal);
    // A database that never answers until the route's signal aborts it, as supabase-js does.
    mockPatch.mockImplementationOnce(
      (_id, _patch, signal) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener("abort", () => reject(signal.reason));
        }),
    );
    const pending = save();
    await new Promise((resolve) => setImmediate(resolve));
    expect(timeout).toHaveBeenCalledWith(SAVE_TIMEOUT_MS);
    timer.abort(new DOMException("The operation timed out.", "TimeoutError"));
    const res = await pending;
    timeout.mockRestore();
    expect(res.status).toBe(503);
    expect(res.headers.get("Retry-After")).toBe(String(SAVE_RETRY_AFTER_S));
  });

  it("answers 503 for a statement timeout or a full connection pool", async () => {
    for (const code of ["57014", "PGRST003"]) {
      mockPatch.mockRejectedValueOnce({ code, message: "timed out" });
      const res = await save();
      expect(res.status).toBe(503);
      expect(res.headers.get("Retry-After")).toBe(String(SAVE_RETRY_AFTER_S));
    }
  });

  it("still answers 500 for other failures", async () => {
    mockPatch.mockRejectedValueOnce({ code: "42501", message: "permission denied" });
    const res = await save();
    expect(res.status).toBe(500);
    expect(res.headers.get("Retry-After")).toBeNull();
  });
});
