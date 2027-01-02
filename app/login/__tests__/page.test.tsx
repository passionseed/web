/** @jest-environment node */
import LoginPage from "../page";
import {
  DOT_SEGMENT_LOOKALIKES,
  ESCAPED_LOOKALIKES,
  GATED_DESTINATIONS,
  OPEN_DESTINATIONS,
  OPEN_DESTINATIONS_WITH_HASH,
} from "@/lib/onboarding/skipsOnboarding.fixtures";

const mockGetUser = jest.fn();
const mockRpc = jest.fn();
const mockFrom = jest.fn();
const mockHasHackathonRegistration = jest.fn();

jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mockGetUser }, rpc: mockRpc, from: mockFrom }),
}));
jest.mock("@/lib/hackathon/elemental/onboardExempt", () => ({
  hasHackathonRegistration: () => mockHasHackathonRegistration(),
}));
jest.mock("@/lib/supabase/whiteboards", () => ({ previewByToken: jest.fn(async () => null) }));
jest.mock("@/components/site/SiteChrome", () => ({ SiteChrome: () => null }));
jest.mock("@/components/shift/next/ShiftNextHero", () => ({ ShiftNextHero: () => null }));
jest.mock("@/components/login-form", () => ({ LoginForm: () => null }));
// next/navigation's redirect throws; this one throws where it was going.
jest.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));

/** A profile lookup that finds `row`. */
function finds(row: unknown) {
  const query = {
    select: () => query,
    eq: () => query,
    single: async () => ({ data: row, error: row ? null : { code: "PGRST116" } }),
    maybeSingle: async () => ({ data: row, error: null }),
  };
  return query;
}

/** Where /login sends this visitor, or null when it shows the sign-in buttons. */
async function loginSendsTo(next?: string): Promise<string | null> {
  try {
    await LoginPage({ searchParams: Promise.resolve(next === undefined ? {} : { next }) });
    return null;
  } catch (error) {
    return (error as Error).message.replace(/^REDIRECT /, "");
  }
}

beforeEach(() => {
  mockHasHackathonRegistration.mockResolvedValue(false);
  mockRpc.mockImplementation(() => finds(null));
  mockFrom.mockImplementation(() => finds(null));
  mockGetUser.mockResolvedValue({ data: { user: { id: "user-new" } }, error: null });
});

describe("/login for someone already signed in who has not onboarded", () => {
  it.each([...OPEN_DESTINATIONS, ...OPEN_DESTINATIONS_WITH_HASH])("goes straight to %s", async (next) => {
    expect(await loginSendsTo(next)).toBe(next);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it.each([...GATED_DESTINATIONS, ...ESCAPED_LOOKALIKES, ...DOT_SEGMENT_LOOKALIKES])(
    "still goes through /onboard for %s",
    async (next) => {
      expect(await loginSendsTo(next)).toBe(`/onboard?next=${encodeURIComponent(next)}`);
    }
  );

  it("goes to /onboard when no page was asked for", async () => {
    expect(await loginSendsTo()).toBe("/onboard");
  });

  it.each(["//evil.invalid", "https://evil.invalid/shift-high/team", "/\\evil.invalid"])(
    "never leaves the site for %p",
    async (next) => {
      expect(await loginSendsTo(next)).toBe("/onboard");
    }
  );

  it("lets a hackathon sign-up through to an ordinary page, as before", async () => {
    mockHasHackathonRegistration.mockResolvedValue(true);
    expect(await loginSendsTo("/dashboard")).toBe("/dashboard");
  });
});

it("shows the sign-in buttons to someone signed out", async () => {
  mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
  expect(await loginSendsTo("/shift-high/team")).toBeNull();
});
