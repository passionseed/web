import { Map as MapIcon } from "lucide-react";
import Link from "next/link";

import { MAP_INTRO, PACE } from "@/lib/content/shift-high";

import { SceneArt } from "./SceneArt";
import styles from "./theme.module.css";

/** PLACEHOLDER copy for Big to rename (curriculum lead, 2026-12-20). */
const TITLE = "แผนที่ของ Shift[High]";
const OPEN = "ดูแผนที่";

/**
 * The way into the SHIFT High map from /shift-high (Big, 2026-12-20: Angpao saw students not knowing
 * what the map is, or whether it is the 7-day camp). It is the page's "how it works" moment, so it
 * carries the cruise picture. The three lines are the map intro's own cards and PACE is the map's own
 * pace line, both imported, so the page and the map never say different things.
 */
export function MapEntry() {
  return (
    <section className={`${styles.card} ${styles.mapCard}`} data-rfw-section="map">
      {/* The rocket over the planet's rim: the journey the map lays out. */}
      <SceneArt kind="cruise" />
      <h2 className={styles.cardTitle}>
        <MapIcon aria-hidden="true" />
        {TITLE}
      </h2>
      <ol className={styles.mapSteps}>
        {MAP_INTRO.steps.map((step) => (
          <li key={step.art}>{step.title.replace(/\n/g, " ")}</li>
        ))}
      </ol>
      <p className={styles.mapPace}>{PACE}</p>
      <p className={styles.actions}>
        <Link href="/shift-high/map" data-rfw-cta="open_map" className={styles.ghostButton}>
          {OPEN} →
        </Link>
      </p>
    </section>
  );
}
