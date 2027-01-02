/**
 * /me and onboarding, clicked through on a desktop and a phone (PS-378).
 *
 *   pnpm exec tsx e2e/me/grade.e2e.ts build   once, and again after any change to the app
 *   pnpm exec tsx e2e/me/grade.e2e.ts         run the checks (add "shots" to save pictures)
 *
 * The app talks to a local stand-in (stand-in.ts), never to our real database: every key in the
 * .env files is blanked, and preload.cjs blocks other hosts. So the real save code runs, but a
 * real account is not tested. Nothing submits the SHIFT form.
 */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

import { type Browser, type BrowserContext, chromium, devices, type Page } from "playwright";

import { type Account, addAccount, failing, standIn } from "./stand-in";

const AUTH_PORT = 38182;
const APP_PORT = 38183;
const AUTH = `http://127.0.0.1:${AUTH_PORT}`;
const APP = `http://localhost:${APP_PORT}`;
const NOW = "2027-01-05T12:00:00+07:00";
const SHOTS = "/tmp/ps378/shots";

const env: NodeJS.ProcessEnv = { NODE_ENV: "production" };
for (const file of readdirSync(".").filter((name) => /^\.env($|\.)/.test(name))) {
  for (const key of Object.keys(parseEnv(readFileSync(file, "utf8")))) env[key] = "";
}
Object.assign(env, {
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  TMPDIR: process.env.TMPDIR,
  NEXT_TELEMETRY_DISABLED: "1",
  __NEXT_PROCESSED_ENV: "true",
  NEXT_PUBLIC_SUPABASE_URL: AUTH,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-anon",
  SUPABASE_SERVICE_ROLE_KEY: "local-service",
  NEXT_PUBLIC_SITE_URL: APP,
  NEXT_PUBLIC_APP_URL: APP,
});

if (process.argv[2] === "build") process.exit(spawnSync("pnpm", ["build"], { stdio: "inherit", env }).status ?? 1);
const shots = process.argv[2] === "shots";

const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 } },
  mobile: { ...devices["iPhone 13"], defaultBrowserType: undefined, viewport: { width: 390, height: 844 } },
} as const;
type Device = keyof typeof DEVICES;

async function open(browser: Browser, device: Device, cookie?: string): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ ...DEVICES[device], locale: "th-TH", serviceWorkers: "block" });
  await context.route((url) => !["localhost", "127.0.0.1"].includes(url.hostname), (route) => route.abort());
  if (cookie) await context.addCookies([{ name: "sb-127-auth-token", value: cookie, domain: "localhost", path: "/" }]);
  const page = await context.newPage();
  await page.clock.install({ time: new Date(NOW) });
  page.setDefaultTimeout(15_000);
  return { context, page };
}

const heading = (page: Page, name: string | RegExp) => page.getByRole("heading", { name }).waitFor();
const grade = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const M5 = "รอบพอร์ตของคุณเปิดปีการศึกษาหน้า";

async function shoot(page: Page, name: string) {
  if (!shots) return;
  mkdirSync(SHOTS, { recursive: true });
  // Let the entrance animation finish first.
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/${page.viewportSize()!.width}-${name}.png`, fullPage: true });
}

type Flow = (page: Page, account: Account) => Promise<void>;

const SIGNED_IN: Record<string, Flow> = {
  "pick a grade, see the time and offer, open the SHIFT form, come back, reload": async (page, account) => {
    await page.goto(`${APP}/me`);
    await heading(page, "ตอนนี้อยู่ชั้นไหน");
    await grade(page, "ม.5").click();
    await heading(page, M5);
    assert.equal(account.user.user_metadata.tcas_year, 71);
    await page.getByText("฿199 · มากับเพื่อน คนละ ฿149 · รับ 50 คน").waitFor();
    await page.getByRole("link", { name: "สมัคร SHIFT[4]" }).click();
    await page.waitForURL("**/shift/apply?round=4&utm_source=me-home");
    await page.getByRole("heading", { level: 1, name: /SHIFT\[4\]/ }).waitFor();
    await page.locator("form").first().waitFor();
    await page.goBack();
    await heading(page, M5);
    await page.reload();
    await heading(page, M5);
    await page.getByRole("button", { name: "ม.5 · เปลี่ยนชั้น" }).waitFor();
    assert.equal(await page.getByText("ตอนนี้อยู่ชั้นไหน").count(), 0);
  },
  "change the grade with the keyboard, and ม.6 sees its dates and why SHIFT helps": async (page, account) => {
    account.user.user_metadata.tcas_year = 72;
    await page.goto(`${APP}/me`);
    await heading(page, "ยังมีเวลาประมาณ 2 ปี");
    const change = page.getByRole("button", { name: /เปลี่ยนชั้น/ });
    assert.equal(await grade(page, "ม.6").isVisible(), false, "the grades are folded away");
    await change.focus();
    await page.keyboard.press("Enter");
    await grade(page, "ม.6").waitFor();
    await shoot(page, "change-open");
    for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "ม.6");
    await page.keyboard.press("Enter");
    await heading(page, "รอบพอร์ตกำลังทยอยปิด");
    assert.equal(account.user.user_metadata.tcas_year, 70);
    await page.waitForFunction(() => document.activeElement?.textContent?.includes("เปลี่ยนชั้น"));
    await page.getByText("SHIFT[4] จบ 14 ม.ค. โปรเจกต์ที่ทำเสร็จใส่ในพอร์ตได้ ถ้าคณะที่จะยื่นยังเปิดรับอยู่").waitFor();
    await page.getByText("ยังไม่เปิด · 10–15 ก.พ.").waitFor();
    assert.match((await page.getByRole("link", { name: "สจล." }).getAttribute("href"))!, /^https:\/\/www\.reg\.kmitl\.ac\.th\//);
    for (const target of await page.locator("main [role=group] button, main section a, main button").all()) {
      const box = await target.boundingBox();
      if (box) assert.ok(box.height >= 43.5, `${await target.textContent()} is ${box.height}px tall`);
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "no sideways scroll");
  },
  "อื่นๆ is kept as an answer: no countdown, the offer stays, and it isn't asked again": async (page, account) => {
    await page.goto(`${APP}/me`);
    await grade(page, "อื่นๆ").click();
    await heading(page, "เริ่มจากตรงนี้ได้เลย");
    assert.equal(account.user.user_metadata.tcas_year, "other");
    await page.reload();
    await heading(page, "เริ่มจากตรงนี้ได้เลย");
    await page.getByRole("link", { name: "สมัคร SHIFT[4]" }).waitFor();
    assert.equal(await page.locator("main").getByText(/TCAS\d/).count(), 0);
  },
  "a failed save says so, and trying again saves it": async (page, account) => {
    failing.add(account);
    await page.goto(`${APP}/me`);
    await grade(page, "ม.6").click();
    await page.getByRole("alert").getByText("ยังบันทึกชั้นที่เลือกไม่ได้").waitFor();
    await shoot(page, "save-failed");
    assert.equal(account.user.user_metadata.tcas_year, undefined);
    await heading(page, "ตอนนี้อยู่ชั้นไหน");
    failing.delete(account);
    await page.getByRole("button", { name: "ลองอีกครั้ง" }).click();
    await heading(page, "รอบพอร์ตกำลังทยอยปิด");
    assert.equal(account.user.user_metadata.tcas_year, 70);
  },
};

const ONBOARDING = "onboarding asks the grade, survives a failed save, and reaches the results";
const onboarding: Flow = async (page, account) => {
  failing.add(account);
  await page.goto(`${APP}/me`);
  await page.waitForURL("**/onboard");
  await heading(page, "ตอนนี้อยู่ชั้นไหน");
  await grade(page, "ม.4").click();
  await page.getByRole("alert").getByText("ยังบันทึกชั้นที่เลือกไม่ได้").waitFor();
  await shoot(page, "onboarding-failed");
  failing.delete(account);
  await page.getByRole("button", { name: "ลองอีกครั้ง" }).click();
  await heading(page, "เป้าหมายของคุณชัดแค่ไหน?");
  assert.equal(account.user.user_metadata.tcas_year, 72);
  for (const answer of [/รู้แค่สายงาน/, /ไม่มั่นใจในโปรไฟล์/, /เริ่มเห็นเค้าโครง/, /กำลังหาข้อมูล/]) await page.getByRole("button", { name: answer }).click();
  await page.getByText("คุณยังอยู่ในโหมดสำรวจ").waitFor();
  // The page moves on first and saves behind it.
  type Saved = { current_step: string; collected_data: Record<string, unknown> };
  for (let i = 0; i < 50 && (account.onboarding as Saved).current_step !== "results"; i++) await page.waitForTimeout(100);
  const saved = account.onboarding as Saved;
  assert.equal(saved.current_step, "results");
  assert.equal(saved.collected_data.stage, "exploring");
};

const DEMO = "every demo case opens with one title, and picking a grade there saves nothing";
const CASES = ["no-grade", "m4", "m5", "m6", "other-grade", "shift-january", "signup-closed", "nobody", "student", "finished", "finished-shift", "plan", "several", "mentor", "no-team", "error", "shift"];

async function demo(page: Page) {
  // The sample certificate is drawn on the server for many seconds and would hold up every other page.
  await page.route("**/certificate/demo/image/**", (route) => route.abort());
  // Every page posts its own view count. None of the posts may carry a grade.
  const sent: string[] = [];
  page.on("request", (request) => request.method() !== "GET" && sent.push(request.postData() ?? ""));
  for (const key of CASES) {
    await page.goto(`${APP}/me/demo?case=${key}`);
    assert.equal(await page.locator("h1").count(), 1, `${key} has one title`);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `${key} scrolls sideways`);
    const offered = await page.getByRole("link", { name: "สมัคร SHIFT[4]" }).count();
    const expected = ["no-grade", "m4", "m5", "m6", "other-grade", "nobody", "finished", "plan", "error"].includes(key) ? 1 : 0;
    assert.equal(offered, expected, `${key}: offers of SHIFT[4]`);
    if (key === "signup-closed") {
      const titles = await page.locator("main[lang=th] h2").allInnerTexts();
      assert.equal(titles[0], "วันรับสมัครรอบ 1 Portfolio", "with no round open, the dates come before careers");
    }
    await shoot(page, key);
  }
  await page.goto(`${APP}/me/demo?case=no-grade`);
  await page.locator("#me-grades").getByRole("link", { name: "ม.5", exact: true }).click();
  await page.waitForURL("**/me/demo?case=m5");
  await heading(page, M5);
  assert.deepEqual(sent.filter((body) => /"(m[456]|other)"/.test(body)), []);
}

async function main() {
  await new Promise<void>((done) => standIn.listen(AUTH_PORT, "127.0.0.1", done));
  const app = spawn("node_modules/.bin/next", ["start", "-p", String(APP_PORT)], {
    env: { ...env, VERCEL_ENV: "preview", E2E_NOW: NOW, NODE_OPTIONS: `--require ${resolve("e2e/me/preload.cjs")}` },
    stdio: ["ignore", "ignore", "pipe"],
  });
  let log = "";
  app.stderr!.on("data", (chunk) => (log = (log + chunk).slice(-4000)));
  const browser = await chromium.launch();
  let failed = 0;
  try {
    for (let i = 0; ; i++) {
      if (await fetch(`${APP}/login`).then((r) => r.ok, () => false)) break;
      assert.ok(i < 60, `the app did not start\n${log}`);
      await new Promise((r) => setTimeout(r, 500));
    }
    const run = async (device: Device, name: string, cookie: string | undefined, flow: (page: Page) => Promise<void>) => {
      const { context, page } = await open(browser, device, cookie);
      try {
        await flow(page);
        console.log(`PASS ${device} | ${name}`);
      } catch (error) {
        failed += 1;
        mkdirSync(SHOTS, { recursive: true });
        await page.screenshot({ path: `${SHOTS}/FAIL-${device}-${failed}.png` }).catch(() => {});
        console.log(`FAIL ${device} | ${name}\n${error instanceof Error ? error.message : error}\nat ${page.url()}`);
      } finally {
        await context.close();
      }
    };
    await Promise.all(
      (Object.keys(DEVICES) as Device[]).map(async (device) => {
        for (const [name, flow] of Object.entries(SIGNED_IN)) {
          const { account, cookie } = addAccount(true);
          await run(device, name, cookie, (page) => flow(page, account));
        }
        // Someone who stopped half-way, with an old "stage" answer saved.
        const half = addAccount(false, { current_step: "assessment", chat_history: [], collected_data: { language: "th", interests: ["x"], stage: "urgent" } });
        await run(device, ONBOARDING, half.cookie, (page) => onboarding(page, half.account));
        await run(device, DEMO, undefined, demo);
      }),
    );
  } finally {
    await browser.close();
    app.kill();
    standIn.close();
  }
  if (failed > 0) console.log(log);
  process.exit(failed > 0 ? 1 : 0);
}

void main();
