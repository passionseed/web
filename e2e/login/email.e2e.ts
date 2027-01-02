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

test("email recovery updates password then allows password sign-in", async ({ page }) => {
  const email = randomUUID() + "@example.invalid";
  await page.goto(site + "/login");
  await page.locator('a[href="/forgot-password"]').click();
  await page.locator('input[type="email"]').fill(email);
  await page.locator('button[type="submit"]').click();
  await expect(page.getByText(/Check your email|กรุณาตรวจสอบอีเมล/)).toBeVisible();
  const link = await mail(page, email);
  expect(link.startsWith(site + "/reset-password?code=")).toBe(true);
  await page.goto(link);
  const password = randomUUID();
  await page.locator("#password").fill(password);
  await page.locator("#confirmPassword").fill(password);
  const updated = page.waitForResponse(
    (r) => r.url().startsWith(auth + "/auth/v1/user") && r.request().method() === "PUT"
  );
  await page.locator('button[type="submit"]').click();
  expect((await updated).ok()).toBe(true);
  await expect(page.getByText(/รีเซ็ตรหัสผ่านสำเร็จ|Password reset successfully/)).toBeVisible();
  await landing(page, "/login", /เข้าสู่ระบบด้วย Google/, false);
  known(
    "PS-377 reset signs out without a password field",
    String(await page.locator('input[type="password"]:visible').count()),
    "1"
  );
});

test("expired recovery link offers a fresh reset", async ({ page }) => {
  await page.goto("/reset-password?code=expired");
  await expect(page.locator('a[href="/forgot-password"]')).toBeVisible();
  await page.locator('a[href="/forgot-password"]').click();
  await landing(page, "/forgot-password", page.locator('input[type="email"]'), false);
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
