import { randomUUID } from "node:crypto";
import { expect } from "playwright/test";
import { home, team } from "./local";
import { failed, known, landing, login, oauth, test } from "./flows";

test("SHIFT join links account and survives reopening", async ({ page }) => {
  const path = "/shift/join/join" + randomUUID();
  await page.goto(path);
  await oauth(page, "new", /เข้าห้องเรียนด้วย Discord/);
  await landing(page, path, /ต่อไป: เข้ากลุ่ม SHIFT/);
});

test("expired SHIFT invitation offers help", async ({ page }) => {
  const path = "/shift/join/expired" + randomUUID();
  await page.goto(path);
  await landing(page, path, /ลิงก์นี้ใช้ไม่ได้/, false);
  await expect(page.getByText(/LINE/).first()).toBeVisible();
});

for (const outcome of ["cancel", "unverified"] as const) {
  test("SHIFT join · " + outcome, async ({ page }) => {
    const path = "/shift/join/join" + randomUUID();
    await page.goto(path);
    await oauth(page, outcome, /เข้าห้องเรียนด้วย Discord/);
    await landing(
      page,
      path + "?error=" + (outcome === "cancel" ? "discord_auth" : "discord_email"),
      outcome === "cancel" ? /ใบสมัครกับลิงก์นี้ยังอยู่ครบ/ : /Discord ยังส่งอีเมล/,
      false
    );
    await expect(page.getByRole("button", { name: /เข้าห้องเรียนด้วย Discord/ })).toBeEnabled();
  });
}

test("SeedStack opens consent", async ({ page }) => {
  await page.goto("/shift/seedstack");
  await oauth(page, "returning", /เข้าสู่ระบบด้วย Discord/);
  await landing(page, "/shift/seedstack", /เชื่อม SeedStack กับพี่ mentor/);
});

test("island cancellation offers Discord again", async ({ page }) => {
  await page.goto("/shift/island?at=door");
  await oauth(page, "cancel");
  await landing(
    page,
    "/shift/island?auth_error=discord_auth",
    /อยู่บนเกาะแล้ว.*Discord|เข้าสู่ระบบไม่สำเร็จ/,
    false
  );
  known(
    "Island cancellation returns to the story with no explanation",
    String(await page.getByText(/เข้าสู่ระบบไม่สำเร็จ/).isVisible()),
    "true"
  );
});

test("island preserves deep link for a nonmember", async ({ page }) => {
  const path = "/shift/island?at=board&src=link";
  await page.goto(path);
  await oauth(page, "returning");
  await landing(page, path, /7 วันของ SHIFT จบลง/);
});

for (const path of [home, "/hackathon/discord"]) {
  test(path + " Discord account without a ticket", async ({ page }) => {
    await page.goto(path);
    await oauth(page, "new", /^เข้าด้วย Discord$/);
    await landing(page, path, /บัญชีนี้ยังไม่มีการสมัครที่จ่ายแล้ว/);
  });
}

test("cancelled team sign-in retains destination on retry", async ({ page }) => {
  await page.goto(login(team));
  await oauth(page, "cancel");
  await landing(page, failed("cancelled", team), /ยังไม่ได้เข้าสู่ระบบ/, false);
  await oauth(page, "new");
  await landing(page, team, /สร้างทีมแล้วได้ไวท์บอร์ด/);
});

test("Elemental paid Discord cancellation offers another try", async ({ page }) => {
  const token = "face" + randomUUID().replaceAll("-", "").slice(4);
  const path = "/hackathon/join/" + token;
  await page.goto(path);
  await oauth(page, "cancel", /เข้า Discord ด้วยบัญชีของเรา/);
  await landing(page, path + "?discord=auth", /เข้า Discord ด้วยบัญชีของเรา/, false);
});

test("Elemental lesson returns to the calendar link as a Discord viewer", async ({ page }) => {
  const path = "/hackathon/island/learn?from=calendar";
  await page.goto(path);
  await oauth(page, "returning", /เข้าสู่ระบบด้วย Discord/);
  await landing(page, path, /ใช้ \/join กับโค้ด/);
});
