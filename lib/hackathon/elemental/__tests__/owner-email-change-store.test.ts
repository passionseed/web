/** @jest-environment node */
import { CONFIRM_TERMS, type OwnerConfirmRecord } from "../owner-confirm";
import {
  completeOwnerEmailChange,
  findOwnerByEmail,
  loadOwnerConfirm,
  loadOwnerEmailChange,
  saveOwnerConfirm,
  saveOwnerEmail,
  startOwnerEmailChange,
} from "../owner-confirm-store";
import { completeRegistration } from "../owner-register-store";
import type { PendingRegistration } from "../owner-register";

process.env.ELEMENTAL_OWNER_LINK_SECRET = "test-secret";

/** An in-memory bucket: putText/deleteFile write it, fetch(publicUrl) and listObjects read it. */
const mockBucket = new Map<string, string>();

jest.mock("@/lib/backblaze", () => ({
  b2: {
    publicUrl: (key: string) => `https://bucket.test/${key}`,
    putText: jest.fn(async (key: string, body: string) => {
      mockBucket.set(key, body);
    }),
    deleteFile: jest.fn(async (key: string) => {
      mockBucket.delete(key);
    }),
    listObjects: jest.fn(async (prefix: string) =>
      [...mockBucket.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key, size: 1, lastModified: null }))
    ),
  },
}));

/** Only Date is faked, so each save gets a later timestamp in its key (records sort by it). */
const tick = () => jest.setSystemTime(Date.now() + 1000);
const REAL_TIMERS = [
  "hrtime", "nextTick", "performance", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame",
  "requestIdleCallback", "cancelIdleCallback", "setImmediate", "clearImmediate", "setInterval", "clearInterval",
  "setTimeout", "clearTimeout",
] as const;

const ORG = "test-org-ab12";
const who = { org: ORG, element: "water" as const };

const signed: OwnerConfirmRecord = {
  v: 1,
  org: ORG,
  element: "water",
  name: "Test Owner",
  title: "Researcher",
  credit: "Test Org",
  email: "old@example.com",
  roles: { clip: true, judge: true, demoDay: false, mentor: false },
  terms: [...CONFIRM_TERMS],
  savedAt: "2026-11-30T07:00:00.000Z",
};

describe("owner email changes", () => {
  const originalFetch = global.fetch;

  beforeAll(() => {
    jest.useFakeTimers({ doNotFake: [...REAL_TIMERS], now: new Date("2026-11-30T10:00:00Z") });
    global.fetch = jest.fn(async (url: string | URL | Request) => {
      const body = mockBucket.get(String(url).replace("https://bucket.test/", ""));
      return body === undefined ? new Response(null, { status: 404 }) : new Response(body, { status: 200 });
    }) as unknown as typeof fetch;
  });

  beforeEach(async () => {
    mockBucket.clear();
    await saveOwnerEmail("old@example.com", who);
    await saveOwnerConfirm({ ...signed, pendingEmail: "new@example.com" });
  });

  afterAll(() => {
    jest.useRealTimers();
    global.fetch = originalFetch;
  });

  it("stores the change under a random key, without touching the login index", async () => {
    const id = await startOwnerEmailChange("new@example.com", who);

    expect(id).toMatch(/^[0-9a-f]{32}$/);
    expect(await loadOwnerEmailChange(id!)).toMatchObject({ org: ORG, element: "water", email: "new@example.com" });
    expect(await findOwnerByEmail("new@example.com")).toBeNull();
    expect([...mockBucket.keys()].some((k) => k.includes("example"))).toBe(false);
  });

  it("starts nothing for another org's login", async () => {
    await saveOwnerEmail("taken@example.com", { org: "other-org-cd34", element: "fire" });
    const before = mockBucket.size;

    expect(await startOwnerEmailChange("taken@example.com", who)).toBeNull();
    expect(mockBucket.size).toBe(before);
  });

  it("on its link, swaps the login and keeps the signature as it was", async () => {
    const change = await loadOwnerEmailChange((await startOwnerEmailChange("new@example.com", who))!);

    tick();
    expect(await completeOwnerEmailChange(change!)).toEqual(who);

    expect(await findOwnerByEmail("new@example.com")).toEqual(who);
    expect(await findOwnerByEmail("old@example.com")).toBeNull();
    expect(await loadOwnerConfirm(ORG)).toEqual({ ...signed, email: "new@example.com" });
  });

  it("leaves an old email that logs in to another org alone", async () => {
    mockBucket.clear();
    await saveOwnerEmail("old@example.com", { org: "other-org-cd34", element: "fire" });
    await saveOwnerConfirm({ ...signed, pendingEmail: "new@example.com" });
    const change = await loadOwnerEmailChange((await startOwnerEmailChange("new@example.com", who))!);

    tick();
    expect(await completeOwnerEmailChange(change!)).toEqual(who);

    expect(await findOwnerByEmail("old@example.com")).toEqual({ org: "other-org-cd34", element: "fire" });
  });

  // The hole this closes: on main, the confirmation form wrote the typed email
  // straight into the login index, so the person who really holds it was sent
  // a login link to the other org instead of being able to register.
  it("lets the real holder of a typed email still register with it", async () => {
    await startOwnerEmailChange("someone@example.com", who);
    const registration: PendingRegistration = {
      v: 1,
      id: "0123456789abcdef0123456789abcdef",
      orgName: "Someone Org",
      element: "fire",
      mentorOnly: false,
      confirm: { name: "Someone", title: "", credit: "Someone Org", email: "someone@example.com", roles: signed.roles },
      terms: [...CONFIRM_TERMS],
      createdAt: "2026-11-30T08:00:00.000Z",
    };

    const done = await completeRegistration(registration);

    expect(done.created).toBe(true);
    expect(done.who.org).not.toBe(ORG);
    expect(await findOwnerByEmail("someone@example.com")).toEqual(done.who);
  });
});
