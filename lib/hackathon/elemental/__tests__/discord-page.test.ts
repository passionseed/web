import { discordErrorLabel, discordStep, rosterBucket } from "../discord-page";
import { ELEMENTAL_DISCORD_PAGE, elementalDiscordCallbackUrl, elementalLinkReturnPath, isElementalDiscordPage } from "../discordLink";

const TOKEN = "0123456789abcdef0123456789abcdef";
const LIMIT = 'Discord 400: {"message": "You are at the 100 server limit.", "code": 30001}';
const base = { linked: true, joinedRecorded: true, inServer: true as boolean | null, error: null as string | null };

describe("discordStep", () => {
  it("asks to connect when no Discord is linked", () => {
    expect(discordStep({ ...base, linked: false, joinedRecorded: false, inServer: null })).toEqual({ kind: "connect" });
  });
  it("is ready when Discord says they are in the server", () => {
    expect(discordStep(base)).toEqual({ kind: "ready" });
  });
  it("trusts Discord over the stored join: a student who left must rejoin", () => {
    expect(discordStep({ ...base, inServer: false })).toEqual({ kind: "rejoin", reason: "left" });
  });
  it("falls back to the stored join when Discord can't be asked", () => {
    expect(discordStep({ ...base, inServer: null })).toEqual({ kind: "ready" });
    expect(discordStep({ ...base, joinedRecorded: false, inServer: null })).toEqual({ kind: "rejoin", reason: "failed" });
  });
  it("asks someone who came in by the invite to finish the setup (event role, team room)", () => {
    expect(discordStep({ ...base, joinedRecorded: false, inServer: true })).toEqual({ kind: "rejoin", reason: "unrecorded" });
  });
  it("names the 100-server limit", () => {
    expect(discordStep({ ...base, joinedRecorded: false, inServer: false, error: LIMIT })).toEqual({ kind: "rejoin", reason: "server_limit" });
  });
  it("puts a seat conflict before everything", () => {
    expect(discordStep({ ...base, error: "island_conflict" })).toEqual({ kind: "conflict" });
  });
});

describe("rosterBucket", () => {
  it("splits unlinked students by whether they ever signed in", () => {
    expect(rosterBucket({ hasAccount: false, linked: false, joinedRecorded: false, inServer: null, error: null })).toBe("no_account");
    expect(rosterBucket({ hasAccount: true, linked: false, joinedRecorded: false, inServer: null, error: null })).toBe("no_discord");
    expect(rosterBucket({ hasAccount: true, ...base, inServer: false })).toBe("not_in_server");
    expect(rosterBucket({ hasAccount: true, ...base })).toBe("ok");
  });
  it("labels stored errors for staff", () => {
    expect(discordErrorLabel(LIMIT)).toBe("Their Discord is in 100 servers");
    expect(discordErrorLabel(null)).toBeNull();
  });
});

describe("the permanent link round trip", () => {
  it("returns to the permanent link only when it started there", () => {
    const fromPage = new URL(elementalDiscordCallbackUrl(TOKEN, "https://passionseed.org", "discord")).searchParams.get("next")!;
    expect(elementalLinkReturnPath(fromPage, TOKEN)).toBe(ELEMENTAL_DISCORD_PAGE);
    const fromJoin = new URL(elementalDiscordCallbackUrl(TOKEN, "https://passionseed.org")).searchParams.get("next")!;
    expect(fromJoin).toBe(`/hackathon/join/${TOKEN}`);
    expect(elementalLinkReturnPath(fromJoin, TOKEN)).toBe(`/hackathon/join/${TOKEN}`);
  });
  it("recognises the page with or without a query", () => {
    expect(isElementalDiscordPage("/hackathon/discord")).toBe(true);
    expect(isElementalDiscordPage("/hackathon/discord?discord=joined")).toBe(true);
    expect(isElementalDiscordPage("/hackathon/discordx")).toBe(false);
  });
});
