/** @jest-environment node */

import { CONTACT_LIMITS, countByStatus, validateContact, waitingFirst, type ContactInput, type ContactRow } from "./gallery-contact";
import { contactDiscordMessage, notifyGalleryContact } from "./gallery-contact-discord";
import { ADMIN_CHAT_CHANNEL_ID } from "./staff-discord";

const good = { name: "Test Visitor", organisation: "Test Co", email: "Visitor@Example.com", phoneOrLine: "", message: "We want to try it." };

describe("validateContact", () => {
  it("accepts an email or a phone/LINE on its own, and keeps a LINE ID's @", () => {
    expect(validateContact(good)).toEqual({
      ok: true,
      input: { name: "Test Visitor", organisation: "Test Co", email: "visitor@example.com", phoneOrLine: null, message: "We want to try it." },
    });
    const line = validateContact({ ...good, email: "", phoneOrLine: " @testco " });
    expect(line.ok && line.input).toMatchObject({ email: null, phoneOrLine: "@testco" });
  });

  it("names each field that is missing or wrong", () => {
    const empty = validateContact({});
    expect(!empty.ok && Object.keys(empty.errors).sort()).toEqual(["contact", "message", "name"]);
    const badEmail = validateContact({ ...good, email: "nope", phoneOrLine: "0812345678" });
    expect(!badEmail.ok && Object.keys(badEmail.errors)).toEqual(["contact"]);
    const long = validateContact({ ...good, message: "a".repeat(CONTACT_LIMITS.message + 1) });
    expect(!long.ok && Object.keys(long.errors)).toEqual(["message"]);
  });

  it("keeps the message's paragraphs and drops invisible characters", () => {
    const r = validateContact({ ...good, message: "one\r\n\r\n\r\n\r\ntwo\u202e" });
    expect(r.ok && r.input.message).toBe("one\n\ntwo");
  });
});

describe("staff list", () => {
  const row = (id: string, status: ContactRow["status"]) => ({ id, status }) as ContactRow;
  it("counts by status and puts waiting requests first", () => {
    const rows = [row("a", "linked"), row("b", "new"), row("c", "declined"), row("d", "new")];
    expect(countByStatus(rows)).toEqual({ new: 2, linked: 1, declined: 1 });
    expect(waitingFirst(rows).map((r) => r.id)).toEqual(["b", "d", "a", "c"]);
  });
});

const project = { projectName: "Test Project", teamName: "Test Team" };
const input: ContactInput = {
  name: "Test Visitor",
  organisation: "Test Co",
  email: "visitor@example.com",
  phoneOrLine: "testvisitor",
  message: "We want to try it.",
};

describe("contactDiscordMessage", () => {
  it("shows the project, team, organisation and message, never the visitor's name or contact", () => {
    const text = contactDiscordMessage(project, input);
    expect(text).toContain("**Test Project · Test Team**");
    expect(text).toContain("Test Co");
    expect(text).toContain("We want to try it.");
    expect(text).toContain("/admin/hackathon/contacts");
    expect(text).not.toMatch(/Test Visitor|visitor@example\.com|testvisitor/);
  });

  it("masks an email or a phone number typed in the message, even across the cut", () => {
    const text = contactDiscordMessage(project, { ...input, message: "mail me@x.co or 081-234-5678, +66 81 234 5678. Budget 50000" });
    expect(text).not.toMatch(/me@|x\.co|234|5678/);
    expect(text).toContain("50000");
    const cut = contactDiscordMessage(project, { ...input, message: `${"a".repeat(295)} 0812345678` });
    expect(cut).not.toContain("081");
  });

  it("stays one short block, and can't ping, format or link", () => {
    const text = contactDiscordMessage(project, { ...input, message: `@everyone\n**x** https://evil.example ${"ก".repeat(900)}` });
    expect(text.split("\n")).toHaveLength(4);
    expect(text.length).toBeLessThan(700);
    expect(text).not.toContain("@everyone");
    expect(text).not.toContain("https://evil");
    expect(text).toContain("\\*\\*x\\*\\*");
  });

  it("posts to #admin-chat with mentions off", async () => {
    const realFetch = global.fetch;
    const token = process.env.DISCORD_BOT_TOKEN;
    const fetchMock = jest.fn(async (..._a: unknown[]) => new Response("{}", { status: 200 }));
    global.fetch = fetchMock as unknown as typeof fetch;
    process.env.DISCORD_BOT_TOKEN = "test-token";
    try {
      await expect(notifyGalleryContact(project, input)).resolves.toBe("sent");
      const [url, init] = fetchMock.mock.calls[0] as [string, { body: string }];
      expect(url).toContain(`/channels/${ADMIN_CHAT_CHANNEL_ID}/messages`);
      expect(JSON.parse(init.body)).toMatchObject({ allowed_mentions: { parse: [] }, flags: 4 });
    } finally {
      global.fetch = realFetch;
      if (token === undefined) delete process.env.DISCORD_BOT_TOKEN;
      else process.env.DISCORD_BOT_TOKEN = token;
    }
  });
});
