"use client";

import { PixelIcon } from "@/components/shift/poster/pixel/PixelRects";
import { CHEST_INK, CHEST_SHUT } from "@/lib/shift-island/encounter-art";

import { ENCOUNTER } from "../copy";
import styles from "./encounter.module.css";

export interface EncounterChestProps {
  /** How many chests wait (the team's unopened ones plus the viewer's own). */
  count: number;
  /** Where it sits, in % of the island picture: the team's plot. */
  left: number;
  top: number;
  onOpen: () => void;
}

/**
 * The chest P'Seed left on the team's own plot (20261130160000): the same
 * pixel chest as the Discord GIF, at 2x, with a little hop every few seconds
 * (CSS steps(), none under reduced motion) and a count when more than one
 * waits. A real button: tapping it opens the reveal.
 */
export function EncounterChest({ count, left, top, onOpen }: EncounterChestProps) {
  const label = ENCOUNTER.chest(count);
  return (
    <button
      type="button"
      className={styles.chest}
      style={{ left: `${left}%`, top: `${top}%` }}
      aria-label={label}
      title={label}
      onClick={onOpen}
      data-testid="encounter-chest"
    >
      <span className={styles.chestHop}>
        <PixelIcon grid={[...CHEST_SHUT]} palette={{ ...CHEST_INK }} scale={2} />
      </span>
      {count > 1 ? (
        <span className={styles.chestCount} aria-hidden="true">
          {count}
        </span>
      ) : null}
    </button>
  );
}
