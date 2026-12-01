import { discordNudgeContent, pickDiscordNudges, type NudgeRow } from "../discord-nudge";

const T1 = "0123456789abcdef0123456789abcdef";
const T2 = "fedcba9876543210fedcba9876543210";

const row = (over: Partial<NudgeRow>): NudgeRow => ({
  pay_token: T1,
  status: "paid",
  user_id: null,
  contact_email: "student@example.com",
  ...over,
});

describe("pickDiscordNudges", () => {
  it("picks paid sign-ups without a linked account, one per sign-up", () => {
    const nudges = pickDiscordNudges([
      row({}),
      row({}),
      row({ pay_token: T2, contact_email: " other@example.com " }),
    ]);
    expect(nudges).toEqual([
      { to: "student@example.com", payToken: T1 },
      { to: "other@example.com", payToken: T2 },
    ]);
  });

  it("skips linked, unpaid and address-less sign-ups", () => {
    expect(
      pickDiscordNudges([
        row({ user_id: "11111111-1111-4111-8111-111111111111" }),
        row({ status: "pending" }),
        row({ status: "review" }),
        row({ contact_email: null }),
        row({ contact_email: "not-an-address" }),
      ])
    ).toEqual([]);
  });
});

describe("discordNudgeContent", () => {
  it("links to the sign-up's own seat page and says only that", () => {
    for (const kind of ["first", "reminder"] as const) {
      const { subject, text, html } = discordNudgeContent({ kind, payToken: T1, base: "https://passionseed.org" });
      const url = `https://passionseed.org/hackathon/join/${T1}`;
      expect(subject).toContain("Connect Discord");
      expect(text).toContain(url);
      expect(html).toContain(`href="${url}"`);
      expect(`${subject}${text}`).not.toMatch(/—/);
    }
  });
});
