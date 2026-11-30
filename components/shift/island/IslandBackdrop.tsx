import { SHIFT_ISLAND } from "@/lib/content/shift-island";
import type { LightPhase } from "@/lib/shift-island/live/types";

import styles from "./island.module.css";

/**
 * Behind the gates and the start card: the island itself, not a sky. The
 * public sample picture (no viewer, no plot of anyone's), drawn at a whole
 * multiple with nearest-neighbour so every pixel stays square, on the open
 * sea's colour for the phase. A flat multiply warms it for the Bangkok light
 * and a flat dim keeps it quiet behind the parchment, so the card sits on the
 * island at evening, never in space. No gradients, no stars.
 */
export function IslandBackdrop({ phase }: { phase: LightPhase }) {
  return (
    <div className={styles.backdrop} data-phase={phase} aria-hidden="true">
      <div className={styles.backdropIsland} style={{ backgroundImage: `url(${SHIFT_ISLAND.sample.src})` }} />
      <div className={styles.backdropLight} />
    </div>
  );
}
