import { expect, test as base, type Page, type Locator } from "playwright/test";
import { app, auth, team, site } from "./local";

export const test = base.extend({
  page: async ({ page, context }, runTest) => {
    await context.routeWebSocket("**/*", (socket) => socket.close());
    await runTest(page);
  },
});

export type Outcome = "new" | "returning" | "complete" | "member" | "error" | "cancel" | "unverified";
export const login = (path: string) => "/login?next=" + encodeURIComponent(path);
/** Where /login says why the last try did not finish. */
export const failed = (reason: string, path = "/me") =>
  "/login?reason=" + reason + "&next=" + encodeURIComponent(path);

export async function oauth(page: Page, outcome: Outcome, label: RegExp = /Discord/) {
  await page
    .context()
    .addCookies([{ url: auth + "/auth/v1/authorize", name: "fixture", value: outcome, sameSite: "Lax" }]);
  const [request, authorize] = await Promise.all([
    page.waitForRequest((req) => req.url().startsWith(app + "/auth/callback?")),
    page.waitForRequest((req) => req.url().startsWith(auth + "/auth/v1/authorize?")),
    page.waitForEvent(
      "framenavigated",
      (frame) =>
        frame === page.mainFrame() &&
        frame.url().startsWith(app + "/") &&
        !frame.url().startsWith(app + "/auth/callback?")
    ),
    page.getByRole("button", { name: label }).click({ noWaitAfter: true }),
  ]);
  expect(new URL(authorize.url()).searchParams.get("provider")).toBe(
    label.source.includes("Google") ? "google" : "discord"
  );
  return new URL(request.url());
}

export async function existingSession(page: Page, state: "returning" | "complete", provider = "discord") {
  // APIRequestContext shares this test's cookie jar. Match the browser's host.
  const url = new URL("/existing-session", auth);
  url.hostname = new URL(app).hostname;
  const response = await page.request.get(url.href, { params: { state, provider }, maxRedirects: 0 });
  expect(response.status()).toBe(200);
  await session(page, true, app);
}

export async function session(page: Page, signedIn: boolean, origin = new URL(page.url()).origin) {
  // Probe a real server-rendered page that never requires onboarding.
  expect([app, site]).toContain(origin);
  const response = await page.request.get(origin + team, { maxRedirects: 0 });
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain(signedIn ? "สร้างทีมแล้วได้ไวท์บอร์ด" : "ล็อกอินก่อน แล้วสร้างทีม");
}

export async function landing(page: Page, path: string, content: RegExp | Locator, signedIn = true) {
  const origin = page.url().startsWith(site) ? site : app;
  const visible = content instanceof RegExp ? page.getByText(content).first() : content;
  await expect(page).toHaveURL(origin + path);
  await expect(visible).toBeVisible();
  await page.waitForLoadState("load");
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(origin + path);
  await expect(visible).toBeVisible();
  await session(page, signedIn);
}

// Mark only the final contract assertion. An unrelated timeout, error page,
// missing cookie or different redirect must remain an unexpected failure.
export function known(reason: string, actual: string, desired: string) {
  test.fail(true, reason);
  expect(actual, reason).toBe(desired);
}
