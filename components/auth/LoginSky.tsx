"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, type ReactNode } from "react";

import type { GlobeLook } from "@/components/shift/next/ShiftGlobe";
import { whenQuiet } from "@/lib/auth/loginSky";
import { staticFile } from "@/lib/media/static-file";

import styles from "./loginSky.module.css";

const ShiftGlobe = dynamic(() => import("@/components/shift/next/ShiftGlobe"), { ssr: false });

/**
 * The sign-in planet (Big preferred it, 2026-12-18), in the site's night,
 * facing Thailand: close enough to find Bangkok, far enough to stay a planet.
 * The stills in public/login are this exact view. After changing anything
 * here, make them again with scripts/login-sky-stills.mjs.
 */
const LOGIN_GLOBE: GlobeLook = {
  zoom: 1.35,
  tint: 0.55,
  // Still, so the canvas can stop drawing once Bangkok's rings have faded.
  drift: 0,
  settle: true,
  // The page has its own stars, and fewer pixels to draw on dense screens.
  stars: false,
  maxDpr: 1.25,
  // Quiet rings that stop soon after arriving, so the beacon marks Bangkok
  // without pulling the eye off the sign-in buttons.
  rings: 0.4,
  ringSeconds: 11,
  // Phones: Bangkok up in the sky, above the copy and the thumb-height buttons.
  phoneLift: 0.29,
  phoneZoom: 0.5,
  blink: false,
};

/** Where ShiftGlobe moves the planet beside the copy instead of above it. */
const WIDE = "(min-aspect-ratio: 105/100)";

/**
 * The night behind /login. Everyone gets a picture of the planet with the
 * first paint; signing in never waits for more. The living planet takes its
 * place only on a phone or computer that can spare it, once the page has been
 * quiet for a while, and the first tap anywhere sends it away for good.
 */
export function LoginSky({ children }: { children: ReactNode }) {
  const [globe, setGlobe] = useState<"off" | "starting" | "live">("off");
  const onReady = useCallback(() => setGlobe((now) => (now === "starting" ? "live" : now)), []);

  useEffect(() => whenQuiet({ start: () => setGlobe("starting"), stop: () => setGlobe("off") }), []);

  return (
    <div className={styles.sky}>
      <div className={styles.planet} data-globe={globe} aria-hidden="true">
        <picture>
          <source media={WIDE} type="image/avif" srcSet={staticFile("/login/planet-wide.avif")} width={2200} height={1125} />
          <source media={WIDE} srcSet={staticFile("/login/planet-wide.webp")} width={2200} height={1125} />
          <source type="image/avif" srcSet={staticFile("/login/planet-tall.avif")} width={1250} height={1562} />
          <img className={styles.still} src={staticFile("/login/planet-tall.webp")} width={1250} height={1562} alt="" />
        </picture>
        {globe !== "off" && (
          <div className={styles.globe}>
            <ShiftGlobe focusThailand look={LOGIN_GLOBE} onReady={onReady} />
          </div>
        )}
      </div>
      {children}
    </div>
  );
}
