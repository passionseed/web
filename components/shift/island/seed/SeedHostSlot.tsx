import type { ReactNode } from "react";

import styles from "./seedSlot.module.css";

/** P'Seed's moods, as Career Radar's guide has them (idle, talk, wink, wow). */
export type SeedMood = "idle" | "talk" | "wink" | "wow";

interface SeedHostSlotProps {
  /** Which pose the real character takes; the placeholder only records it (data-mood). */
  mood: SeedMood;
  /** Who speaks, for screen readers ("P'Seed"). */
  speaker: string;
  /** The speech bubble's words. */
  children: ReactNode;
}

/**
 * PLACEHOLDER for P'Seed, PassionSeed's pixel mascot and the update round's
 * host (the same character as Career Radar's guide). Another branch draws it
 * (island-seed-host: lib/shift-island/seed-art.ts and
 * components/shift/island/seed/SeedHost.tsx). Until then this renders just
 * the speech bubble. To drop the real one in, swap the body for
 * `<SeedHost mood={mood}>{children}</SeedHost>` (one line); every caller keeps
 * passing mood, speaker and the bubble's words.
 */
export function SeedHostSlot({ mood, speaker, children }: SeedHostSlotProps) {
  return (
    <figure className={styles.slot} data-seed-host="placeholder" data-mood={mood}>
      <figcaption className="sr-only">{speaker}</figcaption>
      <p className={styles.bubble}>{children}</p>
    </figure>
  );
}
