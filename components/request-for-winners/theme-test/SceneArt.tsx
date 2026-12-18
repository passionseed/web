/* eslint-disable @next/next/no-img-element -- fixed decorative layers, already sized */
import styles from "./theme.module.css";

const SCENE = "/shift-high/scene";

/**
 * The card pictures, from the hero's own planet, beam and rocket (drawn by
 * scripts/shift-high-scene/cards.mjs): the sky and planet as one layer, the rocket and its beam as
 * another that slides along the rocket's heading as the card crosses the screen (Big, 2026-12-18:
 * "Rocket should parallax against the colors background"). "cruise" flies over the planet's rim (the
 * offer), "launch" leaves it (the finale). Decoration only, hidden from screen readers.
 */
export function SceneArt({ kind }: { kind: "cruise" | "launch" }) {
  return (
    <div className={`${styles.sceneArt} ${kind === "cruise" ? styles.sceneCruise : styles.sceneLaunch}`} aria-hidden="true">
      <img className={styles.sceneBg} src={`${SCENE}/card-${kind}-bg.webp`} width={1120} height={490} alt="" loading="lazy" decoding="async" />
      <img className={styles.sceneFly} src={`${SCENE}/card-${kind}-fly.webp`} width={1568} height={938} alt="" loading="lazy" decoding="async" />
    </div>
  );
}
