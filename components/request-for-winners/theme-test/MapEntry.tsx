import { Map as MapIcon } from "lucide-react";
import Link from "next/link";

import { Body, BodyDefs } from "@/components/shift/high/map/Bodies";
import { MAP_INTRO, PACE } from "@/lib/content/shift-high";
import type { BodyId } from "@/lib/shift-high/bodies";
import { ZONES } from "@/lib/shift-high/sky";

import { Rocket } from "./Rocket";
import { SLOTS } from "./slots";
import styles from "./theme.module.css";

/** PLACEHOLDER copy for Big to rename (curriculum lead, 2026-12-20). */
const TITLE = "แผนที่ของ Shift[High]";
const OPEN = "ดูแผนที่";

/** The rocket's own id on this page, so its gradients are drawn once and the picture points at it. */
const SHIP_ID = "shp-entry-ship";

/** One planet per stage, the first body of each stage on the map, spaced to sit over the four labels. */
const STAGES: { id: BodyId; x: number; y: number; r: number }[] = [
  { id: "earth", x: 45, y: 82, r: 24 },
  { id: "jupiter", x: 135, y: 76, r: 34 },
  { id: "uranus", x: 225, y: 84, r: 26 },
  { id: "pluto", x: 315, y: 74, r: 18 },
];

/** Still stars: x, y, radius. */
const STARS = [
  [12, 18, 1], [64, 10, 0.8], [160, 14, 1.1], [205, 30, 0.7], [262, 12, 1], [300, 34, 0.8], [348, 20, 1.1],
  [18, 128, 0.8], [96, 132, 1], [186, 130, 0.7], [272, 134, 1], [344, 118, 0.8], [244, 48, 0.6], [30, 50, 0.6],
] as const;

const SHIP_LENGTH = 46;

/**
 * The four stages as the map draws them (components/shift/high/map/Bodies.tsx): flat planets on a
 * dashed route, the brand rocket on its way, the stage names under them. One still SVG, nothing
 * moves, so it costs a scroll nothing.
 */
function Planets() {
  return (
    <figure className={styles.planets} aria-hidden="true">
      <svg viewBox="0 0 360 140" focusable="false">
        <BodyDefs />
        <defs>
          <Rocket id={SHIP_ID} className={styles.planetsShipDef} />
        </defs>
        <g fill="#fff" opacity={0.55}>
          {STARS.map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
        <path
          d="M-4 96 Q20 84 45 82 Q90 64 135 76 T225 84 T315 74 Q345 68 364 56"
          fill="none"
          stroke="rgba(255, 255, 255, 0.3)"
          strokeWidth={1.5}
          strokeDasharray="2 6"
          strokeLinecap="round"
        />
        {STAGES.map((p) => (
          <Body key={p.id} id={p.id} x={p.x} y={p.y} r={p.r} />
        ))}
        <g transform="translate(88 24) rotate(10)">
          <use href={`#${SHIP_ID}`} x={-SHIP_LENGTH / 2} y={(-SHIP_LENGTH * 80) / 280 / 2} width={SHIP_LENGTH} height={(SHIP_LENGTH * 80) / 280} />
        </g>
      </svg>
      <ol className={styles.zones}>
        {ZONES.map((z) => (
          <li key={z.n}>
            {z.name}
            {z.gloss && <small>{z.gloss}</small>}
          </li>
        ))}
      </ol>
    </figure>
  );
}

const GETS = [
  { title: SLOTS.G1_TITLE, body: SLOTS.G1_BODY },
  { title: SLOTS.G2_TITLE, body: SLOTS.G2_BODY },
  { title: SLOTS.G3_TITLE, body: SLOTS.G3_BODY },
  { title: SLOTS.G4_TITLE, body: SLOTS.G4_BODY },
];

/**
 * The map and what a team gets, as one block (2026-12-20: it replaces the old "what your team gets"
 * card and the first-month goal line). The planets show the four stages; the three lines are the map
 * intro's own cards and PACE is the map's own pace line, both imported, so the page and the map never
 * say different things. The four things a team gets are slots Big fills (./slots.ts).
 */
export function MapEntry() {
  return (
    <section className={`${styles.card} ${styles.mapCard}`} data-rfw-section="map">
      <Planets />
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
      <ul className={styles.getList}>
        {GETS.map((g) => (
          <li key={g.title}>
            <h3>{g.title}</h3>
            <p>{g.body}</p>
          </li>
        ))}
      </ul>
      <p className={styles.actions}>
        <Link href="/shift-high/map" data-rfw-cta="open_map" className={styles.ghostButton}>
          {OPEN} →
        </Link>
      </p>
    </section>
  );
}
