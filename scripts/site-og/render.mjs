/**
 * Draws the share (Open Graph) images for the pages in the site look. Home and
 * /about are the film with dark frames: lib/og/film lays the Demo Day photos in
 * when asked, so no student's photo is ever committed, and sends the -plain
 * ones when it can't. SHIFT is its three
 * student apps. SHIFT High's is its own first screen (the rocket over the
 * planet, Big: "i like the old shift high"), shot from a running site with the
 * header, offer and buttons hidden. Committed as PNGs so the build never
 * fetches fonts.
 *
 *   node scripts/site-og/render.mjs            # SHIFT High from staging
 *   node scripts/site-og/render.mjs --drawn    # leave SHIFT High as it is
 *   BASE_URL=http://localhost:3000 node scripts/site-og/render.mjs
 *
 * Needs Playwright's Chromium and the network (Google Fonts). Copy changes go
 * in og.html, from the page's real copy only.
 */
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const OUT = { home: "lib/og/film/home.png", "home-plain": "lib/og/film/home-plain.png", about: "lib/og/film/about.png", "about-plain": "lib/og/film/about-plain.png", shift: "app/shift/opengraph-image.png" };
const BASE_URL = process.env.BASE_URL ?? "https://staging.passionseed.org";

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [kind, out] of Object.entries(OUT)) {
  const url = `file://${path.join(here, "og.html")}?k=${kind}&pub=${encodeURIComponent(path.join(root, "public"))}`;
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(root, out) });
  console.log("wrote", out);
}

if (process.argv.includes("--drawn")) {
  await browser.close();
  process.exit();
}

await page.goto(`${BASE_URL}/shift-high`, { waitUntil: "networkidle" });
await page.addStyleTag({
  content: `[data-site-header], [class*="StickyPay"], [class*="heroFacts"], [class*="ways"] { display: none !important; }`,
});
await page.waitForTimeout(3200); // the rocket flies in
await page.screenshot({ path: path.join(root, "app/shift-high/opengraph-image.png") });
console.log("wrote app/shift-high/opengraph-image.png");
await browser.close();
