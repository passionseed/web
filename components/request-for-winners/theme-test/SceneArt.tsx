/* eslint-disable @next/next/no-img-element -- fixed decorative layers, the hero's own renders, no resizing needed */
import styles from "./theme.module.css";

const SCENE = "/shift-high/scene";

/**
 * The card pictures, made of the first screen's own renders (planet, beam, rocket), so the page has one
 * look and loads no new image. Still frames: nothing here animates. "cruise" flies over the planet's
 * rim (the offer), "launch" leaves it (the finale). Decoration only, hidden from screen readers.
 */
export function SceneArt({ kind }: { kind: "cruise" | "launch" }) {
  return (
    <div className={`${styles.sceneArt} ${kind === "cruise" ? styles.sceneCruise : styles.sceneLaunch}`} aria-hidden="true">
      <img className={styles.scenePlanet} src={`${SCENE}/planet.webp`} alt="" loading="lazy" decoding="async" />
      <div className={styles.sceneFly}>
        <img className={styles.sceneBeam} src={`${SCENE}/beam-wide.webp`} alt="" loading="lazy" decoding="async" />
        <span className={styles.sceneRocket}>
          <img className={styles.plume} src={`${SCENE}/rocket-plume.webp`} alt="" loading="lazy" decoding="async" />
          <img className={styles.hull} src={`${SCENE}/rocket-body.webp`} alt="" loading="lazy" decoding="async" />
          <img className={styles.strobe} src={`${SCENE}/rocket-strobe.webp`} alt="" loading="lazy" decoding="async" />
        </span>
      </div>
    </div>
  );
}
