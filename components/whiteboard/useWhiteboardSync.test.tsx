import { act, renderHook } from "@testing-library/react";

import { useWhiteboardSync } from "./useWhiteboardSync";

jest.mock("@excalidraw/excalidraw", () => ({
  CaptureUpdateAction: { NEVER: "never" },
  getSceneVersion: (elements: { version: number }[]) => elements.reduce((sum, el) => sum + el.version, 0),
  getVisibleSceneBounds: () => [0, 0, 0, 0],
  reconcileElements: (local: unknown) => local,
  zoomToFitBounds: jest.fn(),
}));
jest.mock("@/utils/supabase/client", () => {
  const channel = { state: "closed", on: () => channel, subscribe: () => channel, track: jest.fn(), send: jest.fn(), presenceState: () => ({}) };
  return {
    createClient: () => ({
      channel: () => channel,
      removeChannel: jest.fn(),
      realtime: { setAuth: async () => {} },
      auth: { getSession: async () => ({ data: { session: null } }) },
    }),
  };
});

const NO_ELEMENTS: never[] = [];
const fetchMock = jest.fn();

/** A board with one shape; draw() changes it, as Excalidraw would. */
function openBoard() {
  const shape = { id: "a", type: "rectangle", version: 0, versionNonce: 1, x: 0, y: 0, isDeleted: false };
  let scene: (typeof shape)[] = [];
  const api = {
    getSceneElementsIncludingDeleted: () => scene,
    getSceneElements: () => scene,
    getAppState: () => ({}),
    getFiles: () => ({}),
    updateScene: jest.fn(),
    setToast: jest.fn(),
    onScrollChange: () => () => {},
    onUserFollow: () => () => {},
  };
  const me = { id: "user-1", name: "Mint", avatarUrl: null };
  const { result } = renderHook(() =>
    useWhiteboardSync({ boardId: "board-1", role: "editor", me, initialElements: NO_ELEMENTS }),
  );
  act(() => result.current.setExcalidrawAPI(api as never));
  return {
    draw: () =>
      act(() => {
        scene = [{ ...shape, version: (scene[0]?.version ?? 0) + 1 }];
        result.current.onChange(scene as never, {}, {});
      }),
  };
}

const saves = () => fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH").length;
const wait = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const reply = (status: number, headers: Record<string, string> = {}) => ({
  ok: status < 400,
  status,
  headers: { get: (name: string) => headers[name] ?? null },
  json: async () => (status < 400 ? { ok: true, corrected: [], dropped: [] } : { error: "busy" }),
});

beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Math, "random").mockReturnValue(0.5);
  localStorage.clear();
  fetchMock.mockReset();
  global.fetch = fetchMock as never;
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe("saving while the database is busy", () => {
  it("makes new edits wait out the backoff instead of saving again in 1.2 s", async () => {
    fetchMock.mockResolvedValue(reply(503, { "Retry-After": "5" }));
    const board = openBoard();
    board.draw();
    await wait(1_300);
    expect(saves()).toBe(1);

    // Someone keeps drawing. The server asked for 5 s, plus 1 s of jitter.
    for (let i = 0; i < 3; i++) {
      board.draw();
      await wait(1_500);
    }
    expect(saves()).toBe(1);

    await wait(2_000);
    expect(saves()).toBe(2);
  });

  it("saves at the normal pace again after one good save", async () => {
    fetchMock.mockResolvedValueOnce(reply(503, { "Retry-After": "5" })).mockResolvedValue(reply(200));
    const board = openBoard();
    board.draw();
    await wait(1_300);
    await wait(6_100);
    expect(saves()).toBe(2);

    board.draw();
    await wait(1_300);
    expect(saves()).toBe(3);
  });

  it("saves as soon as the connection comes back", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("Failed to fetch")).mockResolvedValue(reply(200));
    jest.spyOn(Math, "random").mockReturnValue(0.99);
    const board = openBoard();
    board.draw();
    await wait(1_300);
    expect(saves()).toBe(1);

    act(() => void window.dispatchEvent(new Event("online")));
    await wait(300);
    expect(saves()).toBe(2);
  });
});
