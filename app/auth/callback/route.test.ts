/** @jest-environment node */

import { GET } from "./route";
import { createServerClient } from "@supabase/ssr";
import { completeShiftJoin } from "@/lib/shift/join";
import { completeElementalDiscordLink } from "@/lib/hackathon/elemental/discordJoin";
import {
  DOT_SEGMENT_LOOKALIKES,
  ESCAPED_LOOKALIKES,
  GATED_DESTINATIONS,
  OPEN_DESTINATIONS,
  OPEN_DESTINATIONS_WITH_HASH,
} from "@/lib/onboarding/skipsOnboarding.fixtures";

jest.mock("@supabase/ssr", () => ({ createServerClient: jest.fn() }));
let mockRequestCookies: { name: string; value: string }[] = [];
jest.mock("next/headers", () => ({
  cookies: jest.fn(async () => ({ getAll: () => mockRequestCookies, set: jest.fn() })),
}));
jest.mock("@/lib/hackathon/elemental/discordJoin", () => ({ completeElementalDiscordLink: jest.fn(), completeElementalDiscordFromAccount: jest.fn() }));
jest.mock("@/lib/supabase/funnel-tracking", () => ({
  trackAppRegister: jest.fn(), assignUserToCohort: jest.fn(),
}));
jest.mock("@/lib/shift/join", () => ({ completeShiftJoin: jest.fn() }));

const token = "abcdefghijklmnopqrstuvwx";
const joinPath = `/shift/join/${token}`;

beforeEach(() => {
  jest.clearAllMocks();
  mockRequestCookies = [];
});

function callback(params: Record<string, string>) {
  const url = new URL("https://passionseed.org/auth/callback");
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return GET(new Request(url));
}

it.each([
  [{ error_code: "identity_already_exists" }, "discord_identity_exists"],
  [{ error: "server_error", error_description: "Error getting user email from external provider" }, "discord_email"],
  [{ error_code: "provider_email_needs_verification" }, "discord_email"],
  [{ error: "access_denied" }, "discord_auth"],
])("returns a failed SHIFT OAuth flow to its personal join link", async (failure, expected) => {
  const response = await callback({ next: joinPath, ...failure });
  expect(response.headers.get("location")).toBe(`https://passionseed.org${joinPath}?error=${expected}`);
  expect(completeShiftJoin).not.toHaveBeenCalled();
});

it("preserves the join link when code exchange fails", async () => {
  (createServerClient as jest.Mock).mockReturnValue({
    auth: { exchangeCodeForSession: jest.fn().mockResolvedValue({ data: {}, error: { message: "expired code" } }) },
  });
  const response = await callback({ next: joinPath, code: "test-expired-code" });
  expect(response.headers.get("location")).toBe(`https://passionseed.org${joinPath}?error=discord_auth`);
  expect(completeShiftJoin).not.toHaveBeenCalled();
});

it("retains generic OAuth details and a safe destination outside SHIFT", async () => {
  const response = await callback({ next: "https://example.invalid", error_code: "identity_already_exists" });
  const target = new URL(response.headers.get("location")!);
  expect(target.pathname).toBe("/auth/auth-code-error");
  expect(target.searchParams.get("error_code")).toBe("identity_already_exists");
  expect(target.searchParams.get("next")).toBe("/me");
});

it.each([
  [{ error: "access_denied", error_description: "The user denied <b>access</b>" }, "cancelled"],
  [{ error: "invalid_request", error_code: "bad_oauth_state" }, "expired"],
  [{ error: "server_error", error_description: "Call 02-000-0000" }, "failed"],
])("returns any other failure to /login with a fixed reason and next (%p)", async (failure, reason) => {
  const response = await callback({ next: "/map/1?tab=2", ...failure });
  expect(response.headers.get("location")).toBe(`https://passionseed.org/login?reason=${reason}&next=%2Fmap%2F1%3Ftab%3D2`);
});

it("returns a code that cannot be used to /login, next kept", async () => {
  (createServerClient as jest.Mock).mockReturnValue({
    auth: { exchangeCodeForSession: jest.fn().mockResolvedValue({ data: {}, error: { message: "used" } }) },
  });
  const response = await callback({ next: "/map/1", code: "used" });
  expect(response.headers.get("location")).toBe("https://passionseed.org/login?reason=failed&next=%2Fmap%2F1");
});

it.each([null, "taken"])("completes SHIFT using the existing Discord account and propagates result %s", async (joinError) => {
  const user = { id: "existing-discord-account", created_at: "2025-01-01T00:00:00Z" };
  const session = { provider_token: "test-discord-provider-token" };
  (completeShiftJoin as jest.Mock).mockResolvedValue(joinError);
  (createServerClient as jest.Mock).mockImplementation((_url, _key, options) => ({
    auth: {
      exchangeCodeForSession: jest.fn(async () => {
        options.cookies.setAll([{ name: "test-session", value: "test-session-value", options: { path: "/", httpOnly: true } }]);
        return { data: { user, session }, error: null };
      }),
    },
  }));
  const response = await callback({ next: joinPath, code: "test-oauth-code" });
  expect(completeShiftJoin).toHaveBeenCalledWith({ token, user, providerToken: session.provider_token });
  expect(response.headers.get("location")).toBe(`https://passionseed.org${joinPath}${joinError ? `?error=${joinError}` : ""}`);
  expect(response.headers.get("set-cookie")).toContain("test-session=test-session-value");
});

it.each(["//evil.invalid", "/\\evil.invalid", "/\t/evil.invalid"])(
  "rejects browser-normalized external return destination %p", async (next) => {
    const response = await callback({ next, error: "access_denied" });
    const target = new URL(response.headers.get("location")!);
    expect(target.origin).toBe("https://passionseed.org");
    expect(target.searchParams.get("next")).toBe("/me");
  }
);

describe("Elemental Discord connect (security review of #451)", () => {
  const payToken = "0123456789abcdef0123456789abcdef";
  const user = { id: "discord-account", created_at: "2025-01-01T00:00:00Z" };

  function signedIn() {
    (createServerClient as jest.Mock).mockImplementation(() => ({
      auth: {
        exchangeCodeForSession: jest.fn(async () => ({ data: { user, session: { provider_token: "p" } }, error: null })),
      },
    }));
  }

  it("hands the owner's one-time state from its cookie to the link, then drops the cookie", async () => {
    signedIn();
    mockRequestCookies = [{ name: "el_discord_link", value: "owner-state-value" }];
    (completeElementalDiscordLink as jest.Mock).mockResolvedValue("joined");
    const response = await callback({ next: `/hackathon/join/${payToken}`, code: "c" });
    expect(completeElementalDiscordLink).toHaveBeenCalledWith(
      expect.objectContaining({ token: payToken, user, linkState: "owner-state-value" }),
    );
    expect(response.headers.get("location")).toBe(`https://passionseed.org/hackathon/join/${payToken}?discord=joined`);
    const cookie = response.headers.get("set-cookie") ?? "";
    expect(cookie).toContain("el_discord_link=;");
    expect(cookie).toContain("Max-Age=0");
  });

  it("passes no state when there is no cookie, and shows the refusal", async () => {
    signedIn();
    (completeElementalDiscordLink as jest.Mock).mockResolvedValue("owner_session");
    const response = await callback({ next: `/hackathon/join/${payToken}`, code: "c" });
    expect(completeElementalDiscordLink).toHaveBeenCalledWith(expect.objectContaining({ linkState: null }));
    expect(response.headers.get("location")).toBe(`https://passionseed.org/hackathon/join/${payToken}?discord=owner_session`);
  });

  it.each([
    [{ error: "server_error", error_description: "Error getting user email from external provider" }, "email"],
    [{ error: "access_denied" }, "auth"],
    [{ error: "server_error", error_code: "identity_already_exists", error_description: "Identity is already linked to another user" }, "identity_taken"],
  ])("sends a failed Discord link back to the sign-up with its reason", async (failure, expected) => {
    const response = await callback({ next: `/hackathon/join/${payToken}`, ...failure });
    expect(response.headers.get("location")).toBe(`https://passionseed.org/hackathon/join/${payToken}?discord=${expected}`);
    expect(completeElementalDiscordLink).not.toHaveBeenCalled();
  });

  it("leaves the owner's state unspent when the Discord is on another account, so the sign-in retry can use it", async () => {
    mockRequestCookies = [{ name: "el_discord_link", value: "owner-state-value" }];
    const refused = await callback({
      next: `/hackathon/join/${payToken}`,
      error: "server_error",
      error_code: "identity_already_exists",
      error_description: "Identity is already linked to another user",
    });
    // Back to the sign-up page, which retries once as a plain Discord sign-in (ConnectDiscord retryAfterLink).
    expect(refused.headers.get("location")).toBe(`https://passionseed.org/hackathon/join/${payToken}?discord=identity_taken`);
    expect(refused.headers.get("set-cookie")).toBeNull();
    expect(completeElementalDiscordLink).not.toHaveBeenCalled();

    // The retry signs in as the Discord's own account; the owner's state rides along and is spent there.
    signedIn();
    (completeElementalDiscordLink as jest.Mock).mockResolvedValue("joined");
    const retried = await callback({ next: `/hackathon/join/${payToken}`, code: "c" });
    expect(completeElementalDiscordLink).toHaveBeenCalledWith(
      expect.objectContaining({ token: payToken, user, linkState: "owner-state-value" }),
    );
    expect(retried.headers.get("location")).toBe(`https://passionseed.org/hackathon/join/${payToken}?discord=joined`);
    expect(retried.headers.get("set-cookie") ?? "").toContain("el_discord_link=;");
  });

  it("keeps the English error page for a refused link outside a sign-up page", async () => {
    const response = await callback({
      next: "/me",
      error: "server_error",
      error_code: "identity_already_exists",
      error_description: "Identity is already linked to another user",
    });
    const target = new URL(response.headers.get("location")!);
    expect(target.pathname).toBe("/auth/auth-code-error");
    expect(target.searchParams.get("error_code")).toBe("identity_already_exists");
    expect(target.searchParams.get("next")).toBe("/me");
    expect(completeElementalDiscordLink).not.toHaveBeenCalled();
  });

  it("finishes the link with the session when the Discord is already on this account", async () => {
    (createServerClient as jest.Mock).mockImplementation(() => ({
      auth: { getUser: jest.fn(async () => ({ data: { user } })) },
    }));
    mockRequestCookies = [{ name: "el_discord_link", value: "owner-state-value" }];
    (completeElementalDiscordLink as jest.Mock).mockResolvedValue("not_member");
    const response = await callback({
      next: `/hackathon/join/${payToken}`,
      error: "server_error",
      error_code: "identity_already_exists",
      error_description: "Identity is already linked",
    });
    expect(completeElementalDiscordLink).toHaveBeenCalledWith({
      token: payToken,
      user,
      providerToken: null,
      linkState: "owner-state-value",
    });
    expect(response.headers.get("location")).toBe(`https://passionseed.org/hackathon/join/${payToken}?discord=not_member`);
    expect(response.headers.get("set-cookie") ?? "").toContain("el_discord_link=;");
  });

  it("falls back to the plain failure when the Discord is already on this account but the session is gone", async () => {
    (createServerClient as jest.Mock).mockImplementation(() => ({
      auth: { getUser: jest.fn(async () => ({ data: { user: null } })) },
    }));
    const response = await callback({
      next: `/hackathon/join/${payToken}`,
      error_code: "identity_already_exists",
      error_description: "Identity is already linked",
    });
    expect(completeElementalDiscordLink).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe(`https://passionseed.org/hackathon/join/${payToken}?discord=auth`);
  });
});

describe("the permanent Discord link /hackathon/discord (HAC-117)", () => {
  const user = { id: "discord-account", created_at: "2025-01-01T00:00:00Z" };
  const { completeElementalDiscordFromAccount } = jest.requireMock("@/lib/hackathon/elemental/discordJoin") as {
    completeElementalDiscordFromAccount: jest.Mock;
  };

  function signedIn() {
    (createServerClient as jest.Mock).mockImplementation(() => ({
      auth: {
        exchangeCodeForSession: jest.fn(async () => ({ data: { user, session: { provider_token: "p" } }, error: null })),
      },
    }));
  }

  it("finishes the account's sign-up with the Discord sign-in and comes back with the outcome", async () => {
    signedIn();
    completeElementalDiscordFromAccount.mockResolvedValue("joined");
    const response = await callback({ next: "/hackathon/discord", code: "c" });
    expect(completeElementalDiscordFromAccount).toHaveBeenCalledWith({ user, providerToken: "p", eventSlug: "elemental-2026" });
    expect(response.headers.get("location")).toBe("https://passionseed.org/hackathon/discord?discord=joined");
  });

  it("comes back with no outcome when the account holds no sign-up", async () => {
    signedIn();
    completeElementalDiscordFromAccount.mockResolvedValue(null);
    const response = await callback({ next: "/hackathon/discord", code: "c" });
    expect(response.headers.get("location")).toBe("https://passionseed.org/hackathon/discord");
  });

  it("returns a link started on the permanent page back to it", async () => {
    signedIn();
    (completeElementalDiscordLink as jest.Mock).mockResolvedValue("joined");
    const payToken = "0123456789abcdef0123456789abcdef";
    const response = await callback({ next: `/hackathon/join/${payToken}?then=discord`, code: "c" });
    expect(completeElementalDiscordLink).toHaveBeenCalledWith(expect.objectContaining({ token: payToken }));
    expect(response.headers.get("location")).toBe("https://passionseed.org/hackathon/discord?discord=joined");
  });

  it("explains a refused Discord sign-in on the page instead of the generic error page", async () => {
    const response = await callback({ next: "/hackathon/discord", error: "server_error", error_description: "Error getting user email from external provider" });
    expect(response.headers.get("location")).toBe("https://passionseed.org/hackathon/discord?discord=email");
  });
});

describe("SHIFT High's Discord link page (the bot's button)", () => {
  const page = "/shift-high/discord";

  it.each([
    [{ error_code: "identity_already_exists", error_description: "Identity is already linked to another user" }, "identity_taken"],
    [{ error_code: "provider_email_needs_verification" }, "email"],
    [{ error: "access_denied" }, "auth"],
  ])("returns a refused link to the page with a reason it can show", async (failure, expected) => {
    const response = await callback({ next: page, ...failure });
    expect(response.headers.get("location")).toBe(`https://passionseed.org${page}?discord=${expected}`);
  });

  it("treats a Discord already on this same account as no failure", async () => {
    const response = await callback({ next: page, error_code: "identity_already_exists", error_description: "Identity is already linked" });
    expect(response.headers.get("location")).toBe(`https://passionseed.org${page}`);
  });

  it("goes straight back to the page after linking, with no onboarding detour", async () => {
    const rpc = jest.fn();
    (createServerClient as jest.Mock).mockReturnValue({
      auth: {
        exchangeCodeForSession: jest.fn().mockResolvedValue({
          data: { session: { provider_token: null }, user: { id: "existing-account", created_at: "2025-01-01T00:00:00Z" } },
          error: null,
        }),
      },
      rpc,
    });
    const response = await callback({ next: page, code: "test-code" });
    expect(response.headers.get("location")).toBe(`https://passionseed.org${page}`);
    expect(rpc).not.toHaveBeenCalled();
  });
});

describe("where a finished sign-in lands (PS-377)", () => {
  const user = { id: "new-account", created_at: "2025-01-01T00:00:00Z" };
  const rpc = jest.fn();

  /** A signed-in account with a profile row and nothing else: not onboarded, no hackathon sign-up. */
  function signedInNotOnboarded() {
    const query = (row: unknown) => {
      const q = {
        select: () => q,
        eq: () => q,
        limit: () => q,
        single: async () => ({ data: row, error: null }),
        maybeSingle: async () => ({ data: null, error: null }),
      };
      return q;
    };
    rpc.mockImplementation((name: string) => query(name === "get_my_profile" ? { is_onboarded: false } : null));
    (createServerClient as jest.Mock).mockImplementation((_url, _key, options) => ({
      auth: {
        exchangeCodeForSession: jest.fn(async () => {
          options.cookies.setAll([{ name: "test-session", value: "test-session-value", options: { path: "/" } }]);
          return { data: { user, session: { provider_token: null } }, error: null };
        }),
      },
      rpc,
      from: () => query(null),
    }));
  }

  beforeEach(signedInNotOnboarded);

  it.each([...OPEN_DESTINATIONS, ...OPEN_DESTINATIONS_WITH_HASH])("is %s, without a detour", async (next) => {
    const response = await callback({ next, code: "c" });
    expect(response.headers.get("location")).toBe(`https://passionseed.org${next}`);
    expect(response.headers.get("set-cookie")).toContain("test-session=test-session-value");
    expect(rpc).not.toHaveBeenCalled();
  });

  it.each([...GATED_DESTINATIONS, ...ESCAPED_LOOKALIKES, ...DOT_SEGMENT_LOOKALIKES])(
    "is /onboard for %s, which keeps the page for afterwards",
    async (next) => {
      const response = await callback({ next, code: "c" });
      expect(response.headers.get("location")).toBe(`https://passionseed.org/onboard?next=${encodeURIComponent(next)}`);
      expect(response.headers.get("set-cookie")).toContain("test-session=test-session-value");
    }
  );

  it.each([undefined, "//evil.invalid/shift-high", "https://evil.invalid/shift-high/team"])(
    "is /onboard when the page asked for is %p",
    async (next) => {
      const response = await callback({ ...(next ? { next } : {}), code: "c" });
      expect(response.headers.get("location")).toBe("https://passionseed.org/onboard");
    }
  );
});
