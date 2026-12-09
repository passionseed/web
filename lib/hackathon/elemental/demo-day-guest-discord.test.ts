/** @jest-environment node */

import { ADMIN_CHAT_CHANNEL_ID, guestDiscordMessage, notifyGuestSignup } from "./demo-day-guest-discord";
import type { GuestInput } from "./demo-day-guests";

const guest: GuestInput = {
  name: "Test Guest",
  organisation: "Test Media",
  guestType: "press",
  email: "guest@example.com",
  phone: "0812345678",
  companions: ["Photographer One"],
  photoOk: true,
  wish: "a private wish",
};

describe("guestDiscordMessage", () => {
  it("shows name, organisation, type and head count, never the contact or the wish", () => {
    const text = guestDiscordMessage(guest);
    expect(text).toContain("Test Guest · Test Media");
    expect(text).toContain("สื่อมวลชนหรือครีเอเตอร์ · 2 คน");
    expect(text).toContain("/admin/hackathon/guests");
    expect(text).not.toMatch(/guest@example\.com|0812345678|private wish|Photographer One/);
    expect(text).not.toContain("ขอไม่ถ่ายภาพ");
  });

  it("flags the no-photo sticker and leaves out a missing organisation", () => {
    const text = guestDiscordMessage({ ...guest, organisation: null, companions: [], photoOk: false });
    expect(text).toContain("**Test Guest**");
    expect(text).toContain("1 คน · ขอไม่ถ่ายภาพ");
  });

  it("can't ping or format: @ and markdown in a typed name are neutralised", () => {
    const text = guestDiscordMessage({ ...guest, name: "@everyone **big**", organisation: null });
    expect(text).not.toContain("@everyone");
    expect(text).toContain("\\*\\*big\\*\\*");
  });

  it("can't carry a clickable link: URL schemes and <...> are broken", () => {
    const text = guestDiscordMessage({ ...guest, name: "https://evil.example/login", organisation: "<https://x.example> <@123>" });
    const guestLine = text.split("\n")[0]; // the last line is our own staff-list link
    expect(guestLine).not.toMatch(/https?:\/\//);
    expect(guestLine).not.toMatch(/(^|[^\\])<(https|@)/);
  });
});

describe("notifyGuestSignup", () => {
  const realFetch = global.fetch;
  const env = process.env;
  let fetchMock: jest.Mock;

  beforeEach(() => {
    process.env = { ...env, DISCORD_BOT_TOKEN: "test-token" };
    delete process.env.DEMO_DAY_GUESTS_DISCORD_CHANNEL_ID;
    fetchMock = jest.fn(async () => new Response("{}", { status: 200 }));
    global.fetch = fetchMock as unknown as typeof fetch;
    jest.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    process.env = env;
    global.fetch = realFetch;
  });

  it("posts to #admin-chat with mentions switched off", async () => {
    await expect(notifyGuestSignup(guest)).resolves.toBe("sent");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`https://discord.com/api/v10/channels/${ADMIN_CHAT_CHANNEL_ID}/messages`);
    expect(init.headers.Authorization).toBe("Bot test-token");
    expect(JSON.parse(init.body)).toMatchObject({ allowed_mentions: { parse: [] }, flags: 4 });
  });

  it("uses the channel override when set", async () => {
    process.env.DEMO_DAY_GUESTS_DISCORD_CHANNEL_ID = "123";
    await notifyGuestSignup(guest);
    expect(fetchMock.mock.calls[0][0]).toContain("/channels/123/messages");
  });

  it("skips without a token and never throws on a Discord error", async () => {
    delete process.env.DISCORD_BOT_TOKEN;
    await expect(notifyGuestSignup(guest)).resolves.toBe("skipped");
    expect(fetchMock).not.toHaveBeenCalled();

    process.env.DISCORD_BOT_TOKEN = "test-token";
    fetchMock.mockImplementationOnce(async () => new Response("no", { status: 403 }));
    await expect(notifyGuestSignup(guest)).resolves.toBe("failed");
    fetchMock.mockImplementationOnce(async () => {
      throw new Error("network");
    });
    await expect(notifyGuestSignup(guest)).resolves.toBe("failed");
  });
});
