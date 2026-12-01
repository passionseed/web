/** @jest-environment node */
import { NextRequest } from "next/server";

import { findOwnerByEmail, loadOwnerConfirm, saveOwnerEmail } from "@/lib/hackathon/elemental/owner-confirm-store";
import { sendOwnerEmailChangeEmail } from "@/lib/hackathon/elemental/owner-login-email";
import { signOwnerLink } from "@/lib/hackathon/elemental/owner-link";

import { POST } from "./route";

process.env.ELEMENTAL_OWNER_LINK_SECRET = "test-secret";

/** An in-memory bucket: putText/deleteFile write it, fetch(publicUrl) and listObjects read it. */
const mockBucket = new Map<string, string>();
const mockAfter: Promise<unknown>[] = [];

jest.mock("next/server", () => ({
  ...jest.requireActual("next/server"),
  after: (task: () => Promise<unknown>) => {
    mockAfter.push(Promise.resolve().then(task));
  },
}));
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
jest.mock("@/lib/security/request-origin", () => ({ isTrustedAdminRequest: () => true }));
jest.mock("@/lib/expert-interview/rate-limiter", () => ({ checkRateLimit: async () => ({ allowed: true }) }));
jest.mock("@/lib/hackathon/elemental/owner-mentor-store", () => ({ closeOwnerMentor: jest.fn() }));
jest.mock("@/lib/hackathon/elemental/owner-login-email", () => ({ sendOwnerEmailChangeEmail: jest.fn() }));

/** Only Date is faked, so each save gets a later timestamp in its key (records sort by it). */
const tick = () => jest.setSystemTime(Date.now() + 1000);
const REAL_TIMERS = [
  "hrtime", "nextTick", "performance", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame",
  "requestIdleCallback", "cancelIdleCallback", "setImmediate", "clearImmediate", "setInterval", "clearInterval",
  "setTimeout", "clearTimeout",
] as const;

const ORG = "test-org-ab12";
const OTHER_ORG = "other-org-cd34";

function confirm(email: string, org = ORG) {
  tick();
  return POST(
    new NextRequest("https://www.passionseed.org/api/hackathon/elemental/owner-confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        o: org,
        el: "water",
        s: signOwnerLink(org, "water"),
        name: "Test Owner",
        title: "",
        credit: "Test Org",
        email,
        roles: { clip: true, judge: false, demoDay: false, mentor: false },
        agree: true,
      }),
    })
  );
}

async function settle() {
  await Promise.all(mockAfter.splice(0));
}

describe("POST /api/hackathon/elemental/owner-confirm", () => {
  const originalFetch = global.fetch;

  beforeAll(() => {
    jest.useFakeTimers({ doNotFake: [...REAL_TIMERS], now: new Date("2026-11-30T10:00:00Z") });
    global.fetch = jest.fn(async (url: string | URL | Request) => {
      const body = mockBucket.get(String(url).replace("https://bucket.test/", ""));
      return body === undefined ? new Response(null, { status: 404 }) : new Response(body, { status: 200 });
    }) as unknown as typeof fetch;
  });

  beforeEach(() => {
    mockBucket.clear();
    mockAfter.length = 0;
    jest.clearAllMocks();
  });

  afterAll(() => {
    jest.useRealTimers();
    global.fetch = originalFetch;
  });

  // On main before this fix, the route wrote any typed email straight into the
  // login index: an owner page could claim someone else's address, and that
  // person then couldn't register with it.
  it("keeps a typed email out of the login index until its link is opened", async () => {
    const res = await confirm("someone@example.com");
    await settle();

    expect(res.status).toBe(200);
    expect(await findOwnerByEmail("someone@example.com")).toBeNull();
  });

  it("saves a new email as pending, keeps the old login and emails a link to the new address only", async () => {
    await saveOwnerEmail("old@example.com", { org: ORG, element: "water" });
    await confirm("old@example.com");

    const res = await confirm("new@example.com");
    await settle();

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.record).toMatchObject({ email: "old@example.com", pendingEmail: "new@example.com" });
    expect(await loadOwnerConfirm(ORG)).toMatchObject({ email: "old@example.com", pendingEmail: "new@example.com" });
    expect(await findOwnerByEmail("old@example.com")).toEqual({ org: ORG, element: "water" });
    expect(await findOwnerByEmail("new@example.com")).toBeNull();
    expect(sendOwnerEmailChangeEmail).toHaveBeenCalledTimes(1);
    expect((sendOwnerEmailChangeEmail as jest.Mock).mock.calls[0][0]).toBe("new@example.com");
  });

  it("answers the same for another owner's email, and sends nothing", async () => {
    await saveOwnerEmail("taken@example.com", { org: OTHER_ORG, element: "fire" });

    const taken = await confirm("taken@example.com");
    await settle();
    const free = await confirm("free@example.com");
    await settle();

    expect(taken.status).toBe(free.status);
    const [takenBody, freeBody] = [await taken.json(), await free.json()];
    expect(takenBody.record.pendingEmail).toBe("taken@example.com");
    expect(Object.keys(takenBody).sort()).toEqual(Object.keys(freeBody).sort());
    expect(JSON.stringify(takenBody)).not.toContain(OTHER_ORG);
    expect(sendOwnerEmailChangeEmail).toHaveBeenCalledTimes(1);
    expect((sendOwnerEmailChangeEmail as jest.Mock).mock.calls[0][0]).toBe("free@example.com");
    expect(await findOwnerByEmail("taken@example.com")).toEqual({ org: OTHER_ORG, element: "fire" });
  });

  it("saves an email that already logs in to this org straight away, with no link", async () => {
    await saveOwnerEmail("owner@example.com", { org: ORG, element: "water" });

    const res = await confirm("owner@example.com");
    await settle();

    expect(res.status).toBe(200);
    const { record } = await res.json();
    expect(record.email).toBe("owner@example.com");
    expect(record.pendingEmail).toBeUndefined();
    expect(sendOwnerEmailChangeEmail).not.toHaveBeenCalled();
  });
});
