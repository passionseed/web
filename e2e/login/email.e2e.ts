import { randomUUID } from "node:crypto";
import { expect, type Page } from "playwright/test";
import { app, site, auth, home, team } from "./local";
import { existingSession, known, landing, login, session, test } from "./flows";

async function mail(page: Page, email: string) {
  let message: string | null = null;
  await expect
    .poll(async () => {
      const response = await page.request.get(auth + "/mail", { params: { email }, maxRedirects: 0 });
      message = await response.json();
      return Boolean(message);
    })
    .toBe(true);
  return message!;
}

const resetLine = /ถ้าอีเมลนี้มีบัญชี/;

/** Asks for a reset link for `email`, starting from /login, and returns the link that was mailed. */
async function askForReset(page: Page, email: string) {
  await page.goto(site + login(team));
  await openEmail(page);
  await page.getByRole("link", { name: "ลืมรหัสผ่าน?" }).click();
  await page.locator("#email").fill(email);
  await page.locator('button[type="submit"]').click();
  await expect(page.getByText(resetLine)).toBeVisible();
  const link = await mail(page, email);
  expect(link.startsWith(site + "/reset-password?code=")).toBe(true);
  return link;
}

async function openEmail(page: Page) {
  await page.getByRole("button", { name: /เคยสมัครด้วยอีเมล/ }).click();
  await expect(page.getByLabel("รหัสผ่าน")).toBeEditable();
}

async function setPassword(page: Page, password: string) {
  // While the page streams in, React keeps a hidden copy of the form for about 0.3 s.
  await page.locator("#password:visible").fill(password);
  await page.locator("#confirmPassword:visible").fill(password);
  await page.locator('button[type="submit"]:visible').click();
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto(site + login(team));
  await openEmail(page);
  await page.getByLabel("อีเมล", { exact: true }).fill(email);
  await page.getByLabel("รหัสผ่าน").fill(password);
  await page.getByRole("button", { name: "เข้าสู่ระบบ", exact: true }).click();
}

const teamHome = /สร้างทีมแล้วได้ไวท์บอร์ด/;

test("email reset stays signed in, then the password works", async ({ page, context }) => {
  const email = randomUUID() + "@example.invalid";
  const password = randomUUID();
  const link = await askForReset(page, email);
  await page.goto(link);
  await setPassword(page, password);
  await landing(page, team, teamHome);

  // The link is spent, and so is its permission: the next person on this phone can't reset again.
  await page.goto(site + "/reset-password");
  await expect(page.locator("#password")).toHaveCount(0);

  await context.clearCookies();
  await signIn(page, email, password);
  await landing(page, team, teamHome);
});

test("a wrong password and an unknown email read the same", async ({ page }) => {
  const email = randomUUID() + "@example.invalid";
  await page.goto(await askForReset(page, email));
  await setPassword(page, randomUUID());
  await page.waitForURL(site + team);
  await page.context().clearCookies();
  for (const tried of [email, randomUUID() + "@example.invalid"]) {
    await signIn(page, tried, randomUUID());
    await expect(page.getByRole("alert").filter({ hasText: "อีเมลหรือรหัสผ่านไม่ถูก" })).toBeVisible();
    await session(page, false);
  }
});

test("an open session alone cannot set a new password", async ({ page }) => {
  await existingSession(page, "returning");
  await page.goto("/reset-password");
  await expect(page.locator('a[href^="/forgot-password"]')).toBeVisible();
  await expect(page.locator("#password")).toHaveCount(0);
  const response = await page.request.post(app + "/api/auth/reset-password", { data: { password: randomUUID() } });
  expect(response.status()).toBe(403);
});

test("expired recovery link offers a fresh reset", async ({ page }) => {
  await page.goto("/reset-password?code=expired");
  await page.locator('a[href^="/forgot-password"]').click();
  await landing(page, "/forgot-password?next=%2Fme", page.locator('input[type="email"]'), false);
});

for (const result of ["valid", "wrong", "spent"] as const) {
  test("Elemental email code · " + result, async ({ page, context }) => {
    const email = "paid-" + randomUUID() + "@example.invalid";
    async function requestCode() {
      await page.goto(home);
      await page.getByRole("button", { name: /ไม่มี Discord/ }).click();
      await page.locator("#signin-email").fill(email);
      await page.getByRole("button", { name: "ส่งรหัส" }).click();
      await expect(page.locator("#account-code")).toBeEditable();
    }
    await requestCode();
    const code = await mail(page, email);
    expect(code).toMatch(/^\d{6}$/);
    if (result !== "wrong") {
      await page.locator("#account-code").fill(code);
      await landing(page, home, /Hackathon · ที่นั่ง #/);
      if (result === "valid") return;
      await context.clearCookies();
      await requestCode();
    }
    await page
      .locator("#account-code")
      .fill(result === "wrong" ? String((Number(code) + 1) % 1000000).padStart(6, "0") : code);
    await expect(page).toHaveURL(app + home);
    await expect(
      page.getByRole("alert").filter({ hasText: result === "wrong" ? /รหัสไม่ตรง/ : /หมดเวลา/ })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "ส่งรหัสใหม่" })).toBeEnabled();
    await session(page, false);
  });
}

test("Elemental owner expired link offers email", async ({ page }) => {
  await page.goto("/hackathon/elemental/owner/login?t=expired");
  await landing(page, "/hackathon/elemental/owner?expired=1", /ลิงก์นี้หมดอายุหรือใช้ไม่ได้แล้ว/, false);
  await expect(page.locator('input[type="email"]')).toBeEditable();
});

test("mobile Apple account has no web Apple button", async ({ page }) => {
  await page.goto(login(team));
  await landing(page, login(team), /เคยสมัครด้วยอีเมล/, false);
  known(
    "No Apple sign-in or Apple account instructions on web",
    String(await page.getByText(/Apple/i).first().isVisible()),
    "true"
  );
});

test("Elemental paid link sends code to the registered address", async ({ page }) => {
  const token = "face" + randomUUID().replaceAll("-", "").slice(4);
  await page.goto("/hackathon/join/" + token);
  await page.getByRole("button", { name: /รับรหัสทางอีเมล/ }).click();
  await page.locator("#account-code").fill(await mail(page, "paid-" + token + "@example.invalid"));
  await landing(page, home, /Hackathon · ที่นั่ง #/);
});

test("Elemental owner email link opens the dashboard", async ({ page }) => {
  const email = randomUUID() + "@example.invalid";
  const path = "/hackathon/elemental/owner";
  await page.goto(path);
  await page.locator('input[type="email"]').fill(email);
  await page.getByRole("button", { name: /ส่งลิงก์เข้าระบบทางอีเมล/ }).click();
  await expect(page.getByText(/เราส่งลิงก์เข้าระบบไปแล้ว/)).toBeVisible();
  const link = await mail(page, email);
  expect(link.startsWith(site + path + "/login?t=")).toBe(true);
  // Keep the email link on the app host. Next normalizes request.url to
  // localhost in absolute route redirects, and cookies are host-specific.
  await page.goto(link.replace(site, app));
  await expect(page).toHaveURL(app + path);
  await expect(page.locator('form[action$="/logout"]')).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(app + path);
  await expect(page.locator('form[action$="/logout"]')).toBeVisible();
});

test("existing Apple session can open SHIFT High without onboarding", async ({ page }) => {
  await existingSession(page, "returning", "apple");
  await page.goto(team);
  await landing(page, team, /สร้างทีมแล้วได้ไวท์บอร์ด/);
});

test("the password pages are Thai on a phone set to English", async ({ page }) => {
  expect(await page.evaluate(() => navigator.language)).toMatch(/^en/);
  await page.goto("/forgot-password");
  await expect(page.getByRole("heading", { name: "ลืมรหัสผ่าน" })).toBeVisible();
  await expect(page.getByRole("button", { name: "ส่งลิงก์" })).toBeVisible();
  await page.goto("/reset-password");
  await expect(page.getByRole("heading", { name: "ลิงก์นี้ใช้ไม่ได้แล้ว" })).toBeVisible();
  await expect(page.locator("main main")).not.toContainText(/password|email/i);
});
