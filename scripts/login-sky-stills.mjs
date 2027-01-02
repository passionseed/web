/**
 * Makes the still pictures of the /login planet from the real one.
 *
 *   node scripts/login-sky-stills.mjs http://localhost:3596
 *
 * Needs a running site (`pnpm build && pnpm exec next start -p 3596`) and a
 * machine with a graphics chip, because /login only draws the planet on one.
 * Run it again after changing LOGIN_GLOBE in components/auth/LoginSky.tsx.
 */
import { chromium } from "playwright";
import sharp from "sharp";

const site = process.argv[2] ?? "http://localhost:3596";
// Phones and wide screens frame the planet differently (ShiftGlobe's 1.05 cut).
const SHOTS = [
  { file: "public/login/planet-tall", width: 1000, height: 1250 },
  { file: "public/login/planet-wide", width: 1760, height: 900 },
];
// The canvas draws at most 1.25 pixels per point (LOGIN_GLOBE.maxDpr).
const SCALE = 1.25;

/**
 * The planet as light on nothing. Its glow only adds light, which a
 * transparent screenshot cuts off, so work it out from one shot on black and
 * one on white: what white does not show through is how solid each point is.
 */
async function lift(onBlack, onWhite) {
  const { data: black, info } = await sharp(onBlack).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const white = await sharp(onWhite).removeAlpha().raw().toBuffer();
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let from = 0, to = 0; from < black.length; from += 3, to += 4) {
    const rgb = [black[from], black[from + 1], black[from + 2]];
    const solid = Math.max(...rgb, 255 - Math.min(...rgb.map((value, i) => white[from + i] - value)));
    rgb.forEach((value, i) => (out[to + i] = solid ? Math.round((value / solid) * 255) : 0));
    out[to + 3] = solid;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

const browser = await chromium.launch({ args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"] });
try {
  for (const { file, width, height } of SHOTS) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: SCALE });
    // The page must think motion is fine to start the planet, and the planet
    // must think it is not, to hold its opening frame.
    await page.addInitScript(() => {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (query) =>
        query.includes("prefers-reduced-motion")
          ? { matches: Boolean(window.__holdStill), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }
          : real(query);
    });
    await page.goto(`${site}/login`, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    await page.evaluate(() => void (window.__holdStill = true));
    await page.waitForSelector('[data-globe="live"] canvas', { timeout: 60_000 });
    await page.waitForTimeout(2500);
    // Only the canvas, so the page's own stars show through the picture.
    await page.addStyleTag({
      content: `*, *::before, *::after { visibility: hidden !important; background: none !important; }
        canvas { visibility: visible !important; }
        html { visibility: visible !important; background: var(--backdrop) !important; }`,
    });
    const shoot = async (backdrop) => {
      await page.evaluate((value) => document.documentElement.style.setProperty("--backdrop", value), backdrop);
      await page.waitForTimeout(500);
      return page.screenshot();
    };
    const planet = sharp(await lift(await shoot("#000"), await shoot("#fff")));
    const { size } = await planet.clone().avif({ quality: 50, effort: 7 }).toFile(`${file}.avif`);
    const { size: older } = await planet.clone().webp({ quality: 50, alphaQuality: 60, effort: 6 }).toFile(`${file}.webp`);
    console.log(file, `avif ${(size / 1024).toFixed(1)} KB, webp ${(older / 1024).toFixed(1)} KB`);
    await page.close();
  }
} finally {
  await browser.close();
}
