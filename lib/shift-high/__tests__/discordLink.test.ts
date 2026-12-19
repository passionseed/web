import {
  SHIFT_HIGH_DISCORD_PAGE,
  discordOnAccount,
  isShiftHighDiscordPage,
  parseShiftHighDiscordOutcome,
  shiftHighDiscordCallbackUrl,
} from "../discordLink";

describe("SHIFT High Discord link helpers", () => {
  it("comes back to the link page through the auth callback, on the same origin", () => {
    const url = new URL(shiftHighDiscordCallbackUrl("https://pr-1.passionseed.org"));
    expect(url.origin).toBe("https://pr-1.passionseed.org");
    expect(url.pathname).toBe("/auth/callback");
    expect(url.searchParams.get("next")).toBe(SHIFT_HIGH_DISCORD_PAGE);
    expect(new URL(shiftHighDiscordCallbackUrl("http://0.0.0.0:3000")).hostname).toBe("localhost");
  });

  it("knows its own page, with or without a query, and nothing else", () => {
    expect(isShiftHighDiscordPage("/shift-high/discord")).toBe(true);
    expect(isShiftHighDiscordPage("/shift-high/discord?discord=auth")).toBe(true);
    expect(isShiftHighDiscordPage("/shift-high/discord/x")).toBe(false);
    expect(isShiftHighDiscordPage("/shift-high/skills")).toBe(false);
  });

  it("only accepts the outcomes the page can show", () => {
    expect(parseShiftHighDiscordOutcome("identity_taken")).toBe("identity_taken");
    expect(parseShiftHighDiscordOutcome("<script>")).toBeNull();
    expect(parseShiftHighDiscordOutcome(["auth"])).toBeNull();
  });

  it("shows the Discord display name, never the id or email", () => {
    expect(discordOnAccount(null)).toEqual({ linked: false, name: null });
    expect(discordOnAccount([{ provider: "email", identity_data: {} }])).toEqual({ linked: false, name: null });
    const linked = discordOnAccount([
      { provider: "discord", identity_data: { custom_claims: { global_name: " Pim " }, email: "x@example.com", provider_id: "123" } },
    ]);
    expect(linked).toEqual({ linked: true, name: "Pim" });
    expect(discordOnAccount([{ provider: "discord", identity_data: null }])).toEqual({ linked: true, name: null });
  });
});
