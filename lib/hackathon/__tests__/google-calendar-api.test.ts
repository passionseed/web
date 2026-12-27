/** @jest-environment node */
import { CALENDAR_SCOPE, consentUrl, googleConfig, openToken, sealToken } from "../google-calendar-api";

jest.mock("server-only", () => ({}));

const config = { clientId: "id.apps.example", clientSecret: "test-secret" };

describe("mentor Google Calendar keys and tokens", () => {
  const env = process.env;
  afterEach(() => {
    process.env = env;
  });

  it("is off until both keys are set", () => {
    process.env = { ...env, GOOGLE_CALENDAR_CLIENT_ID: "id", GOOGLE_CALENDAR_CLIENT_SECRET: "" };
    expect(googleConfig()).toBeNull();
    process.env = { ...env, GOOGLE_CALENDAR_CLIENT_ID: "id", GOOGLE_CALENDAR_CLIENT_SECRET: "s" };
    expect(googleConfig()).toEqual({ clientId: "id", clientSecret: "s" });
  });

  it("stores the refresh token unreadable, and reads it back with the same secret only", () => {
    const sealed = sealToken(config, "refresh-token-value");
    expect(sealed).not.toContain("refresh-token-value");
    expect(sealToken(config, "refresh-token-value")).not.toBe(sealed);
    expect(openToken(config, sealed)).toBe("refresh-token-value");
    expect(openToken({ ...config, clientSecret: "another" }, sealed)).toBeNull();
    expect(openToken(config, "not.a.token")).toBeNull();
  });

  it("asks Google for the app's own calendar only, with a lasting token", () => {
    const url = new URL(consentUrl(config, "https://example.test/cb", "state123"));
    expect(url.searchParams.get("scope")).toBe(CALENDAR_SCOPE);
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("state")).toBe("state123");
    expect(url.searchParams.get("redirect_uri")).toBe("https://example.test/cb");
  });
});
