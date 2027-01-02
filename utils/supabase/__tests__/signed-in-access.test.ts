/** @jest-environment node */
import { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { updateSession } from "../proxy";
import { DESTINATIONS } from "@/lib/security/destinations.fixtures";

jest.mock("@supabase/ssr", () => ({ createServerClient: jest.fn() }));
jest.mock("@/lib/supabase/auth", () => ({ isAnonymousUser: () => false }));

const ORIGIN = "https://passionseed.org";
const getUser = jest.fn();
const from = jest.fn();
const rpc = jest.fn();

// A fresh account with no profile row and no guardian consent: it never
// finished onboarding.
function noRowQuery() {
  const query = {
    select: () => query,
    eq: () => query,
    maybeSingle: async () => ({ data: null, error: null }),
  };
  return query;
}

beforeEach(() => {
  jest.clearAllMocks();
  from.mockImplementation(noRowQuery);
  rpc.mockImplementation(noRowQuery);
  (createServerClient as jest.Mock).mockReturnValue({ auth: { getUser }, from, rpc });
});

function signedIn() {
  getUser.mockResolvedValue({ data: { user: { id: "user-new" } }, error: null });
}

function signedOut() {
  getUser.mockResolvedValue({ data: { user: null }, error: null });
}

async function visit(path: string) {
  return updateSession(new NextRequest(`${ORIGIN}${path}`));
}

describe("a signed-in person who never finished onboarding (PS-377)", () => {
  beforeEach(signedIn);

  it.each(DESTINATIONS)("opens %s", async (path) => {
    const response = await visit(path);
    expect(response.headers.get("location")).toBeNull();
    expect(response.status).toBe(200);
    // Nothing about the profile is read on a page view.
    expect(from).not.toHaveBeenCalled();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("can still open /onboard", async () => {
    expect((await visit("/onboard?next=/me")).headers.get("location")).toBeNull();
  });

  it.each(["/admin/users", "/whiteboard/%2e%2e/admin/users", "/%61dmin/users"])("is still kept out of %s", async (path) => {
    expect((await visit(path)).headers.get("location")).toBe(`${ORIGIN}/me`);
  });
});

describe("signed-out visitors", () => {
  beforeEach(signedOut);

  it("sends a board link to /login with next", async () => {
    const response = await visit("/whiteboard/abc");
    expect(response.headers.get("location")).toBe(
      `${ORIGIN}/login?next=${encodeURIComponent("/whiteboard/abc")}`
    );
  });

  it("keeps public hackathon pages open", async () => {
    const response = await visit("/hackathon/island");
    expect(response.headers.get("location")).toBeNull();
  });
});
