import styles from "./theme.module.css";

/**
 * The card pictures: still frames of the hero's own planet, beam and rocket, one small image each
 * (drawn by scripts/shift-high-scene/cards.mjs). "cruise" flies over the planet's rim (the offer),
 * "launch" leaves it (the finale). Decoration only, hidden from screen readers.
 */
export function SceneArt({ kind }: { kind: "cruise" | "launch" }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a fixed decorative picture, already sized
    <img
      className={`${styles.sceneArt} ${kind === "cruise" ? styles.sceneCruise : styles.sceneLaunch}`}
      src={`/shift-high/scene/card-${kind}.webp`}
      width={1120}
      height={490}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
    />
  );
}
