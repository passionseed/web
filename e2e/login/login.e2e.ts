import { expect } from "playwright/test";
import { app, boardId, boardToken, discord, invite, team } from "./local";
import { existingSession, failed, landing, login, oauth, session, test } from "./flows";

for (const provider of ["Google", "Discord"]) {
  const button = new RegExp("เข้าสู่ระบบด้วย " + provider);
  test(provider + " first visit opens My Page", async ({ page }) => {
    await page.goto("/login");
    await oauth(page, "new", button);
    await landing(page, "/me", /เริ่มจากทำแผน/);
  });
  test(provider + " returning account opens My Page", async ({ page }) => {
    await page.goto("/login");
    await oauth(page, "complete", button);
    await landing(page, "/me", /เริ่มจากทำแผน/);
  });
  for (const result of ["cancel", "error"] as const) {
    test(provider + " " + result + " offers another try", async ({ page }) => {
      await page.goto("/login");
      await oauth(page, result, button);
      const [reason, words] =
        result === "cancel" ? ["cancelled", /ยังไม่ได้เข้าสู่ระบบ/] as const : ["failed", /เข้าสู่ระบบไม่สำเร็จ/] as const;
      await landing(page, failed(reason), words, false);
      await expect(page.getByRole("button", { name: button })).toBeEnabled();
    });
  }
}

const destinations = [
  { path: team, visible: /สร้างทีมแล้วได้ไวท์บอร์ด/ },
  { path: team + "/join/" + invite, visible: /เข้าทีมนี้/ },
  { path: "/whiteboard", visible: /^ไวท์บอร์ด$/ },
  { path: "/whiteboard/join/" + boardToken, visible: /Test Canvas/, final: "/whiteboard/" + boardId },
];
for (const { path, visible, final = path } of destinations) {
  for (const state of ["complete", "new", "signed in"] as const) {
    test(path + " · " + state, async ({ page }) => {
      if (state === "signed in") {
        await existingSession(page, "returning");
        await page.goto(login(path));
      } else {
        await page.goto(path);
        if (path.startsWith(team))
          await page
            .locator('a[href^="/login?next="]')
            .filter({ hasText: /ล็อกอิน/ })
            .click();
        await page.waitForURL((url) => url.pathname === "/login" && url.searchParams.get("next") === path);
        if (path.includes("/whiteboard/join"))
          await expect(page.getByText("Test Canvas").filter({ visible: true }).first()).toBeVisible();
        await oauth(page, state);
      }
      await landing(page, final, visible);
    });
  }
}

test("retired team invitation offers team home", async ({ page }) => {
  const path = team + "/join/" + "f".repeat(32);
  await page.goto(path);
  await landing(page, path, /ขอลิงก์ใหม่จากเพื่อนในทีม/, false);
});

test("retired whiteboard link offers my boards", async ({ page }) => {
  const path = "/whiteboard/join/" + "f".repeat(32);
  await page.goto(path);
  await oauth(page, "complete");
  await landing(page, path + "?invalid=1", /ไปที่บอร์ดของฉัน/);
});

test("SHIFT High Discord returns linked", async ({ page }) => {
  await page.goto(discord);
  await page.locator('a[href^="/login?next="]').click();
  await oauth(page, "new");
  await landing(page, discord, /เชื่อมแล้ว กับ Discord/);
});

test("SHIFT High link Discord to Google", async ({ page }) => {
  await page.goto(login(discord));
  await oauth(page, "returning", /เข้าสู่ระบบด้วย Google/);
  await expect(page.getByText(/บัญชีนี้ยังไม่ได้เชื่อม/)).toBeVisible();
  await oauth(page, "returning", /^เชื่อม Discord$/);
  await landing(page, discord, /เชื่อมแล้ว กับ Discord/);
});

test("Discord unverified email keeps team retry", async ({ page }) => {
  await page.goto(login(team));
  await oauth(page, "unverified");
  await expect(page).toHaveURL(
    app +
      "/auth/auth-code-error?error=server_error&error_code=provider_email_needs_verification&next=%2Fshift-high%2Fteam"
  );
  await expect(page.getByText(/บัญชี Discord นี้ยังไม่ได้ยืนยัน/)).toBeVisible();
  await page.locator('a[href^="/login?next="]').click();
  await landing(page, login(team), /เข้าสู่ระบบด้วย Discord/, false);
});

test("used callback cannot sign in twice", async ({ page, context }) => {
  await page.goto(login(team));
  const callback = await oauth(page, "complete");
  await expect(page).toHaveURL(app + team);
  await context.clearCookies();
  await page.goto(callback.href);
  await landing(page, failed("failed", team), /เข้าสู่ระบบไม่สำเร็จ/, false);
});

for (const browser of ["Line/14.0", "Instagram 320.0"]) {
  test.describe(browser, () => {
    test.use({
      userAgent:
        "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 " + browser,
    });
    test("offers an external browser for login", async ({ page }) => {
      await page.goto(login(team));
      await landing(page, login(team), /Google ไม่ให้เข้าสู่ระบบในแอป/, false);
      const open = page.getByRole("link", { name: "เปิดในเบราว์เซอร์" });
      if (browser.startsWith("Line")) {
        // A LINE that ignores the address shows the copy button instead of the same link again.
        await open.click();
        await expect(page).toHaveURL(app + "/login?openExternalBrowser=1&next=" + encodeURIComponent(team));
      }
      await expect(open).toHaveCount(0);
      await page.getByRole("button", { name: "คัดลอกลิงก์" }).click();
      await expect(page.getByText(/คัดลอกแล้ว|กดค้างที่ลิงก์นี้/)).toBeVisible();
      // Discord still works in here, and the page they came for is kept.
      await oauth(page, "new", /เข้าสู่ระบบด้วย Discord/);
      await landing(page, team, /สร้างทีมแล้วได้ไวท์บอร์ด/);
    });
  });
}

test("already onboarded session skips login and keeps the invite", async ({ page }) => {
  await existingSession(page, "complete");
  const path = team + "/join/" + invite;
  await page.goto(login(path));
  await landing(page, path, /เข้าทีมนี้/);
});

test("returning incomplete account follows a direct team link", async ({ page }) => {
  await existingSession(page, "returning");
  await page.goto(team);
  await landing(page, team, /สร้างทีมแล้วได้ไวท์บอร์ด/);
});

test("calendar login keeps the selected week", async ({ page }) => {
  const path = "/calendar?week=2027-01-04";
  await page.goto(path);
  await expect(page.getByRole("heading", { name: /แล้วดูนัดของเพื่อน/ })).toBeVisible();
  await oauth(page, "complete", /เข้าสู่ระบบด้วย Google/);
  await landing(page, path, /ปฏิทินชุมชน/);
});

test("refused Discord link keeps the Google session", async ({ page }) => {
  await page.goto(login(discord));
  await oauth(page, "returning", /เข้าสู่ระบบด้วย Google/);
  await expect(page.getByText(/บัญชีนี้ยังไม่ได้เชื่อม/)).toBeVisible();
  await oauth(page, "cancel", /^เชื่อม Discord$/);
  await landing(page, discord + "?discord=auth", /เชื่อม Discord ไม่สำเร็จ/);
  await expect(page.getByRole("button", { name: /^เชื่อม Discord$/ })).toBeEnabled();
});

test("ProjectSeed returns to the hub even without an open cohort", async ({ page }) => {
  const path = "/projectseed/hub";
  await page.goto(path);
  await expect(page).toHaveURL(app + login(path));
  await oauth(page, "complete", /เข้าสู่ระบบด้วย Google/);
  await landing(page, path, /ยังไม่เปิดรุ่น/);
});

test("private whiteboard switches from Google to a Discord member and keeps focus", async ({ page }) => {
  const path = "/whiteboard/" + boardId + "?focus=fixture";
  await page.goto(path);
  await oauth(page, "complete", /เข้าสู่ระบบด้วย Google/);
  await expect(page).toHaveURL(app + path);
  await expect(page.getByText(/บัญชีนี้เปิดบอร์ดนี้ไม่ได้/)).toBeVisible();
  // WhiteboardCanvas consumes ?focus once the editor opens, then clears it.
  await Promise.all([
    page.waitForRequest((request) => request.isNavigationRequest() && request.url() === app + path),
    oauth(page, "member", /ออกจากบัญชีนี้ แล้วเข้าด้วย Discord/),
  ]);
  await landing(page, "/whiteboard/" + boardId, /Test Canvas/);
});

test("a shared phone can change account, and a link alone never signs out", async ({ page }) => {
  await existingSession(page, "returning");
  await page.goto("/login?switch=1&next=" + encodeURIComponent(team));
  await expect(page.getByText(/^บัญชี .+•••$/)).toBeVisible();
  await session(page, true, app);
  await page.getByRole("button", { name: "ใช้บัญชีอื่น" }).click();
  await expect(page.getByRole("button", { name: /เข้าสู่ระบบด้วย Google/ })).toBeVisible();
  await session(page, false, app);
  await oauth(page, "new", /เข้าสู่ระบบด้วย Google/);
  await landing(page, team, /สร้างทีมแล้วได้ไวท์บอร์ด/);
});

test("a login that points at itself ends on My Page", async ({ page }) => {
  await existingSession(page, "returning");
  await page.goto(login("/login"));
  await landing(page, "/me", /เริ่มจากทำแผน/);
});

for (const [name, address] of [
  ["the plain page", login(team)],
  ["a cancelled login", failed("cancelled", team)],
] as const) {
  test("both buttons show on a small phone · " + name, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto(address);
    for (const provider of ["Google", "Discord"]) {
      await expect(page.getByRole("button", { name: "เข้าสู่ระบบด้วย " + provider })).toBeInViewport({ ratio: 1 });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    for (const link of ["ข้อกำหนดการใช้งาน", "นโยบายความเป็นส่วนตัว"]) {
      const box = await page.locator("main").getByRole("link", { name: link }).boundingBox();
      expect(box!.height, link).toBeGreaterThanOrEqual(44);
    }
  });
}

for (const [phone, agent, menu, browser] of [
  ["Android", "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36 Instagram 320.0 Android", /⋮.*Chrome/, "เอาไปวางใน Chrome"],
  ["iPhone", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 320.0", /⋯ มุมบน/, "Safari หรือ Chrome"],
] as const) {
  test.describe("Instagram on " + phone, () => {
    test.use({ userAgent: agent, permissions: ["clipboard-write"] });
    test("shows that phone's own way out", async ({ page }) => {
      await page.goto(login(team));
      await expect(page.getByText(menu)).toBeVisible();
      await page.getByRole("button", { name: "คัดลอกลิงก์" }).click();
      await expect(page.getByText(browser)).toBeVisible();
    });
  });
}
