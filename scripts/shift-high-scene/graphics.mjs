// Draws the page's two diagrams as images (public/shift-high/scene): the iceberg (iceberg.html) and the
// feedback loop, the rocket going round a rainbow orbit (orbit.html). They use the scene's own renders
// and light, so the page keeps one look, and blur and glow cost nothing while scrolling.
// usage: node scripts/shift-high-scene/graphics.mjs   Needs cwebp (brew install webp).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const here = path.dirname(new URL(import.meta.url).pathname);
const scene = path.resolve(here, "../../public/shift-high/scene");
const tmp = fs.mkdtempSync("/tmp/shift-high-graphics-");

// name, source, viewport, transparent background
const GRAPHICS = [
  ["iceberg", "iceberg.html", { width: 1000, height: 700 }, false],
  ["orbit", "orbit.html", { width: 700, height: 700 }, true],
];

const browser = await chromium.launch();
for (const [name, source, viewport, alpha] of GRAPHICS) {
  const html = `${tmp}/${source}`; // a file page, so it may load the file:// images
  fs.writeFileSync(html, fs.readFileSync(path.join(here, source), "utf8").replaceAll("file://SCENE", `file://${scene}`));
  const page = await browser.newPage({ viewport });
  await page.goto(`file://${html}`);
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
  await page.waitForTimeout(300);
  const png = `${tmp}/${name}.png`;
  await page.locator("#art").screenshot({ path: png, omitBackground: alpha });
  execFileSync("cwebp", ["-quiet", "-q", "82", "-alpha_q", "90", "-m", "6", png, "-o", `${scene}/${name}.webp`]);
  await page.close();
}
await browser.close();
fs.rmSync(tmp, { recursive: true });
