/** @jest-environment node */

import type { User } from "@supabase/supabase-js";

import { researchVoiceOf, sessionSignIn } from "../research-owner";

jest.mock("server-only", () => ({}));
jest.mock("@/lib/supabase/hackathon-research", () => ({ getRegistrationForResearch: jest.fn() }));

let mockClaims: { data: { claims: Record<string, unknown> } | null; error: unknown };
jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({ auth: { getClaims: async () => mockClaims } }),
}));

const D = "100000000000000001";
const user = (identities: { provider: string; id: string }[]) =>
  ({ id: "u1", identities: identities.map((i) => ({ ...i, identity_data: {} })) }) as unknown as User;

describe("sessionSignIn (security review of #451)", () => {
  it("reads the session's sign-in method from amr, in either format", () => {
    const u = user([{ provider: "email", id: "u1" }, { provider: "discord", id: D }]);
    expect(sessionSignIn(u, [{ method: "oauth", timestamp: 1 }])).toEqual({ discordId: D, viaOAuth: true, otherOAuth: false });
    expect(sessionSignIn(u, ["oauth"]).viaOAuth).toBe(true);
    expect(sessionSignIn(u, [{ method: "magiclink", timestamp: 1 }]).viaOAuth).toBe(false);
    expect(sessionSignIn(u, [{ method: "otp", timestamp: 1 }]).viaOAuth).toBe(false);
    expect(sessionSignIn(u, undefined).viaOAuth).toBe(false);
    expect(sessionSignIn(u, [null, 3]).viaOAuth).toBe(false);
  });
  it("flags another OAuth provider on the account", () => {
    expect(sessionSignIn(user([{ provider: "discord", id: D }, { provider: "google", id: "g" }]), ["oauth"]).otherOAuth).toBe(true);
    expect(sessionSignIn(user([{ provider: "phone", id: "p" }]), ["oauth"])).toEqual({ discordId: null, viaOAuth: true, otherOAuth: false });
  });
});

describe("researchVoiceOf", () => {
  const discordUser = user([{ provider: "discord", id: D }]);
  it("is the student's only on the sign-up's Discord, signed in through it", async () => {
    mockClaims = { data: { claims: { sub: "u1", amr: [{ method: "oauth", timestamp: 1 }] } }, error: null };
    expect(await researchVoiceOf({ discordUserId: D }, discordUser)).toBe("student");
    mockClaims = { data: { claims: { sub: "u1", amr: [{ method: "magiclink", timestamp: 1 }] } }, error: null };
    expect(await researchVoiceOf({ discordUserId: D }, discordUser)).toBe("other_session");
  });
  it("says no Discord before asking for claims", async () => {
    mockClaims = { data: null, error: new Error("unused") };
    expect(await researchVoiceOf({ discordUserId: null }, discordUser)).toBe("no_discord");
  });
  it("fails closed when the claims can't be read or belong to another user", async () => {
    mockClaims = { data: null, error: new Error("invalid JWT") };
    expect(await researchVoiceOf({ discordUserId: D }, discordUser)).toBe("other_session");
    mockClaims = { data: { claims: { sub: "u2", amr: ["oauth"] } }, error: null };
    expect(await researchVoiceOf({ discordUserId: D }, discordUser)).toBe("other_session");
  });
});
