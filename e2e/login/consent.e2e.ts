import { randomUUID } from "node:crypto";
import { expect, type Page } from "playwright/test";
import { app, auth } from "./local";
import { existingSession, test } from "./flows";

// The birth date and parent ask (docs/features/consent.md). Logging in and
// reading never ask; the first write does, once, and then carries on.

const title = "ขอเช็กอายุก่อนนะ";

/** A birth date `years` and a bit ago, whatever day the tests run. */
function born(years: number) {
  const day = new Date(Date.now() - 40 * 864e5);
  return [day.getFullYear() - years, day.getMonth() + 1, day.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-");
}

async function saved(page: Page, name: string) {
  return (await page.request.get(auth + "/saved-project", { params: { name } })).json();
}

/** Fills the new project form and presses save. Returns its unique name. */
async function writeProject(page: Page) {
  const name = "Fixture " + randomUUID();
  await page.goto("/projects/new");
  await page.locator('input[name="name"]').fill(name);
  await page.locator('textarea[name="description"]').fill("What I typed");
  await save(page);
  return name;
}

const save = (page: Page) => page.locator('main form button[type="submit"], form button[type="submit"]').last().click();
const ask = (page: Page) => page.getByRole("dialog", { name: title });
const answer = (page: Page) => page.getByRole("button", { name: "ไปต่อ" }).click();

test("reading never asks and never leaves the page", async ({ page }) => {
  await existingSession(page, "returning");
  for (const path of ["/me", "/communities", "/seeds", "/map", "/profile", "/settings", "/me/journey", "/direction-finder", "/projects/new"]) {
    await page.goto(path);
    await page.waitForLoadState("load");
    expect(new URL(page.url()).pathname, path).not.toMatch(/^\/(onboard|login)/);
    await expect(ask(page), path).toHaveCount(0);
  }
});

test("later keeps every word and saves nothing", async ({ page }) => {
  await existingSession(page, "returning");
  const name = await writeProject(page);
  await expect(ask(page)).toBeVisible();
  await page.getByRole("button", { name: "ไว้ทีหลัง" }).click();
  await expect(ask(page)).toHaveCount(0);
  await expect(page).toHaveURL(app + "/projects/new");
  await expect(page.locator('input[name="name"]')).toHaveValue(name);
  await expect(page.locator('textarea[name="description"]')).toHaveValue("What I typed");
  expect(await saved(page, name)).toBeNull();
});

test("an adult answers once", async ({ page }) => {
  await existingSession(page, "returning");
  const first = await writeProject(page);
  await ask(page).getByLabel(/วันเกิด/).and(page.locator("input")).fill(born(25));
  await answer(page);
  await expect(page).toHaveURL(app + "/me/reflection");
  expect(await saved(page, first)).toMatchObject({ birthDate: born(25), guardian: null });
  const second = await writeProject(page);
  await expect(page).toHaveURL(app + "/me/reflection");
  expect(await saved(page, second)).not.toBeNull();
});

test("someone under 19 adds a parent first", async ({ page }) => {
  await existingSession(page, "returning");
  const name = await writeProject(page);
  await ask(page).getByLabel(/วันเกิด/).and(page.locator("input")).fill(born(16));
  await answer(page);
  await expect(page.getByText("ติ๊กยืนยันว่าผู้ปกครองอนุญาตแล้วก่อนนะ")).toBeVisible();
  expect(await saved(page, name)).toBeNull();
  await ask(page).getByLabel(/ความสัมพันธ์/).fill("แม่");
  await ask(page).getByLabel(/เบอร์โทรศัพท์/).fill("0800000000");
  await ask(page).getByRole("checkbox").check();
  await answer(page);
  await expect(page).toHaveURL(app + "/me/reflection");
  expect(await saved(page, name)).toMatchObject({ birthDate: born(16), guardian: { guardian_relationship: "แม่" } });
});

test("someone on record as 16 can't become 25", async ({ page }) => {
  await existingSession(page, "returning");
  const post = (path: string, data: object) => page.request.post(app + path, { data });
  const parent = { guardian_phone: "0800000000", guardian_relationship: "แม่", guardian_approved: true };
  const onboard = (date_of_birth: string) =>
    post("/api/onboarding/complete", { username: "fixture", date_of_birth, education_level: "high_school", preferred_language: "th", interests: [], ...parent });
  expect((await post("/api/consent", { dateOfBirth: born(16), guardian: { phone: "0800000000", relationship: "แม่", approved: true } })).status()).toBe(200);
  expect((await onboard(born(25))).status()).toBe(409);
  // The ask itself keeps the first answer too.
  await post("/api/consent", { dateOfBirth: born(25) });
  const name = await writeProject(page);
  await expect(page).toHaveURL(app + "/me/reflection");
  expect(await saved(page, name)).toMatchObject({ birthDate: born(16) });

  // The profile page saves everything else, and no birth date.
  await page.goto("/profile");
  await page.getByRole("button", { name: /Edit/ }).first().click();
  const sent = page.waitForRequest((r) => r.method() === "PATCH" && r.url().includes("/rest/v1/profiles"));
  await page.getByRole("button", { name: "Save Changes" }).click();
  expect((await sent).postDataJSON()).not.toHaveProperty("date_of_birth");
  await expect(page.getByText("Profile updated successfully")).toBeVisible();
});

test("the ask says why, and what the phone number is for", async ({ page }) => {
  await existingSession(page, "returning");
  await writeProject(page);
  await expect(ask(page).getByText(/ไม่เกิน 18 ปี ต้องให้ผู้ปกครองอนุญาตก่อน/)).toBeVisible();
  await ask(page).getByLabel(/วันเกิด/).and(page.locator("input")).fill(born(1));
  await expect(ask(page).getByText(/สลับปี พ.ศ. กับ ค.ศ./)).toBeVisible();
  await ask(page).getByLabel(/วันเกิด/).and(page.locator("input")).fill(born(16));
  await expect(ask(page).getByText(/เฉพาะเรื่องความปลอดภัย/)).toBeVisible();
});

test("someone with a birth date on record is never asked", async ({ page }) => {
  await existingSession(page, "complete");
  const name = await writeProject(page);
  await expect(page).toHaveURL(app + "/me/reflection");
  expect(await saved(page, name)).not.toBeNull();
});

test("API routes answer 403 until the person has answered", async ({ page }) => {
  await existingSession(page, "returning");
  const routes = ["pathlab/ai-chat/x", "map/assessments/x/ai-chat", "upload", "upload/avatar", "upload/documents", "direction/enqueue", "education/roadmap/generate"];
  const codes = async () =>
    Promise.all(
      routes.map(async (route) => {
        const response = await page.request.post(app + "/api/" + route, { data: { message: "hi" } });
        return [response.status(), (await response.json().catch(() => ({}))).code];
      })
    );
  expect(await codes()).toEqual(routes.map(() => [403, "consent_required"]));
  const response = await page.request.post(app + "/api/consent", { data: { dateOfBirth: born(25) } });
  expect(response.status()).toBe(200);
  for (const [, code] of await codes()) expect(code).not.toBe("consent_required");
});

test("an upload asks, then carries on", async ({ page }) => {
  await existingSession(page, "returning");
  await page.goto("/profile");
  const statuses: number[] = [];
  page.on("response", (response) => {
    if (response.url() === app + "/api/upload/avatar") statuses.push(response.status());
  });
  await page.locator('input[type="file"]').first().setInputFiles({
    name: "fixture.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgo=", "base64"),
  });
  await ask(page).getByLabel(/วันเกิด/).and(page.locator("input")).fill(born(25));
  await answer(page);
  await expect.poll(() => statuses.length).toBe(2);
  expect(statuses[0]).toBe(403);
  expect(statuses[1]).not.toBe(403);
});
