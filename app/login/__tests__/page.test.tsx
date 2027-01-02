/** @jest-environment node */
import { isValidElement, type ReactElement, type ReactNode } from "react";

import { SignedInChoice } from "@/components/auth/SignedInChoice";
import { LoginForm } from "@/components/login-form";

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
let mockUserAgent = "";
jest.mock("next/headers", () => ({ headers: async () => new Headers({ "user-agent": mockUserAgent }) }));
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
  mockUserAgent = "";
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

/** The one element of this type the page rendered, with its props. */
function find(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>> | null {
  if (Array.isArray(node)) return node.map((child) => find(child, type)).find(Boolean) ?? null;
  if (!isValidElement<{ children?: ReactNode }>(node)) return null;
  return node.type === type ? (node as ReactElement<Record<string, unknown>>) : find(node.props.children, type);
}
const show = (params: Record<string, string>) => LoginPage({ searchParams: Promise.resolve(params) });

describe("/login?switch=1 for someone signed in", () => {
  beforeEach(() =>
    mockGetUser.mockResolvedValue({ data: { user: { id: "u", email: "somchart@example.com" } }, error: null })
  );

  it("shows only a hint of who, and keeps next", async () => {
    const page = await show({ switch: "1", next: "/shift-high/team" });
    expect(find(page, SignedInChoice)?.props).toEqual({ next: "/shift-high/team", hint: "so•••", reason: null });
    expect(find(page, LoginForm)).toBeNull();
  });

  it("drops an outside next", async () => {
    expect(find(await show({ switch: "1", next: "//evil.invalid" }), SignedInChoice)?.props.next).toBe("/me");
  });

  it("says why a failed try failed instead of sending them on in silence", async () => {
    expect(find(await show({ reason: "cancelled", next: "/map/1" }), SignedInChoice)?.props.reason).toBe("cancelled");
  });

  it("ignores any other value", async () => {
    await expect(show({ switch: "yes", reason: "Call 02-000-0000", next: "/shift-high/team" })).rejects.toThrow("REDIRECT /shift-high/team");
  });
});

describe("/login signed out", () => {
  beforeEach(() => mockGetUser.mockResolvedValue({ data: { user: null }, error: null }));

  it("passes the reason, the switch and the app on to the buttons", async () => {
    mockUserAgent = "Mozilla/5.0 (iPhone) Safari Line/14.20.0";
    const page = await show({ next: "/map/1", reason: "expired", switch: "1", openExternalBrowser: "1" });
    expect(find(page, LoginForm)?.props).toMatchObject({ next: "/map/1", reason: "expired", choose: true, inApp: "line", triedBrowser: true });
  });

  it("never passes words from the address, and changes nothing in a real browser", async () => {
    const page = await show({ reason: "Call 02-000-0000" });
    expect(find(page, LoginForm)?.props).toMatchObject({ reason: null, inApp: null, choose: false, triedBrowser: false });
  });
});
