/** @jest-environment node */
import { POST } from "./route";

const mockSignIn = jest.fn();
const mockSet = jest.fn();
jest.mock("@/utils/supabase/server", () => ({ createClient: async () => ({ auth: { signInWithOAuth: mockSignIn } }) }));
jest.mock("next/headers", () => ({ cookies: async () => ({ set: mockSet }) }));

const AUTHORIZE = "https://project.supabase.co/auth/v1/authorize?provider=google";
function tap(fields: Record<string, string>, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://0.0.0.0:3000/auth/start", {
      method: "POST",
      headers: { host: "www.passionseed.org", origin: "https://www.passionseed.org", "content-type": "application/x-www-form-urlencoded", ...headers },
      body: new URLSearchParams(fields).toString(),
    })
  );
}
beforeEach(() => mockSignIn.mockResolvedValue({ data: { url: AUTHORIZE }, error: null }));

it.each(["google", "discord"])("sends a tap on %s on to Supabase, coming back to the host the person is on", async (provider) => {
  const response = await tap({ provider, next: "/map/1?tab=2" });
  expect([response.status, response.headers.get("location")]).toEqual([303, AUTHORIZE]);
  expect(mockSignIn).toHaveBeenCalledWith({
    provider,
    options: { redirectTo: "https://www.passionseed.org/auth/callback?next=%2Fmap%2F1%3Ftab%3D2", skipBrowserRedirect: true },
  });
  expect(mockSet).toHaveBeenCalledWith("ps_login_next", "/map/1?tab=2", expect.anything());
});

it("comes back to the preview it was tapped on", async () => {
  await tap({ provider: "google", next: "/me" }, { host: "0.0.0.0:3000", "x-forwarded-host": "pr-846.passionseed.org", origin: "https://pr-846.passionseed.org" });
  expect(mockSignIn.mock.calls[0][0].options.redirectTo).toBe("https://pr-846.passionseed.org/auth/callback?next=%2Fme");
});

it("asks which account after a switch", async () => {
  await tap({ provider: "google", next: "/me", choose: "1" });
  expect(mockSignIn.mock.calls[0][0].options.queryParams).toEqual({ prompt: "select_account" });
});

it("never carries an outside next", async () => {
  await tap({ provider: "google", next: "//evil.invalid" });
  expect(mockSignIn.mock.calls[0][0].options.redirectTo).toBe("https://www.passionseed.org/auth/callback?next=%2Fme");
});

it.each([
  ["another provider", { provider: "apple" }, {}],
  ["no provider", {}, {}],
  ["another site's form", { provider: "google" }, { origin: "https://evil.invalid" }],
  ["a hidden origin", { provider: "google" }, { origin: "null" }],
  ["a forged host and origin that agree", { provider: "google" }, { "x-forwarded-host": "evil.invalid", origin: "https://evil.invalid" }],
  ["a look-alike host", { provider: "google" }, { host: "passionseed.org.evil.invalid", origin: "https://passionseed.org.evil.invalid" }],
  ["a host that disagrees", { provider: "google" }, { "x-forwarded-host": "evil.invalid" }],
])("returns %s to /login with a reason", async (_, fields, headers) => {
  const response = await tap({ ...fields, next: "/map/1" }, headers);
  expect([response.status, response.headers.get("location")]).toEqual([303, "/login?reason=failed&next=%2Fmap%2F1"]);
  expect(mockSignIn).not.toHaveBeenCalled();
});

it("returns to /login when Supabase cannot start", async () => {
  mockSignIn.mockResolvedValue({ data: { url: null }, error: { message: "x" } });
  expect((await tap({ provider: "google", next: "/map/1" })).headers.get("location")).toBe("/login?reason=failed&next=%2Fmap%2F1");
});
