/** @jest-environment node */
import LoginPage from "../page";
import { DESTINATIONS, DESTINATIONS_WITH_HASH } from "@/lib/security/destinations.fixtures";

const mockGetUser = jest.fn();

jest.mock("@/utils/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mockGetUser } }),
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
  mockGetUser.mockResolvedValue({ data: { user: { id: "user-new" } }, error: null });
});

describe("/login for someone already signed in", () => {
  it.each([...DESTINATIONS, ...DESTINATIONS_WITH_HASH])("goes straight to %s", async (next) => {
    expect(await loginSendsTo(next)).toBe(next);
  });

  it("goes to /me when no page was asked for", async () => {
    expect(await loginSendsTo()).toBe("/me");
  });

  it.each(["//evil.invalid", "https://evil.invalid/shift-high/team", "/\\evil.invalid"])(
    "never leaves the site for %p",
    async (next) => {
      expect(await loginSendsTo(next)).toBe("/me");
    }
  );
});

it("shows the sign-in buttons to someone signed out", async () => {
  mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
  expect(await loginSendsTo("/shift-high/team")).toBeNull();
});
