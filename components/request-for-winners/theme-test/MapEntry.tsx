import { Map as MapIcon } from "lucide-react";
import Link from "next/link";

import { SceneArt } from "./SceneArt";
import styles from "./theme.module.css";

/** PLACEHOLDER copy for Big to rename (curriculum lead, 2026-12-20). */
const TITLE = "แผนที่ของ Shift[High]";
const OPEN = "ดูแผนที่";

/*
 * TEMPORARY copies of the map's own lines, until #780 lands: then import MAP_INTRO and PACE from
 * "@/lib/content/shift-high" and delete these, so the page and the map never say different things.
 */
/** The map intro's three cards, copy by Big (2026-12-19). */
const MAP_INTRO = {
  steps: [
    { title: "4 ช่วงสู่ความสำเร็จของ startup", art: "zones" },
    { title: "12 สถานี ทำกันไปยาวๆ", art: "route" },
    { title: "พี่ๆ ที่ผ่านมาแล้ว\nช่วยดูแลทุกทีม\nตามความต้องการที่ต่างกัน", art: "mentor" },
  ],
};
/** Thai DRAFT from Big's words (2026-12-20), awaiting his edit. */
const PACE = "แต่ละทีมไปตามจังหวะของตัวเอง เร็วหรือช้าขึ้นกับความยากของโปรเจกต์และจังหวะการเรียนของทีม พี่ๆ ดูแลแต่ละทีมในแบบที่ดีที่สุดสำหรับทีมนั้น";

/**
 * The way into the SHIFT High map from /shift-high (Big, 2026-12-20: Angpao saw students not knowing
 * what the map is, or whether it is the 7-day camp). It is the page's "how it works" moment, so it
 * carries the cruise picture.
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
