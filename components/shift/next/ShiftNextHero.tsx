"use client";

import dynamic from "next/dynamic";
import { useCallback, useState, type ReactNode } from "react";

import type { GlobeLook } from "./ShiftGlobe";
import { useShiftGlobeScene } from "./ShiftGlobeScene";

import styles from "./shiftNext.module.css";

/**
 * Full-bleed hero: the WebGL planet behind server-rendered copy. three.js
 * loads after the page is usable; until then (or with no WebGL) a CSS orb
 * holds the planet's place so the layout never jumps.
 */

const ShiftGlobe = dynamic(() => import("./ShiftGlobe"), { ssr: false });

export function ShiftNextHero({
  children,
  focusThailand = false,
  destination = "ประเทศไทย · ออนไลน์บน Discord",
  animateFocus = false,
  shade = true,
  look,
}: {
  children: ReactNode;
  /** Turn the planet to face Bangkok and hold it there. */
  focusThailand?: boolean;
  /** Label under Bangkok once the planet arrives; null hides it. */
  destination?: string | null;
  /** Start on the whole planet and travel to Thailand instead of starting there. */
  animateFocus?: boolean;
  /** Darken the copy side while focused; off for pages with their own scrim. */
  shade?: boolean;
  look?: GlobeLook;
}) {
  const scene = useShiftGlobeScene();
  const [ready, setReady] = useState(false);
  const [arrived, setArrived] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onArrive = useCallback(() => setArrived(true), []);

  return (
    <header className={styles.hero}>
      <div className={styles.sky} aria-hidden="true" />
      {!scene && (
        <>
          <div className={styles.orb} data-ready={ready} aria-hidden="true" />
          <div className={styles.globe} data-ready={ready}>
            <ShiftGlobe onReady={onReady} onArrive={onArrive} focusThailand={focusThailand} animateFocus={animateFocus} look={look} />
          </div>
        </>
      )}
      {focusThailand && shade && <div className={styles.focusShade} aria-hidden="true" />}
      {focusThailand && destination && (
        <div className={styles.destination} data-arrived={scene ? scene.arrived : arrived} aria-hidden="true">
          {destination}
        </div>
      )}
      <div className={styles.heroFade} aria-hidden="true" />
      {children}
    </header>
  );
}

/** The fixed nebula and starfield behind the whole page. */
export function ShiftNextCosmos() {
  return (
    <div className={styles.cosmos} aria-hidden="true">
      <div className={styles.nebula} />
      <div className={styles.nebula} />
      <div className={styles.nebula} />
      <div className={styles.stars} />
      <div className={styles.stars} data-near />
    </div>
  );
}
