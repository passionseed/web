/** @jest-environment node */

import { plainDiscordText, postBetaEvidence } from "../discord-webhook";

describe("plainDiscordText", () => {
  it("breaks mentions and strips control characters", () => {
    const text = plainDiscordText("@everyone\nhi @here");
    expect(text).not.toMatch(/@everyone|@here/);
    expect(text).not.toContain("\n");
  });

  it("caps the length", () => {
    expect(plainDiscordText("x".repeat(500))).toHaveLength(120);
  });
});

describe("postBetaEvidence", () => {
  const originalFetch = global.fetch;
  const originalUrl = process.env.DISCORD_WEBHOOK_URL;

  afterEach(() => {
    global.fetch = originalFetch;
    process.env.DISCORD_WEBHOOK_URL = originalUrl;
  });

  it("sends with mentions disabled", async () => {
    process.env.DISCORD_WEBHOOK_URL = "https://discord.test/webhook";
    const fetchMock = jest.fn().mockResolvedValue({ ok: true });
    global.fetch = fetchMock as unknown as typeof fetch;

    await postBetaEvidence(new Blob(["x"], { type: "image/png" }), {
      fullName: "@everyone",
      email: "a@example.com",
    });

    const body = fetchMock.mock.calls[0][1].body as FormData;
    const payload = JSON.parse(body.get("payload_json") as string);
    expect(payload.allowed_mentions).toEqual({ parse: [] });
    expect(payload.content).not.toContain("@everyone");
  });

  it("does nothing without a webhook url", async () => {
    delete process.env.DISCORD_WEBHOOK_URL;
    const fetchMock = jest.fn();
    global.fetch = fetchMock as unknown as typeof fetch;
    await postBetaEvidence(new Blob(["x"]), { fullName: "A", email: "b" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
