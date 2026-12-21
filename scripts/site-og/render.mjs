/**
 * Renders the share (Open Graph) images for the pages in the site look, in the
 * SHIFT High night: stars, the wordmark, the page's own headline from its
 * content file, and its one object (home: the certificate pile; SHIFT High:
 * the rocket). Committed as PNGs so the build never fetches fonts.
 *
 *   node scripts/site-og/render.mjs
 *
 * Needs Playwright's Chromium and the network (Google Fonts). Copy changes go
 * in og.html, from the page's real copy only.
 */
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const OUT = { home: "app/opengraph-image.png", about: "app/about/opengraph-image.png", "shift-high": "app/shift-high/opengraph-image.png" };

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [kind, out] of Object.entries(OUT)) {
  const url = `file://${path.join(here, "og.html")}?k=${kind}&pub=${encodeURIComponent(path.join(root, "public"))}`;
  await page.goto(url, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(root, out) });
  console.log("wrote", out);
}
await browser.close();
