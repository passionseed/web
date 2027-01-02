import {
  ConsentDeclinedError,
  consentGiven,
  fetchWithConsent,
  requireConsentInBrowser,
  setConsentPresenter,
  withConsent,
} from "../client";

let mockUserId: string | null = "user-1";
jest.mock("@/utils/supabase/client", () => ({
  createClient: () => ({
    auth: { getSession: async () => ({ data: { session: mockUserId ? { user: { id: mockUserId } } : null } }) },
  }),
}));
jest.mock("sonner", () => ({ toast: jest.fn() }));

const reply = (status: number, body: unknown) => {
  const response = { ok: status < 400, status, json: async () => body, clone: () => response };
  return response as unknown as Response;
};
const REFUSAL = { code: "consent_required", feature: "ai", error: "ยังไม่ได้ส่ง" };
const NEEDS = { birthDate: true, guardian: false };

const fetchMock = jest.fn();
const present = jest.fn();
let users = 0;

beforeEach(() => {
  // A new person each time: the helper remembers who needs nothing.
  users += 1;
  mockUserId = `user-${users}`;
  fetchMock.mockReset();
  present.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  setConsentPresenter(present);
});
afterAll(() => setConsentPresenter(null));

describe("fetchWithConsent", () => {
  const send = () => fetchWithConsent("/api/chat", { method: "POST", body: "hello" });

  it("leaves an ordinary answer alone, a plain 403 included", async () => {
    fetchMock.mockResolvedValueOnce(reply(403, { error: "Forbidden" }));
    expect((await send()).status).toBe(403);
    expect(present).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("asks, then sends the same words again", async () => {
    fetchMock
      .mockResolvedValueOnce(reply(403, REFUSAL))
      .mockResolvedValueOnce(reply(200, { needs: NEEDS }))
      .mockResolvedValueOnce(reply(200, { message: "hi" }));
    present.mockResolvedValue(true);
    expect((await send()).status).toBe(200);
    expect(present).toHaveBeenCalledWith("ai", NEEDS);
    expect(fetchMock).toHaveBeenLastCalledWith("/api/chat", { method: "POST", body: "hello" });
  });

  it("sends nothing more after later", async () => {
    fetchMock.mockResolvedValueOnce(reply(403, REFUSAL)).mockResolvedValueOnce(reply(200, { needs: NEEDS }));
    present.mockResolvedValue(false);
    const response = await send();
    expect(response.status).toBe(403);
    expect((await response.json()).error).toBe(REFUSAL.error);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("asks once when two calls are refused together", async () => {
    fetchMock.mockImplementation(async (url: string) => {
      if (url === "/api/consent") return reply(200, { needs: NEEDS });
      return present.mock.results.length ? reply(200, {}) : reply(403, REFUSAL);
    });
    present.mockResolvedValue(true);
    const both = await Promise.all([send(), send()]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    expect(present).toHaveBeenCalledTimes(1);
  });
});

it("withConsent repeats a refused server action after the answer", async () => {
  fetchMock.mockResolvedValue(reply(200, { needs: NEEDS }));
  present.mockResolvedValue(true);
  const action = jest.fn().mockResolvedValueOnce({ success: false, ...REFUSAL }).mockResolvedValueOnce({ success: true });
  expect(await withConsent(action)).toEqual({ success: true });
  expect(action).toHaveBeenCalledTimes(2);
});

describe("before a write straight to the database", () => {
  it("asks, and remembers the answer for this person only", async () => {
    fetchMock.mockResolvedValue(reply(200, { needs: NEEDS }));
    present.mockResolvedValue(true);
    await requireConsentInBrowser("project");
    await requireConsentInBrowser("project");
    expect(present).toHaveBeenCalledTimes(1);
    mockUserId = "someone-else-on-this-phone";
    await requireConsentInBrowser("project");
    expect(present).toHaveBeenCalledTimes(2);
  });

  it("throws on later, and asks again next time", async () => {
    fetchMock.mockResolvedValue(reply(200, { needs: NEEDS }));
    present.mockResolvedValue(false);
    await expect(requireConsentInBrowser("project")).rejects.toBeInstanceOf(ConsentDeclinedError);
    expect(await consentGiven("project")).toBe(false);
    expect(present).toHaveBeenCalledTimes(2);
  });

  it("stops when the check is down or offline", async () => {
    fetchMock.mockResolvedValueOnce(reply(503, {})).mockRejectedValueOnce(new TypeError("offline"));
    expect(await consentGiven("project")).toBe(false);
    expect(await consentGiven("project")).toBe(false);
    expect(present).not.toHaveBeenCalled();
  });

  it("leaves a signed-out person to the write's own message", async () => {
    mockUserId = null;
    await requireConsentInBrowser("project");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
