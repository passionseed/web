/**
 * How the voyage looks: one colour family per stretch, and where things hang in the sky. Pure numbers, no React.
 * Every colour of the voyage is here (Big, 27 Dec: "B+A is nice, i like a more"). The pictures are drawn in the same
 * families by scripts/shift-high/render-voyage.py, so a change here needs a new drawing there.
 */
import { PLANETS } from "@/lib/content/shift-high/voyage";

import { finished, openLoop, usedIn, type Voyage } from "./voyage";

export type Stretch = { id: "cold" | "sand" | "amber" | "rust" | "dusk"; /** The night the scene ends in. */ night: string; /** Thin light in the air. */ air: string; soft: string; ink: string };

/** In the order a team meets them: one finished loop, one colour on. After the last it starts again. */
export const STRETCHES: readonly Stretch[] = [
  { id: "cold", night: "#07090c", air: "#26313a", soft: "#b4c0c4", ink: "#0b0f12" },
  { id: "sand", night: "#0b0a08", air: "#3a342a", soft: "#c9bfab", ink: "#14110c" },
  { id: "amber", night: "#0c0805", air: "#402b17", soft: "#d6bd95", ink: "#1a1007" },
  { id: "rust", night: "#0b0504", air: "#42190f", soft: "#ddb197", ink: "#1b0a05" },
  { id: "dusk", night: "#0a080c", air: "#33283a", soft: "#c8b8c9", ink: "#130f16" },
];

/** The colour a team flies in after some finished loops. */
export const stretchOf = (loops: number): Stretch => STRETCHES[loops % STRETCHES.length];

const BASE = "/shift-high/voyage";
export const worldSrc = (n: number, stretch: Stretch) => `${BASE}/world-${n}-${stretch.id}.webp`;
export const planetSrc = (n: number, stretch: Stretch) => `${BASE}/planet-${n}-${stretch.id}.webp`;
/** The same planet twice as sharp, for flying past it. */
export const nearSrc = (n: number, stretch: Stretch) => `${BASE}/near-${n}-${stretch.id}.webp`;
/** The planet's ground unrolled, to turn it (voyageGlobe.ts), and the near half of Saturn's ring, which lies over it. */
export const spinSrc = (n: number) => `${BASE}/spin-${n}.webp`;
export const ringSrc = (stretch: Stretch) => `${BASE}/ring-6-${stretch.id}.webp`;
export const hazeSrc = (stretch: Stretch) => `${BASE}/haze-${stretch.id}.webp`;
export const HOLE_SRC = `${BASE}/hole-cold.webp`;

/** A place in the sky above the giant, in percent of its width and height. */
export type Spot = { x: number; y: number };
export type Near = Spot & { n: number; /** Pixels across. */ size: number };
export type Far = Near & { used: boolean };

export type Scene = {
  /** The planet that fills the lower half. Null: the black hole does. */
  giant: number | null;
  /** Which side its highest point leans to, so two loops never look the same. */
  lean: 1 | -1;
  near: Near[];
  far: Far[];
  ship: Spot & { /** Degrees, nose first. */ turn: number };
  /** One stop for each finished loop, the latest nearest the ship. */
  trail: Spot[];
  /** The way flown, as an SVG path in the same percent. Null: nothing flown yet. */
  path: string | null;
};

/** Free sky on the first flight, and once there is a trail on the right. */
const NEAR_FIRST: readonly (Spot & { size: number })[] = [
  { x: 76, y: 58, size: 78 },
  { x: 24, y: 34, size: 40 },
];
const NEAR_LATER: readonly (Spot & { size: number })[] = [
  { x: 24, y: 48, size: 78 },
  { x: 52, y: 18, size: 36 },
];
const FAR_FIRST: readonly Spot[] = [
  { x: 88, y: 12 },
  { x: 47, y: 9 },
  { x: 8, y: 14 },
  { x: 62, y: 26 },
  { x: 6, y: 78 },
  { x: 36, y: 62 },
];
const FAR_LATER: readonly Spot[] = [
  { x: 40, y: 7 },
  { x: 6, y: 12 },
  { x: 57, y: 5 },
  { x: 4, y: 84 },
  { x: 44, y: 60 },
  { x: 23, y: 5 },
];
/** Beside the trail, where the team has been. */
const FAR_USED: readonly Spot[] = [
  { x: 95, y: 24 },
  { x: 72, y: 12 },
  { x: 86, y: 47 },
  { x: 67, y: 40 },
  { x: 94, y: 70 },
  { x: 80, y: 82 },
];

/** The trail comes from far behind, top right, to the ship. `t` runs 0 to 1. */
const FROM: Spot = { x: 90, y: 3 };
const BEND_1: Spot = { x: 72, y: 22 };
const BEND_2: Spot = { x: 60, y: 46 };
const TO: Spot = { x: 61, y: 76 };
const round = (v: number) => Math.round(v * 10) / 10;
const onTrail = (t: number): Spot => {
  const at = (k: "x" | "y") => (1 - t) ** 3 * FROM[k] + 3 * (1 - t) ** 2 * t * BEND_1[k] + 3 * (1 - t) * t * t * BEND_2[k] + t ** 3 * TO[k];
  return { x: round(at("x")), y: round(at("y")) };
};
/** The furthest apart two stops sit. More loops share the same trail, closer together. */
const STOP_GAP = 0.27;

/** What the sky shows for a team. `goal`: the planets of the loop being flown or about to be. */
export function sceneOf(team: Voyage, goal: readonly number[]): Scene {
  const loops = finished(team);
  const last = loops[loops.length - 1];
  // Between two loops the team is still over the planet where the last one ended.
  const giant = team.stuck ? null : (goal[0] ?? last?.planets.at(-1) ?? PLANETS[0].n);
  const near = (team.stuck ? [] : goal.slice(1, 3)).map((n, i) => ({ n, ...(loops.length > 0 ? NEAR_LATER : NEAR_FIRST)[i] }));
  const rest = PLANETS.map(({ n }) => n).filter((n) => n !== giant && !near.some((one) => one.n === n));
  const been = rest.filter((n) => usedIn(team, n).length > 0);
  const far = [
    ...been.map((n, i) => ({ n, ...FAR_USED[i], size: 13 + ((n * 3) % 6), used: true })),
    ...rest.filter((n) => !been.includes(n)).map((n, i) => ({ n, ...(loops.length > 0 ? FAR_LATER : FAR_FIRST)[i], size: 9 + ((n * 5) % 7), used: false })),
  ];
  const gap = Math.min(STOP_GAP, 0.94 / Math.max(1, loops.length));
  const trail = loops.map((_, i) => onTrail(1 - (loops.length - i) * gap));
  const path = trail.length > 0 ? `M ${[...Array(25).keys()].map((k) => onTrail(1 - trail.length * gap * (1 - k / 24))).map(({ x, y }) => `${x} ${y}`).join(" L ")}` : null;
  return {
    giant,
    lean: loops.length % 2 === 0 ? 1 : -1,
    near,
    far,
    ship: loops.length > 0 ? { x: 61, y: 82, turn: 100 } : { x: 45, y: 78, turn: -24 },
    trail,
    path,
  };
}

/** The planets the sky should bring near. */
export const goalOf = (team: Voyage, first: readonly number[]): readonly number[] => openLoop(team)?.planets ?? first;
