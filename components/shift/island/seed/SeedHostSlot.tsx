import type { ReactNode } from "react";

import { SeedHost } from "./SeedHost";

/** P'Seed's moods, as Career Radar's guide has them (idle, talk, wink, wow). */
export type SeedMood = "idle" | "talk" | "wink" | "wow";

interface SeedHostSlotProps {
  /** Which pose P'Seed takes. */
  mood: SeedMood;
  /** Who speaks, for screen readers ("P'Seed"). */
  speaker: string;
  /** The speech bubble's words. */
  children: ReactNode;
}

/** Radar's poses onto SeedHost's: talk is any new line (SeedHost flaps the mouth by itself), wink holds the wink, wow the cheer. */
const HOST_MOOD = { idle: "idle", talk: "idle", wink: "thinking", wow: "happy" } as const;

/**
 * P'Seed, PassionSeed's pixel mascot and the update round's host (the same
 * character as Career Radar's guide), speaking one bubble.
 */
export function SeedHostSlot({ mood, speaker, children }: SeedHostSlotProps) {
  return (
    <figure className="m-0" data-seed-host="pseed" data-mood={mood}>
      <figcaption className="sr-only">{speaker}</figcaption>
      <SeedHost mood={HOST_MOOD[mood]}>{children}</SeedHost>
    </figure>
  );
}
