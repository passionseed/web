/**
 * @jest-environment node
 */
import { isResendLimitError, sentByBrevoAfterResendLimit, sendWithBrevo } from "../brevo-fallback";

const message = {
  from: "PassionSeed <hi@noreply.passionseed.org>",
  to: ["student@example.com"],
  subject: "รหัสเข้า",
  html: "<p>สวัสดี</p>",
  text: "สวัสดี",
  replyTo: "hi@passionseed.org",
};

const env = { ...process.env };
let fetchMock: jest.Mock;

beforeEach(() => {
  process.env = { ...env, BREVO_API_KEY: "test-key" };
  delete process.env.BREVO_FROM_EMAIL;
  fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 201 });
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  process.env = env;
  jest.restoreAllMocks();
});

describe("isResendLimitError", () => {
  it("matches the daily quota, rate limit and any 429", () => {
    expect(isResendLimitError({ statusCode: 429, name: "x" })).toBe(true);
    expect(isResendLimitError({ name: "daily_quota_exceeded" })).toBe(true);
    expect(isResendLimitError({ name: "rate_limit_exceeded" })).toBe(true);
  });

  it("ignores errors about the message itself", () => {
    expect(isResendLimitError({ statusCode: 422, name: "validation_error" })).toBe(false);
    expect(isResendLimitError(null)).toBe(false);
  });
});

describe("sendWithBrevo", () => {
  it("sends from events@ with the original display name, body and reply-to", async () => {
    await expect(sendWithBrevo(message)).resolves.toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init.headers["api-key"]).toBe("test-key");
    expect(JSON.parse(init.body)).toEqual({
      sender: { name: "PassionSeed", email: "events@passionseed.org" },
      to: [{ email: "student@example.com" }],
      subject: "รหัสเข้า",
      htmlContent: "<p>สวัสดี</p>",
      textContent: "สวัสดี",
      replyTo: { email: "hi@passionseed.org" },
    });
  });

  it("is off without a key", async () => {
    delete process.env.BREVO_API_KEY;
    await expect(sendWithBrevo(message)).resolves.toEqual({ ok: false, reason: "BREVO_API_KEY not set" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reports a Brevo error instead of throwing", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401 });
    await expect(sendWithBrevo(message)).resolves.toEqual({ ok: false, reason: "brevo responded 401" });
  });
});

describe("sentByBrevoAfterResendLimit", () => {
  it("falls back only on a limit error", async () => {
    await expect(sentByBrevoAfterResendLimit({ statusCode: 429, name: "daily_quota_exceeded" }, message)).resolves.toBe(true);
    await expect(sentByBrevoAfterResendLimit({ statusCode: 422, name: "validation_error" }, message)).resolves.toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns false when Brevo also fails", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    await expect(sentByBrevoAfterResendLimit({ statusCode: 429 }, message)).resolves.toBe(false);
  });
});
