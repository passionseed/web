// Draws the Shift[High] rocket scene's images (public/shift-high/scene) from the sources in this folder.
// The page shows these images instead of drawing blurs, masks and filters live, which made scrolling stall.
// usage: node scripts/shift-high-scene/render.mjs <site, for the hull's font, e.g. http://localhost:3000>
// Needs cwebp (brew install webp).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const here = path.dirname(new URL(import.meta.url).pathname);
const out = path.join(here, "../../public/shift-high/scene");
const site = process.argv[2];
if (!site) throw Error("usage: node scripts/shift-high-scene/render.mjs <site url>");
const read = (name) => fs.readFileSync(path.join(here, name), "utf8");
const tmp = fs.mkdtempSync("/tmp/shift-high-scene-");
const webp = (name, png, q) => {
  execFileSync("cwebp", ["-quiet", "-q", String(q), "-alpha_q", "90", "-m", "6", png, "-o", `${out}/${name}.webp`]);
};
// Viewport units become fixed sizes, so one reference screen gives one image.
const fixUnits = (css) =>
  css.replace(/(-?\d*\.?\d+)vmax/g, "calc($1 * var(--vmax))").replace(/(-?\d*\.?\d+)vmin/g, "calc($1 * var(--vmin))");
const browser = await chromium.launch();

async function shoot(name, viewport, scale, html, q, clip) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: scale });
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${html}`);
  await page.waitForTimeout(300);
  const png = `${tmp}/${name}.png`;
  await page.screenshot({ path: png, omitBackground: true, clip });
  webp(name, png, q);
  await page.close();
}

// The beam: its box (173vmax by 30vmax) plus 48px of glow each side, for an upright phone and a wide screen.
const beamCss = fixUnits(read("beam.css")).replace(/animation[^;]*;/g, "");
for (const [name, w, h, scale] of [["beam-tall", 390, 844, 2], ["beam-wide", 1440, 900, 1.5]]) {
  const vmax = Math.max(w, h) / 100, vmin = Math.min(w, h) / 100, m = 48;
  const size = Math.min(290, Math.max(170, 31 * vmin));
  const bw = 173 * vmax + 2 * m, bh = 30 * vmax + 2 * m;
  await shoot(name, { width: Math.ceil(bw), height: Math.ceil(bh) }, scale, `<style>${beamCss}
    .root{--vmax:${vmax}px;--vmin:${vmin}px;--size:${size}px;position:absolute;left:${bw - m - 3 * vmax}px;top:${m + 15 * vmax}px}</style>
    <div class="root"><div class="beamWrap" style="right:0"><span class="beam beamGlow"></span><span class="beam"></span>
    <span class="beamRays"></span><span class="beamHot"></span><span class="dust"></span><span class="beamCore"></span><span class="flare"></span></div></div>`, 80);
}

// The planet: the left half of its gradient, the only half ever on screen, at 2 px per vmin. Phones use a
// 375vmin radius, wide screens 210vmin (--planet in theme.module.css); it clears 140vmin past the radius.
const planet = read("planet.css");
for (const [name, radius] of [["planet", 375], ["planet-wide", 210]]) {
  const half = (radius + 140) * 2;
  const gradient = planet.slice(planet.indexOf("radial-gradient("), planet.lastIndexOf(");") + 1)
    .replace("circle at var(--cx) var(--cy)", `circle at ${half}px ${half}px`).replace(/(-?\d*\.?\d+)vmin/g, "calc($1 * 2px)");
  await shoot(name, { width: half, height: 2 * half }, 1, `<div style="--r:${radius * 2}px;width:${half}px;height:${2 * half}px;background:${gradient}"></div>`, 88);
}

// Stars and grain tiles.
const tiles = read("tiles.css");
const layers = (from) => tiles.slice(tiles.indexOf("background-image:", tiles.indexOf(from)) + 17, tiles.indexOf(";\n", tiles.indexOf("background-image:", tiles.indexOf(from))));
await shoot("stars", { width: 420, height: 420 }, 2, `<style>div{width:420px;height:420px;background-image:${layers(".stars {")}}</style><div></div>`, 90);
await shoot("grain", { width: 256, height: 256 }, 1, `<style>div{width:256px;height:256px;background-image:${layers("@media (hover: none)")}}</style><div></div>`, 45);

// The rocket, on the live page for its font: hull, plume and strobe as three layers, 3 px per unit of its viewBox.
{
  const page = await browser.newPage({ viewport: { width: 1000, height: 400 }, deviceScaleFactor: 3 });
  await page.goto(`${site}/shift-high`, { waitUntil: "networkidle" });
  await page.evaluate((svg) => {
    const font = getComputedStyle(document.querySelector("main")).getPropertyValue("--font-high-anuphan");
    // The page's own copy of the rocket would share its gradient and clip ids, so it goes.
    document.querySelector("main")?.remove();
    const box = document.createElement("div");
    box.id = "solo";
    box.innerHTML = svg;
    box.firstElementChild.style.setProperty("--font-high-anuphan", font);
    document.body.append(box);
    // Inline, so it beats the site's layered !important page colour.
    for (const el of [document.documentElement, document.body]) {
      el.style.setProperty("transition", "none", "important");
      el.style.setProperty("background", "none", "important");
    }
  }, read("rocket.svg"));
  await page.addStyleTag({
    content: `html,body{background:none!important} body > :not(#solo){display:none!important}
      html::before,html::after,body::before,body::after{display:none!important}
      #solo svg{position:fixed;left:0;top:0;width:840px;height:240px}`,
  });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  for (const [name, hide, clip] of [
    ["rocket-body", "#solo .plume, #solo .strobe", { x: 0, y: 0, width: 840, height: 240 }],
    ["rocket-plume", "#solo svg > :not(.plume):not(defs)", { x: 0, y: 60, width: 270, height: 120 }],
    ["rocket-strobe", "#solo svg > :not(.strobe):not(defs)", { x: 204, y: 0, width: 60, height: 60 }],
  ]) {
    const style = await page.addStyleTag({ content: `${hide}{visibility:hidden!important}` });
    const png = `${tmp}/${name}.png`;
    await page.screenshot({ path: png, omitBackground: true, clip });
    webp(name, png, 88);
    await style.evaluate((el) => el.remove());
  }
  await page.close();
}
await browser.close();
fs.rmSync(tmp, { recursive: true });
console.log("wrote", fs.readdirSync(out).join(", "));
