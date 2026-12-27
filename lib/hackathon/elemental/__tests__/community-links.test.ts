import {
  elementalCommunityLinks,
  elementalIslandUrl,
  elementalMentorsUrl,
  elementalTeamUpUrl,
  needsTeammates,
  payPageDiscordInvite,
} from "../community-links";
import { demoPagesAllowed } from "../demo-gate";

describe("elementalCommunityLinks", () => {
  it("returns the links without tracking params", () => {
    const links = elementalCommunityLinks({
      ELEMENTAL_LINE_GROUP_URL: "https://line.me/ti/g2/abc?utm_source=invitation",
      ELEMENTAL_DISCORD_URL: "https://discord.gg/xyz",
    } as unknown as NodeJS.ProcessEnv);
    expect(links).toEqual({ line: "https://line.me/ti/g2/abc", discord: "https://discord.gg/xyz" });
  });

  it("drops missing, malformed or off-site links", () => {
    expect(
      elementalCommunityLinks({
        ELEMENTAL_LINE_GROUP_URL: "http://line.me/ti/g2/abc",
        ELEMENTAL_DISCORD_URL: "https://evil.example/discord",
      } as unknown as NodeJS.ProcessEnv),
    ).toEqual({ line: null, discord: null });
    expect(elementalCommunityLinks({} as unknown as NodeJS.ProcessEnv)).toEqual({ line: null, discord: null });
  });
});

describe("elementalTeamUpUrl", () => {
  it("returns the OpenChat link without tracking params", () => {
    expect(
      elementalTeamUpUrl({
        ELEMENTAL_TEAMUP_OPENCHAT_URL: "https://line.me/ti/g2/team?utm_source=invitation&utm_medium=link_copy",
      } as unknown as NodeJS.ProcessEnv),
    ).toBe("https://line.me/ti/g2/team");
  });

  it("drops a missing or off-site link", () => {
    expect(elementalTeamUpUrl({} as unknown as NodeJS.ProcessEnv)).toBeNull();
    expect(elementalTeamUpUrl({ ELEMENTAL_TEAMUP_OPENCHAT_URL: "https://evil.example/x" } as unknown as NodeJS.ProcessEnv)).toBeNull();
  });
});

describe("needsTeammates", () => {
  const roster = (n: number) => Array.from({ length: n }, () => ({ name: "x", paid: false }));

  it("is true for someone who signed up alone", () => {
    expect(needsTeammates({ memberCount: 1, team: null }, 2)).toBe(true);
  });

  it("is false for a group on one sign-up", () => {
    expect(needsTeammates({ memberCount: 3, team: null }, 2)).toBe(false);
  });

  it("is true while a team is smaller than the minimum, false once it isn't", () => {
    expect(needsTeammates({ memberCount: 1, team: { roster: roster(1) } }, 2)).toBe(true);
    expect(needsTeammates({ memberCount: 1, team: { roster: roster(2) } }, 2)).toBe(false);
  });
});

describe("elementalMentorsUrl", () => {
  const env = (v?: string) => ({ ELEMENTAL_MENTORS_LIVE: v }) as unknown as NodeJS.ProcessEnv;
  it("is off by default, so the home never links to a page that isn't live", () => {
    expect(elementalMentorsUrl({} as NodeJS.ProcessEnv)).toBeNull();
    expect(elementalMentorsUrl(env("0"))).toBeNull();
    expect(elementalMentorsUrl(env("yes please"))).toBeNull();
  });
  it("links to the mentors page once the flag is on", () => {
    expect(elementalMentorsUrl(env("1"))).toBe("/hackathon/elemental/mentors");
    expect(elementalMentorsUrl(env(" TRUE "))).toBe("/hackathon/elemental/mentors");
  });
});

describe("demoPagesAllowed", () => {
  const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;
  it("allows local dev, Vercel previews and CSII pull request previews", () => {
    expect(demoPagesAllowed(env({ NODE_ENV: "development" }))).toBe(true);
    expect(demoPagesAllowed(env({ NODE_ENV: "production", VERCEL_ENV: "preview" }))).toBe(true);
    expect(demoPagesAllowed(env({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://pr-451.passionseed.org" }))).toBe(true);
  });
  it("refuses production and staging", () => {
    expect(demoPagesAllowed(env({ NODE_ENV: "production", VERCEL_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://passionseed.org" }))).toBe(false);
    expect(demoPagesAllowed(env({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://staging.passionseed.org" }))).toBe(false);
    expect(demoPagesAllowed(env({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://pr-451.passionseed.org.evil.example" }))).toBe(false);
  });
  it("allows a CSII preview built with its tailnet origin (ops/csii-web/sync.py), never staging's port there", () => {
    const site = (url: string) => env({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: url });
    expect(demoPagesAllowed(site("https://preview-host.example-tailnet.ts.net:20456"))).toBe(true);
    expect(demoPagesAllowed(site("https://preview-host.example-tailnet.ts.net:20456/"))).toBe(true);
    // Staging: the same host on STAGING_PORT (8447), or no port at all.
    expect(demoPagesAllowed(site("https://preview-host.example-tailnet.ts.net:8447"))).toBe(false);
    expect(demoPagesAllowed(site("https://preview-host.example-tailnet.ts.net"))).toBe(false);
    expect(demoPagesAllowed(site("https://preview-host.example-tailnet.ts.net:20000"))).toBe(false);
    expect(demoPagesAllowed(site("http://preview-host.example-tailnet.ts.net:20456"))).toBe(false);
    expect(demoPagesAllowed(site("https://ts.net.passionseed.org"))).toBe(false);
    expect(demoPagesAllowed(site("https://evil.ts.net.example.com:20456"))).toBe(false);
    expect(demoPagesAllowed(site("https://preview-host.example-tailnet.ts.net:20456/path"))).toBe(false);
  });
});

describe("payPageDiscordInvite (security review of #451)", () => {
  const invite = "https://discord.gg/xyz";
  it("shows on a sign-up with no account yet: the page is the way in", () => {
    expect(payPageDiscordInvite(invite, { hasAccount: false, viewerOwns: false })).toBe(invite);
  });
  it("shows to the signed-in owner of a sign-up with an account", () => {
    expect(payPageDiscordInvite(invite, { hasAccount: true, viewerOwns: true })).toBe(invite);
  });
  it("never shows to anyone else holding the pay link", () => {
    expect(payPageDiscordInvite(invite, { hasAccount: true, viewerOwns: false })).toBeNull();
  });
  it("is null when no invite is set up", () => {
    expect(payPageDiscordInvite(null, { hasAccount: false, viewerOwns: true })).toBeNull();
  });
});

describe("elementalIslandUrl", () => {
  it("is the public island page unless set to off", () => {
    expect(elementalIslandUrl({} as NodeJS.ProcessEnv)).toBe("/hackathon/island");
    expect(elementalIslandUrl({ ELEMENTAL_ISLAND_URL: "off" } as unknown as NodeJS.ProcessEnv)).toBeNull();
    expect(elementalIslandUrl({ ELEMENTAL_ISLAND_URL: "/hackathon/island?screen=1" } as unknown as NodeJS.ProcessEnv)).toBe("/hackathon/island");
    expect(elementalIslandUrl({ ELEMENTAL_ISLAND_URL: "//evil.example" } as unknown as NodeJS.ProcessEnv)).toBe("/hackathon/island");
    expect(elementalIslandUrl({ ELEMENTAL_ISLAND_URL: "/hackathon/elemental/island" } as unknown as NodeJS.ProcessEnv)).toBe("/hackathon/island");
  });
});
