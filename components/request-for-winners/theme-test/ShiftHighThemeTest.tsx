import type { CSSProperties } from "react";

import { highAnuphan } from "@/components/shift/high/fonts";

import { RfwPaySheet } from "../RfwPaySheet";
import { RfwTracker } from "../RfwTracker";

import { Rocket } from "./Rocket";
import { SceneBackdrop } from "./SceneBackdrop";
import { ShiftHighDetails } from "./ShiftHighDetails";
import { VARIANTS, type Variant } from "./variants";
import styles from "./theme.module.css";

/** Speed lines in the rocket's frame: how far off the flight line, how long, how fast, how faint. */
const STREAKS = [
  { off: "-15vmin", len: "26vmin", dur: "2.3s", delay: "-0.3s", alpha: 0.32 },
  { off: "-10.5vmin", len: "16vmin", dur: "1.7s", delay: "-1.1s", alpha: 0.4 },
  { off: "-6.5vmin", len: "34vmin", dur: "2.8s", delay: "-2s", alpha: 0.28 },
  { off: "-3.2vmin", len: "12vmin", dur: "1.4s", delay: "-0.7s", alpha: 0.45 },
  { off: "4.5vmin", len: "20vmin", dur: "1.9s", delay: "-1.5s", alpha: 0.4 },
] as const;

/**
 * The look shared by two pages, /request-for-winners and /shift-high (see ./variants.ts), after Angpao's mockup and sketch (2026-12-16):
 * a rocket climbing to the upper right over the edge of a red planet, its exhaust a white beam that
 * opens into one soft rainbow, the name in Instrument Serif and every other line in Anuphan.
 * Scrolling moves the camera down and left along the planet's edge (SceneBackdrop) and out into
 * open space, past the details (ShiftHighDetails).
 * Everything that moves stops for readers who ask for less motion.
 */
export function ShiftHighThemeTest({ variant }: { variant: Variant }) {
  const { wordmark, cta } = VARIANTS[variant];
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
                <div className={styles.wisps} />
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
                {/* the exhaust as light through a prism: white at the engines, one soft rainbow as it spreads */}
                <div className={styles.beamWrap}>
                  <span className={`${styles.beam} ${styles.beamGlow}`} />
                  <span className={styles.beam} />
                  <span className={styles.beamRays} />
                  <span className={styles.beamHot} />
                  <span className={styles.dust} />
                  <span className={styles.beamCore} />
                  <span className={styles.flare} />
                </div>
                <Rocket />
              </div>
            </div>
          </div>
          <h1>
            <span className={`${styles.wordmark} ${wordmark.length > 1 ? styles.wordmarkLong : ""}`}>
              {wordmark.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </span>
            <span className={styles.tagline}>ส่งต่อ project สู่การใช้งานจริง</span>
          </h1>

          <a
            href={cta.href}
            data-rfw-cta={cta.external ? "hero_line" : "hero"}
            className={styles.mainButton}
            {...(cta.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {cta.label} <span aria-hidden="true">→</span>
          </a>
        </div>
      </section>

      <ShiftHighDetails variant={variant} />
      {/* The paid page opens the pay form; the winners' page opens its free form. */}
      {variant === "high" ? <RfwPaySheet openOnHash /> : <RfwPaySheet winners />}
    </main>
  );
}
