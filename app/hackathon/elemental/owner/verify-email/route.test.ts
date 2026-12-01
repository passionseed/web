/** @jest-environment node */
import { NextRequest } from "next/server";

import { POST as confirm } from "@/app/api/hackathon/elemental/owner-confirm/route";
import { findOwnerByEmail, loadOwnerConfirm, saveOwnerEmail } from "@/lib/hackathon/elemental/owner-confirm-store";
import { sendOwnerEmailChangeEmail } from "@/lib/hackathon/elemental/owner-login-email";
import { signOwnerLink } from "@/lib/hackathon/elemental/owner-link";
import { OWNER_SESSION_COOKIE, readOwnerToken } from "@/lib/hackathon/elemental/owner-session";

import { GET } from "./route";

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
const who = { org: ORG, element: "water" as const };

/** Saves the confirmation with this email and returns the token from the link we'd email, if any. */
async function saveEmail(email: string, org = ORG): Promise<string | null> {
  (sendOwnerEmailChangeEmail as jest.Mock).mockClear();
  tick();
  await confirm(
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
  await Promise.all(mockAfter.splice(0));
  const call = (sendOwnerEmailChangeEmail as jest.Mock).mock.calls[0];
  return call ? (call[1] as string) : null;
}

function open(token: string) {
  tick();
  return GET(new NextRequest(`https://www.passionseed.org/hackathon/elemental/owner/verify-email?t=${encodeURIComponent(token)}`));
}
const landed = (res: Response) => new URL(res.headers.get("location")!).searchParams.get("email");
const session = (res: Response) => {
  const cookie = res.headers.getSetCookie().find((c) => c.startsWith(`${OWNER_SESSION_COOKIE}=`));
  return cookie ? readOwnerToken("session", decodeURIComponent(cookie.split(";")[0].split("=")[1])) : null;
};

describe("GET /hackathon/elemental/owner/verify-email", () => {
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
    mockAfter.length = 0;
    await saveOwnerEmail("old@example.com", who);
    await saveEmail("old@example.com");
  });

  afterAll(() => {
    jest.useRealTimers();
    global.fetch = originalFetch;
  });

  it("makes the new email the login, retires the old one, and logs in", async () => {
    const token = await saveEmail("new@example.com");
    expect(token).not.toBeNull();
    expect(await findOwnerByEmail("old@example.com")).toEqual(who);

    const res = await open(token!);

    expect(res.status).toBe(303);
    expect(landed(res)).toBe("changed");
    expect(session(res)).toEqual(who);
    expect(await findOwnerByEmail("new@example.com")).toEqual(who);
    expect(await findOwnerByEmail("old@example.com")).toBeNull();
    const record = await loadOwnerConfirm(ORG);
    expect(record?.email).toBe("new@example.com");
    expect(record?.pendingEmail).toBeUndefined();
  });

  it("works once", async () => {
    const token = await saveEmail("new@example.com");
    expect(landed(await open(token!))).toBe("changed");

    const again = await open(token!);

    expect(landed(again)).toBe("failed");
    expect(session(again)).toBeNull();
  });

  it("refuses a link for an email the owner has since replaced", async () => {
    const first = await saveEmail("typo@example.com");
    await saveEmail("new@example.com");

    const res = await open(first!);

    expect(landed(res)).toBe("failed");
    expect(session(res)).toBeNull();
    expect(await findOwnerByEmail("typo@example.com")).toBeNull();
    expect(await findOwnerByEmail("old@example.com")).toEqual(who);
  });

  it("refuses, with the same words, an email another org logged in with meanwhile", async () => {
    const token = await saveEmail("new@example.com");
    await saveOwnerEmail("new@example.com", { org: "other-org-cd34", element: "fire" });

    const res = await open(token!);

    expect(landed(res)).toBe("failed");
    expect(session(res)).toBeNull();
    expect(await findOwnerByEmail("new@example.com")).toEqual({ org: "other-org-cd34", element: "fire" });
    expect(await findOwnerByEmail("old@example.com")).toEqual(who);
  });

  it("refuses a forged or cut-short token without touching the bucket", async () => {
    const token = await saveEmail("new@example.com");
    const size = mockBucket.size;

    for (const bad of ["junk", `${token!.slice(0, -2)}xx`, token!.replace(/\.\d+\./, ".9999999999999.")]) {
      expect(landed(await open(bad))).toBe("failed");
    }
    expect(mockBucket.size).toBe(size);
    expect(await findOwnerByEmail("new@example.com")).toBeNull();
  });
});
