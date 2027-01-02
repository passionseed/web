/** @jest-environment node */
import { NextRequest } from "next/server";

import { POST as forgot } from "@/app/api/auth/forgot-password/route";
import { POST as reset } from "@/app/api/auth/reset-password/route";
import { GET as recovery } from "@/app/auth/recovery/route";

const auth = {
  resetPasswordForEmail: jest.fn(),
  exchangeCodeForSession: jest.fn(),
  getClaims: jest.fn(),
  updateUser: jest.fn(),
  signInWithPassword: jest.fn(),
  signOut: jest.fn(),
};
/** Where the link opens when the asking host is not ours. */
const SITE = process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || "https://passionseed.org";
const jar = new Map<string, string>();

jest.mock("@/utils/supabase/server", () => ({ createClient: async () => ({ auth }) }));
jest.mock("next/server", () => ({ ...jest.requireActual("next/server"), after: jest.fn() }));
jest.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    set: (name: string, value: string) => void jar.set(name, value),
  }),
}));
jest.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
jest.mock("@/lib/auth/requestPasswordReset", () => {
  const actual = jest.requireActual("@/lib/auth/requestPasswordReset");
  return { ...actual, resetRequestOutcome: (request: Promise<never>) => actual.resetRequestOutcome(request, 5) };
});

const session = (method: string, ageSeconds = 5) => ({
  data: { claims: { email: "somchart@example.com", amr: [{ method, timestamp: Date.now() / 1000 - ageSeconds }] } },
  error: null,
});

let log: jest.SpyInstance;
beforeEach(() => {
  jar.clear();
  log = jest.spyOn(console, "error").mockImplementation(() => {});
  auth.signOut.mockResolvedValue({ error: null });
});
afterEach(() => log.mockRestore());

describe("asking for a reset link", () => {
  const ask = (body: unknown, host = "passionseed.org") =>
    forgot(new NextRequest("https://passionseed.org/api/auth/forgot-password", { method: "POST", headers: { host }, body: JSON.stringify(body) }));
  const email = "somchart@example.com";

  it("answers the same for an email with and without an account, and logs no email", async () => {
    auth.resetPasswordForEmail.mockResolvedValueOnce({ error: null });
    const unknown = await ask({ email });
    auth.resetPasswordForEmail.mockResolvedValueOnce({ error: { code: "over_email_send_rate_limit", status: 429, message: email } });
    const known = await ask({ email });
    expect([known.status, await known.text()]).toEqual([unknown.status, await unknown.text()]);
    expect(known.status).toBe(200);
    expect(JSON.stringify(log.mock.calls)).not.toContain(email);
  });

  it("remembers where the person was going, on this site only", async () => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    await ask({ email, next: "/shift-high/team" });
    expect(jar.get("ps_reset_next")).toBe("/shift-high/team");
    await ask({ email, next: "//evil.invalid" });
    expect(jar.get("ps_reset_next")).toBe("/me");
  });

  it.each([
    ["passionseed.org", SITE],
    ["www.passionseed.org", SITE],
    ["pr-12.passionseed.org", "https://pr-12.passionseed.org"],
    ["evil.invalid", SITE],
    ["evil.invalid/x.passionseed.org", SITE],
    ["passionseed.org.evil.invalid", SITE],
  ])("asked on %s, the link opens on %s", async (host, origin) => {
    auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    await ask({ email }, host);
    expect(auth.resetPasswordForEmail).toHaveBeenCalledWith(email, { redirectTo: `${origin}/reset-password` });
  });

  it("says when it could not ask at all", async () => {
    auth.resetPasswordForEmail.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect((await ask({ email })).status).toBe(503);
    auth.resetPasswordForEmail.mockResolvedValueOnce({ error: { code: "over_request_rate_limit", status: 429 } });
    expect((await ask({ email })).status).toBe(429);
  });

  it.each([{}, { email: 1 }, { email: "nope" }, null])("refuses %p before asking Supabase", async (body) => {
    expect((await ask(body)).status).toBe(400);
    expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });
});

describe("opening a reset link", () => {
  const open = (query: string) =>
    recovery(new Request(`https://passionseed.org/auth/recovery${query}`)).then(
      () => "no redirect",
      (error: Error) => error.message.replace("REDIRECT ", "")
    );

  it("shows the form, with the page they came for", async () => {
    jar.set("ps_reset_next", "/shift-high/team");
    auth.exchangeCodeForSession.mockResolvedValue({ error: null });
    auth.getClaims.mockResolvedValue(session("recovery"));
    expect(await open("?code=c")).toBe("/reset-password?next=%2Fshift-high%2Fteam");
  });

  it("calls a used or expired code dead, even with a good session already open", async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: { code: "flow_state_not_found" } });
    auth.getClaims.mockResolvedValue(session("recovery"));
    expect(await open("?code=c")).toBe("/reset-password?link=expired&next=%2Fme");
  });

  it("does not take a Google or Discord code for a reset link", async () => {
    auth.exchangeCodeForSession.mockResolvedValue({ error: null });
    auth.getClaims.mockResolvedValue(session("oauth"));
    expect(await open("?code=c")).toContain("link=expired");
  });

  it("needs a code", async () => {
    expect(await open("")).toContain("link=expired");
    expect(auth.exchangeCodeForSession).not.toHaveBeenCalled();
  });
});

describe("saving the new password", () => {
  const save = (password: unknown) =>
    reset(new Request("https://passionseed.org/api/auth/reset-password", { method: "POST", body: JSON.stringify({ password }) }));

  it.each([
    ["Google or Discord", session("oauth")],
    ["a password", session("password")],
    ["a reset link opened too long ago", session("recovery", 16 * 60)],
    ["a forged token", { data: null, error: { message: "Invalid JWT signature" } }],
    ["nobody", { data: null, error: null }],
  ])("refuses a session opened by %s", async (_, claims) => {
    auth.getClaims.mockResolvedValue(claims);
    const response = await save("long-enough-1");
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: "link" });
    expect(auth.updateUser).not.toHaveBeenCalled();
  });

  it("saves, stays signed in, and uses up the link's permission", async () => {
    auth.getClaims.mockResolvedValue(session("recovery"));
    auth.updateUser.mockResolvedValue({ data: { user: { email: "somchart@example.com" } }, error: null });
    auth.signInWithPassword.mockResolvedValue({ error: null });
    expect((await save("long-enough-1")).status).toBe(200);
    expect(auth.updateUser).toHaveBeenCalledWith({ password: "long-enough-1" });
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: "somchart@example.com", password: "long-enough-1" });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it("still succeeds when the session cannot be renewed", async () => {
    auth.getClaims.mockResolvedValue(session("recovery"));
    auth.updateUser.mockResolvedValue({ data: { user: { email: "somchart@example.com" } }, error: null });
    auth.signInWithPassword.mockResolvedValue({ error: { code: "over_request_rate_limit" } });
    expect((await save("long-enough-1")).status).toBe(200);
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it.each([
    [{ code: "weak_password", status: 422 }, 422, "weak"],
    [{ code: "same_password", status: 422 }, 422, "same"],
    [{ code: "session_not_found", status: 403 }, 403, "link"],
    [{ code: "over_request_rate_limit", status: 429 }, 429, "busy"],
    [{ name: "AuthRetryableFetchError", status: 0 }, 503, "offline"],
  ])("explains %p", async (error, status, name) => {
    auth.getClaims.mockResolvedValue(session("recovery"));
    auth.updateUser.mockResolvedValue({ data: { user: null }, error });
    const response = await save("long-enough-1");
    expect([response.status, await response.json()]).toEqual([status, { error: name }]);
  });

  it.each(["short", 123456, undefined])("refuses %p as a password", async (password) => {
    auth.getClaims.mockResolvedValue(session("recovery"));
    expect((await save(password)).status).toBe(422);
    expect(auth.updateUser).not.toHaveBeenCalled();
  });
});
