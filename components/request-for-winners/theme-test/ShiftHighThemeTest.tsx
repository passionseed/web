import type { CSSProperties } from "react";

import { highAnuphan } from "@/components/shift/high/fonts";

import { RfwPaySheet } from "../RfwPaySheet";
import { RfwTracker } from "../RfwTracker";

import { SceneBackdrop } from "./SceneBackdrop";
import { ShiftHighDetails } from "./ShiftHighDetails";
import { VARIANTS, type Variant } from "./variants";
import styles from "./theme.module.css";

const BODY = "M236 40 C 212 33.5, 182 29.6, 150 29 L 60 29.5 L 48 32.5 L 48 47.5 L 60 50.5 L 150 51 C 182 50.4, 212 46.5, 236 40 Z";
const FAR_FIN = "M94 29.4 L60 8.5 L46 9.5 L56 29.6 Z";
const NEAR_FIN = "M102 50.8 L60 76.5 L42 75 L54 50.5 Z";
const STRAKE = "M172 50.1 L160 57.5 L151 57.5 L157 50.8 Z";

/**
 * The rocket in side view, nose to the right: a dark, slim craft lit like the jet in the mockup.
 * Sky light rims the top, two engines paint the tail red, and the plumes are blurred light, not shapes.
 */
function Rocket() {
  return (
    <svg className={styles.rocket} viewBox="-30 0 280 80" aria-hidden="true">
      <defs>
        <linearGradient id="shr-body" gradientUnits="userSpaceOnUse" x1="0" y1="29" x2="0" y2="51">
          <stop offset="0" stopColor="#2b3f92" />
          <stop offset="0.22" stopColor="#121a52" />
          <stop offset="0.55" stopColor="#090d2c" />
          <stop offset="1" stopColor="#03040f" />
        </linearGradient>
        <linearGradient id="shr-nose" gradientUnits="userSpaceOnUse" x1="0" y1="33" x2="0" y2="47">
          <stop offset="0" stopColor="#7f97e6" />
          <stop offset="0.3" stopColor="#27357c" />
          <stop offset="0.7" stopColor="#0c1238" />
          <stop offset="1" stopColor="#04050f" />
        </linearGradient>
        <linearGradient id="shr-fin" gradientUnits="userSpaceOnUse" x1="100" y1="50" x2="46" y2="76">
          <stop offset="0" stopColor="#16205c" />
          <stop offset="0.5" stopColor="#0a0e30" />
          <stop offset="1" stopColor="#04050f" />
        </linearGradient>
        <linearGradient id="shr-glass" gradientUnits="userSpaceOnUse" x1="150" y1="30" x2="186" y2="36">
          <stop offset="0" stopColor="#a9c2ff" />
          <stop offset="0.45" stopColor="#4d74f5" />
          <stop offset="1" stopColor="#10236e" />
        </linearGradient>
        <linearGradient id="shr-bell" gradientUnits="userSpaceOnUse" x1="50" y1="0" x2="40" y2="0">
          <stop offset="0" stopColor="#0a0d26" />
          <stop offset="0.7" stopColor="#2a1430" />
          <stop offset="1" stopColor="#8a1d3c" />
        </linearGradient>
        {/* what the engines light up */}
        <radialGradient id="shr-heat" gradientUnits="userSpaceOnUse" cx="40" cy="43" r="66">
          <stop offset="0" stopColor="#ff5a6e" stopOpacity="1" />
          <stop offset="0.22" stopColor="#ff2348" stopOpacity="0.7" />
          <stop offset="0.5" stopColor="#d80f3e" stopOpacity="0.22" />
          <stop offset="1" stopColor="#c00a3a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="shr-plume" gradientUnits="userSpaceOnUse" x1="44" y1="0" x2="-28" y2="0">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#ffe1ee" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffd0e6" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="shr-vapor" gradientUnits="userSpaceOnUse" x1="46" y1="0" x2="0" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="shr-vapor2" gradientUnits="userSpaceOnUse" x1="151" y1="0" x2="112" y2="0">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <filter id="shr-blur3" x="-50%" y="-150%" width="200%" height="400%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
        <filter id="shr-blur1" x="-50%" y="-150%" width="200%" height="400%">
          <feGaussianBlur stdDeviation="1.1" />
        </filter>
        <filter id="shr-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="0.6" />
        </filter>
        <filter id="shr-glow" x="-300%" y="-300%" width="700%" height="700%">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
        <clipPath id="shr-clip">
          <path d={BODY} />
        </clipPath>
        <clipPath id="shr-clip-near">
          <path d={NEAR_FIN} />
        </clipPath>
        <clipPath id="shr-clip-far">
          <path d={FAR_FIN} />
        </clipPath>
      </defs>

      {/* plumes: one white haze, then a flame and a white-hot core for each engine */}
      <g className={styles.plume}>
        <path d="M46 29 C 22 27, 0 35, -28 40 C 0 45, 22 53, 46 51 Z" fill="url(#shr-plume)" filter="url(#shr-blur3)" />
        <path d="M44 32.4 C 30 32.4, 14 34.8, -2 36 C 14 37.2, 30 39, 44 38.9 Z" fill="#ffe9f1" filter="url(#shr-blur1)" />
        <path d="M44 41.1 C 30 41, 14 42.8, -2 44 C 14 45.2, 30 47.6, 44 47.6 Z" fill="#ffe9f1" filter="url(#shr-blur1)" />
        <path d="M44 34.2 C 36 34.2, 28 35.2, 19 35.8 C 28 36.4, 36 37.3, 44 37.3 Z" fill="#fff3f5" filter="url(#shr-soft)" />
        <path d="M44 42.8 C 36 42.8, 28 43.6, 19 44.2 C 28 44.8, 36 45.8, 44 45.8 Z" fill="#fff3f5" filter="url(#shr-soft)" />
        {/* shock diamonds */}
        <g fill="#ffffff" opacity="0.75" filter="url(#shr-soft)">
          <ellipse cx="31" cy="35.8" rx="2.2" ry="1" />
          <ellipse cx="23" cy="35.8" rx="1.6" ry="0.8" />
          <ellipse cx="31" cy="44.2" rx="2.2" ry="1" />
          <ellipse cx="23" cy="44.2" rx="1.6" ry="0.8" />
        </g>
      </g>

      {/* vapour off the far fin tip */}
      <path d="M46 9.3 L2 8.4" stroke="url(#shr-vapor)" strokeWidth="1.5" strokeLinecap="round" filter="url(#shr-soft)" />

      {/* far fin, in shadow, its root caught by the engine light */}
      <path d={FAR_FIN} fill="#060920" />
      <g clipPath="url(#shr-clip-far)">
        <rect x="40" y="6" width="60" height="26" fill="url(#shr-heat)" opacity="0.4" />
        <path d="M94 29.4 L60 8.5" stroke="#6f8cf0" strokeWidth="1.2" opacity="0.5" filter="url(#shr-soft)" />
        <path d="M66 12.2 L59 29.5 M74.5 17.5 L70 29.5" stroke="#02030c" strokeWidth="0.6" opacity="0.7" />
      </g>
      {/* strobe on the far fin tip */}
      <g className={styles.strobe}>
        <circle cx="47.5" cy="9.4" r="3.2" fill="#ffffff" opacity="0.8" filter="url(#shr-glow)" />
        <circle cx="47.5" cy="9.4" r="1.1" fill="#ffffff" />
      </g>

      {/* twin engine bells */}
      <path d="M50 31.8 L40 30.8 L40 39.4 L50 38.8 Z" fill="url(#shr-bell)" />
      <path d="M50 41.2 L40 40.6 L40 49.2 L50 48.2 Z" fill="url(#shr-bell)" />
      <path d="M50 31.8 L40 30.8 M50 41.2 L40 40.6" stroke="#6f8cf0" strokeWidth="0.5" opacity="0.5" />
      <path d="M46.5 31.4 V39 M43.2 31.1 V39.2 M46.5 40.9 V48.6 M43.2 40.8 V48.9" stroke="#02030c" strokeWidth="0.5" opacity="0.6" />
      <ellipse cx="40.2" cy="35.1" rx="1.5" ry="4" fill="#ffd7df" filter="url(#shr-soft)" />
      <ellipse cx="40.2" cy="44.9" rx="1.5" ry="4" fill="#ffd7df" filter="url(#shr-soft)" />

      {/* aerial */}
      <path d="M141 29.4 L133 23.6" stroke="#0b1136" strokeWidth="0.9" strokeLinecap="round" />
      <circle cx="133" cy="23.6" r="0.8" fill="#9fb4ff" />

      {/* body */}
      <path d={BODY} fill="url(#shr-body)" />
      <g clipPath="url(#shr-clip)">
        {/* nose cone in lighter metal, behind a red and white band */}
        <rect x="200" y="28" width="40" height="24" fill="url(#shr-nose)" />
        <rect x="197" y="28" width="3" height="24" fill="#ff2348" />
        <rect x="195" y="28" width="1" height="24" fill="#e9eeff" opacity="0.85" />
        {/* sky light along the top, band light along the belly */}
        <path d="M236 40 C 212 33.5, 182 29.6, 150 29 L 60 29.5" fill="none" stroke="#8fa9ff" strokeWidth="2.6" opacity="0.7" filter="url(#shr-soft)" />
        <path d="M236 40 C 212 46.5, 182 50.4, 150 51 L 60 50.5" fill="none" stroke="#d3daf5" strokeWidth="1.6" opacity="0.3" filter="url(#shr-soft)" />
        {/* panel seams, each with a lit edge */}
        <path d="M72 28 V52 M92 28 V52 M128 28 V52 M146 28 V52" stroke="#02030c" strokeWidth="0.7" opacity="0.6" />
        <path d="M73 28 V37 M93 28 V37 M129 28 V37 M147 28 V37" stroke="#6f8cf0" strokeWidth="0.5" opacity="0.35" />
        <path d="M60 45.4 H196" stroke="#02030c" strokeWidth="0.5" opacity="0.5" />
        {/* heat tiles along the belly */}
        <path d="M134 45.4 V52 M140 45.4 V52 M152 45.4 V52 M158 45.4 V52 M164 45.4 V52 M170 45.4 V52 M176 45.4 V52 M182 45.4 V52 M188 45.4 V52" stroke="#000" strokeWidth="0.45" opacity="0.45" />
        {/* hatch */}
        <rect x="76" y="32.4" width="11" height="4.6" rx="0.8" fill="none" stroke="#02030c" strokeWidth="0.5" opacity="0.6" />
        <circle cx="85" cy="34.7" r="0.5" fill="#6f8cf0" opacity="0.6" />
        {/* engine light climbing the tail */}
        <rect x="30" y="20" width="140" height="40" fill="url(#shr-heat)" />
      </g>

      {/* a row of lit ports */}
      <g fill="#9db8ff">
        <rect x="100" y="34.4" width="3.4" height="2.1" rx="1" />
        <rect x="106.2" y="34.4" width="3.4" height="2.1" rx="1" />
        <rect x="112.4" y="34.4" width="3.4" height="2.1" rx="1" />
        <rect x="118.6" y="34.4" width="3.4" height="2.1" rx="1" />
      </g>
      {/* the name on the hull */}
      <text x="131.5" y="44" fontSize="4.6" fontWeight="600" letterSpacing="0.9" fill="#c9d4ff" opacity="0.8" style={{ fontFamily: "var(--font-high-anuphan), sans-serif" }}>
        SHIFT
      </text>

      {/* cockpit glass, its frame and its glint */}
      <path d="M150 29.6 C 162 29.8, 176 31.6, 188 35 C 176 35.4, 160 35, 150 34.2 Z" fill="url(#shr-glass)" />
      <path d="M163 30.2 L164.5 35.1 M175 31.6 L175.6 35.3" stroke="#0a1136" strokeWidth="0.7" />
      <path d="M154 30.6 C 163 30.8, 172 31.9, 180 33.6 C 172 33.2, 163 32.5, 154 32.2 Z" fill="#f4f7ff" opacity="0.85" />
      <path d="M204 36 C 212 37, 220 38.2, 228 39.4" fill="none" stroke="#e6ecff" strokeWidth="0.8" strokeLinecap="round" opacity="0.7" />
      {/* nose probe */}
      <path d="M235 40 H248" stroke="#c9d6ff" strokeWidth="0.7" strokeLinecap="round" opacity="0.85" />

      {/* side fin, seen edge on */}
      <path d="M46 39 L94 38.5 L106 40 L94 41.5 L46 41 Z" fill="#04050f" />
      <path d="M46 39 L94 38.5 L106 40" fill="none" stroke="#7a94ee" strokeWidth="0.6" opacity="0.5" />
      <path d="M46 39 L94 38.5 L106 40 L94 41.5 L46 41 Z" fill="url(#shr-heat)" opacity="0.8" />

      {/* vapour off the strake */}
      <path d="M151 57.6 L112 58.6" stroke="url(#shr-vapor2)" strokeWidth="0.9" strokeLinecap="round" filter="url(#shr-soft)" />

      {/* near fin: red tip band, flap seam, lit leading edge */}
      <path d={NEAR_FIN} fill="url(#shr-fin)" />
      <g clipPath="url(#shr-clip-near)">
        <rect x="30" y="44" width="80" height="36" fill="url(#shr-heat)" opacity="0.75" />
        <path d="M70.1 70.3 L65.9 72.9 L43.4 71.9 L44.7 69.4 Z" fill="#ff2348" opacity="0.9" />
        <path d="M63 51 L52.5 75.6 M84 51 L78 64.5" stroke="#02030c" strokeWidth="0.6" opacity="0.7" />
        <path d="M102 50.8 L60 76.5" stroke="#9fb4ff" strokeWidth="1.6" opacity="0.6" filter="url(#shr-soft)" />
      </g>
      {/* red light on the near fin tip */}
      <circle cx="59.5" cy="76.2" r="3" fill="#ff3b5c" opacity="0.8" filter="url(#shr-glow)" />
      <circle cx="59.5" cy="76.2" r="1" fill="#ffd7df" />

      <path d={STRAKE} fill="#070a24" />
      <path d="M172 50.1 L160 57.5" stroke="#9fb4ff" strokeWidth="0.7" opacity="0.45" />
    </svg>
  );
}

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
