// Draws the two card pictures from the scene's own images, two layers each, so the rocket can move
// against the planet as the page scrolls (Big, 2026-12-18):
//   card-<kind>-bg.webp   the sky, stars and planet, the card's size
//   card-<kind>-fly.webp  the beam and the rocket on a transparent sheet PAD wider on every side
// Small images, so scrolling never has to decode the 3,882px beam just for a card.
// usage: node scripts/shift-high-scene/cards.mjs   Needs cwebp (brew install webp).
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const here = path.dirname(new URL(import.meta.url).pathname);
const scene = path.resolve(here, "../../public/shift-high/scene");
const tmp = fs.mkdtempSync("/tmp/shift-high-cards-");

// Positions in cqw of the card's width. The planet image is the left half of the disc, turned 90deg
// about the disc's centre (px, py) so its rim rises from the bottom. The beam keeps the hero's
// geometry in u units: a 173 by 30 box plus 3.333 of glow each side, ending at the engine point.
const CARDS = {
  "card-cruise": { r: 80, px: 80, py: 96, ax: 42, ay: 22, tilt: -14, size: 36, u: 0.6 },
  "card-launch": { r: 60, px: 10, py: 84, ax: 60, ay: 30, tilt: -26, size: 34, u: 1 },
};
const W = 1120; // pixels: twice the widest the card shows it
const H = Math.round((W * 7) / 16);
const PAD = Math.round(W * 0.2); // room for the fly layer to slide (SceneArt's --pad: 20%)

const css = `
html,body{margin:0;background:transparent}
body{padding:${PAD}px}
.fly .s{background:none;overflow:visible}.fly .p{display:none}
.bg .f{display:none}
.s{position:relative;container-type:inline-size;width:${W}px;height:${H}px;overflow:hidden;
  background:url(file://${scene}/stars.webp) 0 0/60cqw,radial-gradient(120% 90% at 30% 10%,#1b2a8f 0%,#0a1250 55%,#050a2e 100%)}
.p{position:absolute;left:calc(var(--px) - var(--r));top:calc(var(--py) - var(--r));width:var(--r);height:calc(var(--r)*2);transform-origin:100% 50%;transform:rotate(90deg)}
.f{position:absolute;left:var(--ax);top:var(--ay);width:0;height:0;transform:rotate(var(--tilt))}
.b{--g:calc(var(--u)*3.333);position:absolute;right:calc(var(--u)*-3 - var(--g));top:calc(var(--u)*-15 - var(--g));width:calc(var(--u)*173 + var(--g)*2);height:calc(var(--u)*30 + var(--g)*2)}
.r{position:absolute;left:calc(var(--size)*-0.25);top:0;width:var(--size);aspect-ratio:280/80;transform:translateY(-50%)}
.r img{position:absolute}
.h{inset:0;width:100%;height:100%}
.pl{left:0;top:25%;width:calc(100%*90/280);height:50%}
.st{left:calc(100%*68/280);top:0;width:calc(100%*20/280);height:25%}`;

const browser = await chromium.launch();
for (const [name, c] of Object.entries(CARDS)) {
  const vars = `--r:${c.r}cqw;--px:${c.px}cqw;--py:${c.py}cqw;--ax:${c.ax}cqw;--ay:${c.ay}cqw;--tilt:${c.tilt}deg;--size:${c.size}cqw;--u:${c.u}cqw`;
  for (const layer of ["bg", "fly"]) {
    const page = await browser.newPage({ viewport: { width: W + 2 * PAD, height: H + 2 * PAD } });
    const html = `${tmp}/${name}-${layer}.html`; // a file page, so it may load the file:// images
    fs.writeFileSync(html, `<style>${css}</style><body class="${layer}"><div class="s" style="${vars}">
    <img class="p" src="file://${scene}/planet.webp">
    <div class="f"><img class="b" src="file://${scene}/beam-wide.webp"><span class="r">
      <img class="pl" src="file://${scene}/rocket-plume.webp"><img class="h" src="file://${scene}/rocket-body.webp"><img class="st" src="file://${scene}/rocket-strobe.webp">
    </span></div></div></body>`);
    await page.goto(`file://${html}`);
    await page.evaluate(() => Promise.all([...document.images].filter((i) => i.offsetParent).map((i) => i.decode())));
    const png = `${tmp}/${name}-${layer}.png`;
    const clip = layer === "bg" ? { x: PAD, y: PAD, width: W, height: H } : { x: 0, y: 0, width: W + 2 * PAD, height: H + 2 * PAD };
    await page.screenshot({ path: png, clip, omitBackground: layer === "fly" });
    execFileSync("cwebp", ["-quiet", "-q", "82", "-alpha_q", "90", "-m", "6", png, "-o", `${scene}/${name}-${layer}.webp`]);
    await page.close();
  }
}
await browser.close();
fs.rmSync(tmp, { recursive: true });
