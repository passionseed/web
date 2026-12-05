/**
 * @jest-environment node
 */
import { isResendLimitError, sendTransactional, sentByBrevoAfterResendLimit, sendWithBrevo } from "../brevo-fallback";
import { sendWithMailerSend } from "../mailersend";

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
  delete process.env.EMAIL_PRIMARY;
  delete process.env.MAILERSEND_API_KEY;
  delete process.env.MAILERSEND_FROM_EMAIL;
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

describe("sendTransactional", () => {
  const limit = { message: "You have reached your daily email sending quota.", statusCode: 429, name: "daily_quota_exceeded" };

  it("by default tries Resend first and uses Brevo only on a limit error", async () => {
    const resendOk = jest.fn().mockResolvedValue({ error: null });
    await expect(sendTransactional(message, resendOk)).resolves.toEqual({ error: null });
    expect(fetchMock).not.toHaveBeenCalled();

    const resendCapped = jest.fn().mockResolvedValue({ error: limit });
    await expect(sendTransactional(message, resendCapped)).resolves.toEqual({ error: null });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("with EMAIL_PRIMARY=brevo skips Resend when Brevo sends", async () => {
    process.env.EMAIL_PRIMARY = "brevo";
    const resendSend = jest.fn();
    await expect(sendTransactional(message, resendSend)).resolves.toEqual({ error: null });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(resendSend).not.toHaveBeenCalled();
  });

  it("with EMAIL_PRIMARY=brevo falls back to Resend when Brevo fails, and does not retry Brevo", async () => {
    process.env.EMAIL_PRIMARY = "brevo";
    fetchMock.mockResolvedValue({ ok: false, status: 429 });
    const resendSend = jest.fn().mockResolvedValue({ error: limit });
    await expect(sendTransactional(message, resendSend)).resolves.toEqual({ error: limit });
    expect(resendSend).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("ignores EMAIL_PRIMARY=brevo without a Brevo key", async () => {
    process.env.EMAIL_PRIMARY = "brevo";
    delete process.env.BREVO_API_KEY;
    const resendSend = jest.fn().mockResolvedValue({ error: null });
    await expect(sendTransactional(message, resendSend)).resolves.toEqual({ error: null });
    expect(resendSend).toHaveBeenCalledTimes(1);
  });
});

describe("MailerSend as the last backup", () => {
  const limit = { message: "quota", statusCode: 429, name: "daily_quota_exceeded" };
  const urls = () => fetchMock.mock.calls.map(([url]) => url);

  beforeEach(() => {
    process.env.MAILERSEND_API_KEY = "ms-key";
  });

  it("sends from hi@mail.passionseed.org with the original display name, body and reply-to", async () => {
    await expect(sendWithMailerSend(message)).resolves.toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.mailersend.com/v1/email");
    expect(init.headers.authorization).toBe("Bearer ms-key");
    expect(JSON.parse(init.body)).toEqual({
      from: { email: "hi@mail.passionseed.org", name: "PassionSeed" },
      to: [{ email: "student@example.com" }],
      subject: "รหัสเข้า",
      html: "<p>สวัสดี</p>",
      text: "สวัสดี",
      reply_to: { email: "hi@passionseed.org" },
    });
  });

  it("is off without a key", async () => {
    delete process.env.MAILERSEND_API_KEY;
    await expect(sendWithMailerSend(message)).resolves.toEqual({ ok: false, reason: "MAILERSEND_API_KEY not set" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("takes the message when Resend and Brevo are both over their limits", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("brevo") ? { ok: false, status: 429 } : { ok: true, status: 202 },
    );
    const resendSend = jest.fn().mockResolvedValue({ error: limit });
    await expect(sendTransactional(message, resendSend)).resolves.toEqual({ error: null });
    expect(urls()).toEqual(["https://api.brevo.com/v3/smtp/email", "https://api.mailersend.com/v1/email"]);
  });

  it("is used straight after Resend when Brevo has no key", async () => {
    delete process.env.BREVO_API_KEY;
    const resendSend = jest.fn().mockResolvedValue({ error: limit });
    await expect(sendTransactional(message, resendSend)).resolves.toEqual({ error: null });
    expect(urls()).toEqual(["https://api.mailersend.com/v1/email"]);
  });

  it("is not used for a Resend error about the message itself", async () => {
    const bad = { message: "bad", statusCode: 422, name: "validation_error" };
    const resendSend = jest.fn().mockResolvedValue({ error: bad });
    await expect(sendTransactional(message, resendSend)).resolves.toEqual({ error: bad });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("with EMAIL_PRIMARY=brevo is tried after Brevo and Resend both fail", async () => {
    process.env.EMAIL_PRIMARY = "brevo";
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("brevo") ? { ok: false, status: 429 } : { ok: true, status: 202 },
    );
    const resendSend = jest.fn().mockResolvedValue({ error: limit });
    await expect(sendTransactional(message, resendSend)).resolves.toEqual({ error: null });
    expect(urls()).toEqual(["https://api.brevo.com/v3/smtp/email", "https://api.mailersend.com/v1/email"]);
  });

  it("with EMAIL_PRIMARY=mailersend goes first and skips Resend when it sends", async () => {
    process.env.EMAIL_PRIMARY = "mailersend";
    const resendSend = jest.fn();
    await expect(sendTransactional(message, resendSend)).resolves.toEqual({ error: null });
    expect(urls()).toEqual(["https://api.mailersend.com/v1/email"]);
    expect(resendSend).not.toHaveBeenCalled();
  });

  it("with EMAIL_PRIMARY=mailersend falls back to Resend, then Brevo, without retrying MailerSend", async () => {
    process.env.EMAIL_PRIMARY = "mailersend";
    fetchMock.mockImplementation(async (url: string) =>
      url.includes("mailersend") ? { ok: false, status: 429 } : { ok: true, status: 201 },
    );
    const resendSend = jest.fn().mockResolvedValue({ error: limit });
    await expect(sendTransactional(message, resendSend)).resolves.toEqual({ error: null });
    expect(urls()).toEqual(["https://api.mailersend.com/v1/email", "https://api.brevo.com/v3/smtp/email"]);
  });
});
