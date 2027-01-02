/** @jest-environment node */
import { accountHint } from "../accountHint";
import { authErrorKind } from "../authErrorKind";
import { inAppBrowser } from "../inAppBrowser";
import { loginPath, withNext } from "../loginPath";
import { asLoginReason, loginFailurePath, loginReason } from "../loginReason";
import { hasRecentRecovery, RECOVERY_WINDOW_SECONDS, recoveringAccount } from "../recoveryProof";
import { resetRequestOutcome } from "../requestPasswordReset";

const params = (value: Record<string, string>) => new URLSearchParams(value);

describe("loginPath", () => {
  it("keeps the page people came for, query and all", () => {
    const url = new URL(loginPath("/shift-high/team?a=1&b=2"), "https://passionseed.org");
    expect(url.pathname).toBe("/login");
    expect(url.searchParams.get("next")).toBe("/shift-high/team?a=1&b=2");
  });

  it.each(["https://evil.invalid", "//evil.invalid", "/\\evil.invalid", "/\t/evil.invalid", "javascript:alert(1)", undefined, null, ["/a"]])(
    "never carries %p",
    (next) => {
      expect(new URL(withNext("/forgot-password", next), "https://passionseed.org").searchParams.get("next")).toBe("/me");
    }
  );
});

describe("loginReason", () => {
  it.each([
    [{ error: "access_denied", error_description: "The user denied the request" }, "cancelled"],
    [{ error: "access_denied", error_code: "signup_disabled" }, "failed"],
    [{ error: "invalid_request", error_code: "bad_oauth_state" }, "expired"],
    [{ error: "access_denied", error_code: "otp_expired" }, "expired"],
    [{ error: "access_denied", error_code: "over_request_rate_limit" }, "busy"],
    [{ error: "server_error" }, "failed"],
    [{}, "failed"],
  ])("reads %p as %s", (value, reason) => {
    expect(loginReason(params(value as Record<string, string>))).toBe(reason);
  });

  it("accepts only its own list", () => {
    expect(asLoginReason("cancelled")).toBe("cancelled");
    for (const value of ["<b>hi</b>", "toString", "", undefined, ["failed"]]) expect(asLoginReason(value)).toBeNull();
  });

  it("returns to /login without any text from the address", () => {
    const path = loginFailurePath("/map/1", params({ error: "server_error", error_description: "Call 02-000-0000" }));
    expect(path).toBe("/login?reason=failed&next=%2Fmap%2F1");
  });

  it.each([{ error_code: "identity_already_exists" }, { error_code: "provider_email_needs_verification" }])(
    "keeps the page with steps for %p",
    (value) => {
      const url = new URL(loginFailurePath("/map/1", params(value)), "https://passionseed.org");
      expect(url.pathname).toBe("/auth/auth-code-error");
      expect(url.searchParams.get("error_code")).toBe(value.error_code);
      expect(url.searchParams.get("next")).toBe("/map/1");
    }
  );
});

describe("inAppBrowser", () => {
  const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
  const ANDROID = "Mozilla/5.0 (Linux; Android 15; SM-A556E; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0 Mobile Safari/537.36";
  it.each([
    [`${IOS} Mobile/15E148 Safari Line/14.20.0`, "line"],
    [`${ANDROID} Line/14.19.1/IAB`, "line"],
    [`${IOS} Mobile/22B83 Instagram 360.0.0.30.109 (iPhone15,2; iOS 18_1; th_TH)`, "instagram"],
    [`${IOS} Mobile/22B83 [FBAN/FBIOS;FBAV/490.0.0.38.107;FBBV/1]`, "facebook"],
    [`${ANDROID} [FB_IAB/FB4A;FBAV/490.0.0.63.82;]`, "facebook"],
    [`${IOS} Mobile/22B83 [FBAN/MessengerForiOS;FBAV/480.0;FBBV/1]`, "messenger"],
    [`${ANDROID} [FB_IAB/Orca-Android;FBAV/480.0;]`, "messenger"],
    [`${IOS} Version/18.1 Mobile/15E148 Safari/604.1`, null],
    [`${IOS} CriOS/131.0 Mobile/15E148 Safari/604.1`, null],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) Online/1 Headline/2 Chrome/131.0", null],
    [null, null],
  ])("%s -> %s", (ua, app) => expect(inAppBrowser(ua)).toBe(app));
});

describe("accountHint", () => {
  it.each([
    ["somchart@example.com", "so•••"],
    ["abc@example.com", "a•••"],
    ["a@example.com", "a•••"],
    ["", null],
    [undefined, null],
  ])("%p -> %p", (email, hint) => expect(accountHint(email)).toBe(hint));
});

describe("authErrorKind", () => {
  it.each([
    [{ status: 429 }, "busy"],
    [{ status: 0, name: "AuthRetryableFetchError" }, "offline"],
    [new TypeError("Failed to fetch"), "offline"],
    [{ status: 503 }, "offline"],
    [{ status: 400, code: "invalid_credentials" }, "refused"],
  ])("%p -> %s", (error, kind) => expect(authErrorKind(error)).toBe(kind));
});

describe("hasRecentRecovery", () => {
  const now = 1_800_000_000;
  const amr = (method: string, age: number) => ({ amr: [{ method, timestamp: now - age }] });
  it("accepts a reset link opened just now", () => {
    expect(hasRecentRecovery(amr("recovery", 5), now)).toBe(true);
    expect(hasRecentRecovery(amr("recovery", RECOVERY_WINDOW_SECONDS), now)).toBe(true);
  });
  it.each([
    ["an old reset", amr("recovery", RECOVERY_WINDOW_SECONDS + 1)],
    ["a time in the future", amr("recovery", -3600)],
    ["Google or Discord", amr("oauth", 5)],
    ["a password", amr("password", 5)],
    ["a magic link", amr("otp", 5)],
    ["a method without a time", { amr: ["recovery"] }],
    ["a time that is not a number", { amr: [{ method: "recovery", timestamp: String(now) }] }],
    ["no amr", {}],
    ["no claims", null],
  ])("refuses %s", (_, claims) => expect(hasRecentRecovery(claims, now)).toBe(false));

  it("trusts only claims Supabase verified", async () => {
    const claims = { email: "somchart@example.com", amr: [{ method: "recovery", timestamp: Date.now() / 1000 }] };
    const client = (result: unknown) => ({ auth: { getClaims: async () => result } }) as never;
    expect(await recoveringAccount(client({ data: { claims }, error: null }))).toEqual({ hint: "so•••" });
    expect(await recoveringAccount(client({ data: { claims }, error: { message: "Invalid JWT signature" } }))).toBeNull();
    expect(await recoveringAccount(client({ data: null, error: null }))).toBeNull();
  });
});

describe("resetRequestOutcome", () => {
  const WAIT = 40;
  const outcome = async (request: Promise<unknown>) => {
    const start = performance.now();
    const result = await resetRequestOutcome(request as never, WAIT);
    return { result, waited: performance.now() - start >= WAIT - 5 };
  };
  beforeEach(() => void jest.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ["an unknown email", Promise.resolve({ error: null })],
    ["a mail limit on a known email", Promise.resolve({ error: { code: "over_email_send_rate_limit", status: 429 } })],
    ["a mail server failure", Promise.resolve({ error: { code: "unexpected_failure", status: 500 } })],
    ["a slow send", new Promise(() => {})],
  ])("says the same, after the same wait, for %s", async (_, request) => {
    expect(await outcome(request)).toEqual({ result: "sent", waited: true });
  });

  it("reports a rate limit that comes before the email is looked up, and a dead network", async () => {
    expect((await outcome(Promise.resolve({ error: { code: "over_request_rate_limit", status: 429 } }))).result).toBe("busy");
    expect((await outcome(Promise.resolve({ error: { name: "AuthRetryableFetchError", status: 0 } }))).result).toBe("offline");
    expect((await outcome(Promise.reject(new TypeError("fetch failed")))).result).toBe("offline");
  });
});
