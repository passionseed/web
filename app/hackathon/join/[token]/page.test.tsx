/** @jest-environment node */

import type { ReactElement } from "react";

import ElementalPayPage from "./page";

jest.mock("server-only", () => ({}));
jest.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("notFound");
  },
  redirect: (to: string) => {
    throw new Error(`redirect ${to}`);
  },
}));
jest.mock("@/components/hackathon/elemental/fonts", () => ({ trirong: { variable: "" } }));
// Only the props the page hands the view matter here.
jest.mock("@/components/hackathon/elemental/PayView", () => ({ PayView: () => null }));
jest.mock("@/lib/hackathon/elemental/pay-qr", () => ({ elementalPayQr: async () => null }));

const TOKEN = "0123456789abcdef0123456789abcdef";
const OWNER = "11111111-1111-4111-8111-111111111111";
const OWNER_DISCORD = "100000000000000001";
const INVITE = "https://discord.gg/elemental-test";

let mockReg: Record<string, unknown>;
jest.mock("@/lib/supabase/hackathon-event-registrations", () => ({
  getRegistrationByToken: async () => mockReg,
  getTeamByCode: async () => null,
  paidOnAnotherSignup: async () => false,
}));

// The real ownership check (research-owner.ts) runs on these.
let mockOwned: { userId: string | null; discordUserId: string | null; status: string } | null;
const mockOwnedLookup = jest.fn(async () => mockOwned);
jest.mock("@/lib/supabase/hackathon-research", () => ({
  getRegistrationForResearch: () => mockOwnedLookup(),
}));
let mockUser: Record<string, unknown> | null;
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: async () => ({ data: { user: mockUser } }) } }),
}));

function discordUser(id: string, discordId: string) {
  return { id, identities: [{ provider: "discord", id: discordId, identity_data: {} }] };
}

async function inviteShown(discord?: string): Promise<string | null> {
  const page = (await ElementalPayPage({
    params: Promise.resolve({ token: TOKEN }),
    searchParams: Promise.resolve(discord ? { discord } : {}),
  })) as ReactElement<{ children: ReactElement<{ links: { discord: string | null } }> }>;
  return page.props.children.props.links.discord;
}

beforeEach(() => {
  process.env.ELEMENTAL_DISCORD_URL = INVITE;
  mockReg = {
    id: "r1",
    status: "paid",
    teamName: null,
    memberCount: 1,
    amountBaht: 199,
    memberNicknames: ["มิว"],
    team: null,
    isTeamStarter: false,
    teamPosition: null,
    hasAccount: true,
    discordLinked: false,
    discordJoined: false,
    contactEmailMasked: null,
  };
  mockOwned = { userId: OWNER, discordUserId: null, status: "paid" };
  mockUser = null;
});
afterEach(() => {
  delete process.env.ELEMENTAL_DISCORD_URL;
});

describe("the pay page's Discord invite (security review of #451)", () => {
  it("never shows on a linked sign-up because of ?discord= alone", async () => {
    for (const outcome of ["error", "taken", "auth", "no_discord", "not_paid"]) {
      expect(await inviteShown(outcome)).toBeNull();
    }
  });

  it("never shows to another signed-in account holding the pay link", async () => {
    mockUser = discordUser("22222222-2222-4222-8222-222222222222", "100000000000000009");
    expect(await inviteShown("error")).toBeNull();
  });

  it("shows to the signed-in owner, by account or by the sign-up's own Discord", async () => {
    mockUser = { id: OWNER, identities: [] };
    expect(await inviteShown("error")).toBe(INVITE);
    mockOwned = { userId: OWNER, discordUserId: OWNER_DISCORD, status: "paid" };
    mockUser = discordUser("33333333-3333-4333-8333-333333333333", OWNER_DISCORD);
    expect(await inviteShown("error")).toBe(INVITE);
  });

  it("still shows on a paid sign-up with no account yet (today's flow), with no lookup", async () => {
    mockReg = { ...mockReg, hasAccount: false };
    mockOwned = { userId: null, discordUserId: null, status: "paid" };
    expect(await inviteShown("error")).toBe(INVITE);
    expect(mockOwnedLookup).not.toHaveBeenCalled();
  });

  it("doesn't ask who is looking when there's no outcome to show", async () => {
    // With an account and no outcome the page goes to the home (below); without one, the invite shows, no lookup.
    mockReg = { ...mockReg, hasAccount: false };
    expect(await inviteShown()).toBe(INVITE);
    expect(mockOwnedLookup).not.toHaveBeenCalled();
  });
});

describe("paid with an account (Angpao, 2026-12-01)", () => {
  it("goes straight to the hackathon home on a plain visit, without asking who is looking", async () => {
    await expect(inviteShown()).rejects.toThrow("redirect /hackathon/elemental/home");
    expect(mockOwnedLookup).not.toHaveBeenCalled();
  });

  it("stays on the pay page when a Discord answer went wrong, or with no account yet", async () => {
    expect(await inviteShown("error")).toBeNull();
    mockReg = { ...mockReg, hasAccount: false };
    expect(await inviteShown()).toBe(INVITE);
  });
});
