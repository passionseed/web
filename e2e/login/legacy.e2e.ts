import { randomUUID } from "node:crypto";
import { expect } from "playwright/test";
import { app } from "./local";
import { test } from "./flows";

// These programs use independent session cookies, not Supabase Auth.
for (const entry of ["/hackathon", "/hackathon/mentor", "/hackathon-old", "/hackathon-old/mentor"]) {
  const path = entry.replace("hackathon-old", "hackathon");
  for (const valid of [true, false]) {
    test(entry + " password · " + (valid ? "returning" : "incorrect"), async ({ page }) => {
      const email = "role-" + randomUUID() + "@example.invalid";
      await page.goto(entry + "/login");
      await page.locator('input[type="email"]').fill(email);
      await page.locator('input[type="password"]').fill(valid ? email : randomUUID());
      await page.locator('button[type="submit"]').click();
      const me = () => page.request.get(app + "/api" + path + "/me", { maxRedirects: 0 });
      if (!valid) {
        await expect(page.getByText(/Invalid email or password/)).toBeVisible();
        await expect(page).toHaveURL(app + entry + "/login");
        await expect(page.locator('button[type="submit"]')).toBeEnabled();
        expect((await me()).status()).toBe(401);
        return;
      }
      const loggedIn = page.getByText("Fixture", { exact: true }).first();
      await expect(page).toHaveURL(app + path + "/dashboard");
      await expect(loggedIn).toBeVisible();
      await page.reload();
      await expect(page).toHaveURL(app + path + "/dashboard");
      await expect(loggedIn).toBeVisible();
      const account = await (await me()).json();
      expect((account.mentor ?? account.participant).email).toBe(email);
    });
  }
}
