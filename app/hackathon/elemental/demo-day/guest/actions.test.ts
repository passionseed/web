/** @jest-environment node */

import { submitGuestSignup, type GuestFormState } from "./actions";

jest.mock("server-only", () => ({}));
jest.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }),
}));

// after() runs its callback once the response is sent; here, straight away, and submit() waits for it.
const mockAfterWork: Promise<unknown>[] = [];
jest.mock("next/server", () => ({ after: (fn: () => unknown) => void mockAfterWork.push(Promise.resolve(fn())) }));
const mockNotify = jest.fn(async (..._a: unknown[]) => "sent");
const mockCapAlert = jest.fn(async () => "sent");
jest.mock("@/lib/hackathon/elemental/demo-day-guest-discord", () => ({
  notifyGuestSignup: (...a: unknown[]) => mockNotify(...a),
  notifyConfirmCapReached: () => mockCapAlert(),
}));
const mockEmail = jest.fn(async (..._a: unknown[]) => "sent");
jest.mock("@/lib/hackathon/elemental/demo-day-guest-email", () => ({
  CONFIRMS_PER_HOUR: 30,
  CONFIRMS_PER_IP_PER_HOUR: 3,
  sendGuestEmail: (...a: unknown[]) => mockEmail(...a),
}));

let mockLimit = { allowed: true, remaining: 5, resetAt: new Date() };
const mockCheckRateLimit = jest.fn(async (..._a: unknown[]) => mockLimit);
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: (...a: unknown[]) => mockCheckRateLimit(...a) }));

let mockSave: { state: string } | Error = { state: "saved" };
const mockSaveGuest = jest.fn(async (..._a: unknown[]) => {
  if (mockSave instanceof Error) throw mockSave;
  return mockSave;
});
// The public action may only write: the store's list and check-in functions are not even mocked,
// so a call to them would fail the test.
let mockInboxCount = 1;
jest.mock("@/lib/supabase/elemental-demo-day-guests", () => ({
  saveGuestSignup: (...a: unknown[]) => mockSaveGuest(...a),
  countSignupsForInbox: async () => mockInboxCount,
}));

const IDLE: GuestFormState = { status: "idle" };

/** The action, then whatever it handed to after(). */
async function submit(prev: GuestFormState, data: FormData): Promise<GuestFormState> {
  const result = await submitGuestSignup(prev, data);
  await Promise.all(mockAfterWork.splice(0));
  return result;
}

function form(fields: Record<string, string | string[]>): FormData {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) for (const one of Array.isArray(v) ? v : [v]) data.append(k, one);
  return data;
}

const good = { name: "Test Guest", guestType: "sponsor", email: "guest@example.com", companion: ["Friend One", "Friend Two"] };

beforeEach(() => {
  jest.clearAllMocks();
  mockLimit = { allowed: true, remaining: 5, resetAt: new Date() };
  mockSave = { state: "saved" };
  mockInboxCount = 1;
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("submitGuestSignup", () => {
  it("emails a confirmation to a new guest who gave an email, and only then", async () => {
    await submit(IDLE, form(good));
    expect(mockEmail).toHaveBeenCalledTimes(1);
    expect(mockEmail.mock.calls[0]).toEqual(["guest@example.com", "confirm"]);

    mockEmail.mockClear();
    await submit(IDLE, form({ name: "Phone Only", guestType: "press", phone: "0812345678" }));
    expect(mockEmail).not.toHaveBeenCalled();

    mockSave = { state: "duplicate" };
    await submit(IDLE, form(good));
    expect(mockEmail).not.toHaveBeenCalled();
  });

  it("sends no second confirmation to an inbox that already signed up under a +tag or dotted address", async () => {
    mockInboxCount = 2;
    await submit(IDLE, form({ ...good, email: "guest+2@example.com" }));
    expect(mockEmail).not.toHaveBeenCalled();
  });

  it("stops confirmations once the hourly cap across all guests is reached, and still signs the guest up", async () => {
    mockCheckRateLimit.mockImplementation(async (key: unknown) =>
      String(key).includes("confirm-email") ? { allowed: false, remaining: 0, resetAt: new Date() } : mockLimit,
    );
    const result = await submit(IDLE, form(good));
    expect(result.status).toBe("sent");
    expect(mockEmail).not.toHaveBeenCalled();
    mockCheckRateLimit.mockImplementation(async () => mockLimit);
  });

  it("stops confirmations to one network before it can use up the shared cap", async () => {
    mockCheckRateLimit.mockImplementation(async (key: unknown) =>
      String(key).startsWith("demo-day-guest:confirm-email:") && !String(key).endsWith(":all")
        ? { allowed: false, remaining: 0, resetAt: new Date() }
        : mockLimit,
    );
    expect((await submit(IDLE, form(good))).status).toBe("sent");
    expect(mockEmail).not.toHaveBeenCalled();
    mockCheckRateLimit.mockImplementation(async () => mockLimit);
  });

  it("tells staff on Discord once, when a confirmation reaches the hourly cap", async () => {
    mockCheckRateLimit.mockImplementation(async (key: unknown) =>
      String(key).endsWith(":all") ? { allowed: true, remaining: 0, resetAt: new Date() } : mockLimit,
    );
    await submit(IDLE, form(good));
    expect(mockEmail).toHaveBeenCalledTimes(1);
    expect(mockCapAlert).toHaveBeenCalledTimes(1);
    mockCheckRateLimit.mockImplementation(async () => mockLimit);
  });

  it("lets a signed-out visitor submit: no login is asked for, the row is saved with the ticks", async () => {
    const result = await submit(IDLE, form({ ...good, photoOk: "on" }));
    expect(result).toEqual({ status: "sent", name: "Test Guest", heads: 3 });
    expect(mockSaveGuest).toHaveBeenCalledTimes(1);
    expect(mockSaveGuest.mock.calls[0][0]).toMatchObject({ guestType: "sponsor", photoOk: true, companions: ["Friend One", "Friend Two"] });
  });

  it("tells staff on Discord about a new guest, but not about a repeat or a failed form", async () => {
    await submit(IDLE, form(good));
    expect(mockNotify).toHaveBeenCalledTimes(1);
    expect(mockNotify.mock.calls[0][0]).toMatchObject({ name: "Test Guest", guestType: "sponsor" });

    mockNotify.mockClear();
    mockSave = { state: "duplicate" };
    await submit(IDLE, form(good));
    await submit(IDLE, form({ name: "", guestType: "x" }));
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it("saves photoOk false when the box is left unticked", async () => {
    await submit(IDLE, form(good));
    expect(mockSaveGuest.mock.calls[0][0]).toMatchObject({ photoOk: false });
  });

  it("returns field errors and saves nothing when the form is wrong", async () => {
    const result = await submit(IDLE, form({ name: "", guestType: "x" }));
    expect(result.status).toBe("error");
    expect(result.status === "error" && Object.keys(result.errors ?? {}).sort()).toEqual(["contact", "guestType", "name"]);
    expect(mockSaveGuest).not.toHaveBeenCalled();
    // A typo does not spend one of the visitor's hourly sign-ups.
    expect(mockCheckRateLimit).not.toHaveBeenCalled();
  });

  it("pretends success to a bot that fills the honeypot, and saves nothing", async () => {
    const result = await submit(IDLE, form({ ...good, website: "http://spam.example" }));
    expect(result.status).toBe("sent");
    expect(mockSaveGuest).not.toHaveBeenCalled();
    expect(mockCheckRateLimit).not.toHaveBeenCalled();
  });

  it("stops a visitor over the hourly limit", async () => {
    mockLimit = { allowed: false, remaining: 0, resetAt: new Date() };
    const result = await submit(IDLE, form(good));
    expect(result.status).toBe("error");
    expect(mockSaveGuest).not.toHaveBeenCalled();
  });

  it("limits by a hash of the address, never the raw address", async () => {
    await submit(IDLE, form(good));
    const key = String(mockCheckRateLimit.mock.calls[0][0]);
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toContain("203.0.113.9");
  });

  it("fails closed when the limiter is down", async () => {
    mockCheckRateLimit.mockRejectedValueOnce(new Error("db down"));
    const result = await submit(IDLE, form(good));
    expect(result.status).toBe("error");
    expect(mockSaveGuest).not.toHaveBeenCalled();
  });

  it("answers a contact that is already signed up like a new one, so it never says who is coming", async () => {
    const fresh = await submit(IDLE, form(good));
    mockSave = { state: "duplicate" };
    const again = await submit(IDLE, form(good));
    expect(again).toEqual(fresh);
  });

  it("says it can't save yet before the migration, and logs no form values", async () => {
    mockSave = { state: "not_set_up" };
    expect((await submit(IDLE, form(good))).status).toBe("error");
    mockSave = new Error("elemental_demo_day_guests: 08006");
    expect((await submit(IDLE, form(good))).status).toBe("error");
    expect(JSON.stringify((console.error as jest.Mock).mock.calls)).not.toContain("guest@example.com");
  });
});
