import type { CSSProperties } from "react";

import { highAnuphan } from "@/components/shift/high/fonts";
import { staticFile } from "@/lib/media/static-file";

import { RFW, priceLine, startsLineTh } from "../facts";
import { RfwPaySheet } from "../RfwPaySheet";
import { RfwTracker } from "../RfwTracker";

import { MyTeamLink } from "./MyTeamLink";
import { SceneBackdrop } from "./SceneBackdrop";
import { ShiftHighDetails } from "./ShiftHighDetails";
import { COPY } from "./copy";
import { StickyPay } from "./StickyPay";
import { WaysIn } from "./Winners";
import styles from "./theme.module.css";

const SCENE = staticFile("/shift-high/scene");

/**
 * The rocket in side view, nose to the right, drawn once as images (public/shift-high/scene, made by
 * scripts/shift-high-scene/render.mjs): the hull, the plume behind it and the strobe on
 * the far fin. They are separate so the plume can flicker and the strobe blink by transform and opacity
 * alone, which phones run off the main thread, with no blur or SVG filter redrawn on any frame.
 */
function Rocket() {
  return (
    <span className={styles.rocket} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- a fixed decorative layer, no resizing needed */}
      <img className={styles.plume} src={`${SCENE}/rocket-plume.webp`} alt="" decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.hull} src={`${SCENE}/rocket-body.webp`} alt="" decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className={styles.strobe} src={`${SCENE}/rocket-strobe.webp`} alt="" decoding="async" />
    </span>
  );
}

/**
 * The offer in one glance under the name: price and length (the same words as the page's description),
 * then the start days. All from facts.ts; a fact that is still unknown leaves its part out.
 */
function HeroFacts() {
  const price = priceLine(RFW.priceBaht);
  const starts = startsLineTh();
  if (!price && !starts) return null;
  return (
    <p className={styles.heroFacts}>
      {price && (
        <span>
          <strong>{price}</strong> ตลอด {RFW.weeks} สัปดาห์
        </span>
      )}
      {starts && <span>เริ่ม {starts}</span>}
    </p>
  );
}

/** Haze in the atmosphere: height in its box, size, colour, and timing, at about 54vmin a second. */
const WISPS = [
  { y: "62%", w: "52vmin", h: "3vmin", c: "rgba(255, 255, 255, 0.5)", dur: "2.9s", delay: "-0.6s" },
  { y: "34%", w: "72vmin", h: "2.2vmin", c: "rgba(214, 226, 255, 0.4)", dur: "3.3s", delay: "-2.4s" },
  { y: "80%", w: "32vmin", h: "1.8vmin", c: "rgba(255, 255, 255, 0.5)", dur: "2.5s", delay: "-1.5s" },
] as const;

/** Speed lines in the rocket's frame: how far off the flight line, how long, how fast, how faint. */
const STREAKS = [
  { off: "-15vmin", len: "26vmin", dur: "2.3s", delay: "-0.3s", alpha: 0.32 },
  { off: "-10.5vmin", len: "16vmin", dur: "1.7s", delay: "-1.1s", alpha: 0.4 },
  { off: "-6.5vmin", len: "34vmin", dur: "2.8s", delay: "-2s", alpha: 0.28 },
  { off: "-3.2vmin", len: "12vmin", dur: "1.4s", delay: "-0.7s", alpha: 0.45 },
  { off: "4.5vmin", len: "20vmin", dur: "1.9s", delay: "-1.5s", alpha: 0.4 },
] as const;

/**
 * One page for SHIFT High and Request for Winners, which are the same program (Big, 2026-12-07 and
 * 2026-12-18): /shift-high and /request-for-winners both show it, and `winnersFirst` only moves the
 * winners' way in to the front. The look, after Angpao's mockup and sketch (2026-12-16):
 * a rocket climbing to the upper right over the edge of a red planet, its exhaust a white beam that
 * opens into one soft rainbow, the name in Instrument Serif and every other line in Anuphan.
 * Scrolling moves the camera down and left along the planet's edge (SceneBackdrop) and out into
 * open space, past the details (ShiftHighDetails).
 * Everything that moves stops for readers who ask for less motion.
 */
export function ShiftHighThemeTest({ winnersFirst = false }: { winnersFirst?: boolean }) {
  return (
    <main className={`${highAnuphan.variable} ${styles.page}`}>
      {/* Both pages count as the funnel's "info" page; the button names tell them apart. */}
      <RfwTracker page="info" />
      <div className={styles.stars} aria-hidden="true" />
      <SceneBackdrop />
      <div className={styles.light} aria-hidden="true" />
      <div className={styles.grain} aria-hidden="true" />

      <section className={styles.hero}>
        <div className={styles.copy}>
          {/* Hangs off the bottom of the copy, so the rocket and the planet always sit below the words. */}
          <div className={styles.anchor} data-scene-anchor="" aria-hidden="true">
            <div className={styles.sky}>
              {/* haze sliding back through the atmosphere */}
              <div className={styles.wispBox}>
                {WISPS.map((w) => (
                  <span
                    key={w.y}
                    className={styles.wisp}
                    style={{ "--y": w.y, "--w": w.w, "--h": w.h, "--c": w.c, "--dur": w.dur, "--delay": w.delay } as CSSProperties}
                  />
                ))}
              </div>
              <div className={styles.speed}>
                {STREAKS.map((s) => (
                  <span
                    key={s.off}
                    className={styles.streak}
                    style={{ "--off": s.off, "--len": s.len, "--dur": s.dur, "--delay": s.delay, "--alpha": s.alpha } as CSSProperties}
                  />
                ))}
              </div>
              <div className={styles.flight}>
                {/* the exhaust as light through a prism: white at the engines, one soft rainbow as it spreads, glitter in it */}
                <div className={styles.beamWrap}>
                  <picture>
                    <source media="(orientation: landscape)" srcSet={`${SCENE}/beam-wide.webp`} />
                    <img className={styles.beamImg} src={`${SCENE}/beam-tall.webp`} alt="" decoding="async" />
                  </picture>
                </div>
                <Rocket />
              </div>
            </div>
          </div>
          <h1>
            <span className={styles.wordmark} lang="en">
              <span>Shift[High]</span>
            </span>
            <span className={styles.tagline}>{COPY.tagline}</span>
          </h1>
          <HeroFacts />
          {/* Already in a team: straight to the team page. */}
          <MyTeamLink />
          {/* Three ways in: paid, free for winners and finalists, and SHIFT for no project yet. */}
          <WaysIn at="hero" winnersFirst={winnersFirst} />
        </div>
      </section>

      {/* Past the first screen the planet dims to near-black, so the cards sit on a calm ground. */}
      <div className={styles.below}>
        <ShiftHighDetails winnersFirst={winnersFirst} />
      </div>
      <StickyPay winnersFirst={winnersFirst} />
      {/* #pay opens the paid form, #apply the winners' free one, #talk a question to the team. */}
      <RfwPaySheet openOnHash />
    </main>
  );
}
