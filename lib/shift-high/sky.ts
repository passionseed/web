/**
 * Geometry for the SHIFT High sky, drawn as a solar system.
 *
 * The team's project is the sun. The 12 stations are 12 planets on one line leading away from it,
 * so a ship that moves to the next station is visibly further out. Three asteroid belts split the
 * line into four zones. Each skill is a moon of the first station that trains it, and nothing else:
 * there are no lines between skills and stations.
 *
 * The line runs down the page, which is how a phone scrolls. Pure and deterministic: everything that
 * touches Math.sin or Math.cos is rounded to 2 decimals, so the server and the browser draw the same sky.
 */

export type Zone = { n: 1 | 2 | 3 | 4; name: string };

/** The four stretches of the journey. A belt lies between each two. */
export const ZONES: readonly Zone[] = [
  { n: 1, name: "ปัญหา" },
  { n: 2, name: "ทางแก้" },
  { n: 3, name: "ตลาด" },
  { n: 4, name: "Scale" },
];

/** The sky's width in its own units. On a 390px phone one unit is one pixel. */
export const SKY_W = 390;
/** Where the line of planets runs, measured from the left. */
export const LINE_X = 84;
/** Radius of a moon (a skill), ring included. */
export const MOON_R = 15;
/** Distance between two moons of one planet, centre to centre: a thumb's width. */
export const MOON_GAP = 46;
/** The smallest planet still takes a thumb: 48 units across. */
export const PLANET_MIN_R = 24;
export const PLANET_MAX_R = 46;
export const BELT_H = 168;

const SUN = { x: LINE_X, y: 92, r: 54 } as const;
/** Room above a planet for the ship, which flies along the line toward it. */
const SHIP_ROOM = 104;
/** The widest arc a planet's moons may fill, in radians. */
const MAX_SPAN = 2.3;

export type SkyPoint = { x: number; y: number };
export type SkyPlanet = SkyPoint & {
  n: number;
  zone: number;
  r: number;
  /** Radius of the moons' orbit, or 0 when no skill starts here. */
  orbit: number;
  /** Where the station's question is written. */
  label: SkyPoint;
};
export type SkyMoon = SkyPoint & { id: string; station: number };
/** `n` is the zone the belt closes: belt 1 lies between zones 1 and 2. */
export type SkyBelt = { n: number; y: number; h: number };
export type SkyZoneLabel = SkyPoint & { n: number };
export type Sky = {
  w: number;
  h: number;
  sun: SkyPoint & { r: number };
  planets: SkyPlanet[];
  moons: SkyMoon[];
  belts: SkyBelt[];
  zones: SkyZoneLabel[];
  /** One smooth line from the sun through every planet, as an SVG path. */
  route: string;
};

type StationInput = { n: number; planet: number; skills: string[] };
type SkillInput = { id: string; stations: number[] };

const round2 = (v: number) => Math.round(v * 100) / 100;

/** A planet is as big as the number of skills its station trains. */
export function planetRadius(skillCount: number): number {
  return Math.min(PLANET_MAX_R, Math.max(PLANET_MIN_R, 18 + 4 * skillCount));
}

/** The station a skill is a moon of: the first one that trains it. */
export function homeStation(skill: SkillInput): number | undefined {
  return skill.stations[0];
}

/** One smooth dotted route through every point, as an SVG path. */
export function routePath(points: SkyPoint[]): string {
  if (points.length === 0) return "";
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] ?? p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C ${round2(c1.x)} ${round2(c1.y)}, ${round2(c2.x)} ${round2(c2.y)}, ${p2.x} ${p2.y}`;
  }
  return d;
}

/** Level ring: one arc per level, starting at 12 o'clock, as SVG paths around (0, 0). */
export function ringArcs(levels: number, r: number): string[] {
  const gap = levels > 1 ? 16 : 0.01;
  const arcs: string[] = [];
  for (let i = 0; i < levels; i++) {
    const a0 = ((-90 + (i * 360) / levels + gap / 2) * Math.PI) / 180;
    const a1 = ((-90 + ((i + 1) * 360) / levels - gap / 2) * Math.PI) / 180;
    const large = 360 / levels - gap > 180 ? 1 : 0;
    arcs.push(
      `M${round2(r * Math.cos(a0))} ${round2(r * Math.sin(a0))}A${r} ${r} 0 ${large} 1 ${round2(r * Math.cos(a1))} ${round2(r * Math.sin(a1))}`,
    );
  }
  return arcs;
}

/**
 * Lays out the whole sky, top to bottom. With `moons: false` only the journey is drawn
 * (sun, planets, belts), which is much shorter.
 */
export function layoutSky(stations: StationInput[], skills: SkillInput[], { moons: withMoons = true }: { moons?: boolean } = {}): Sky {
  const planets: SkyPlanet[] = [];
  const moons: SkyMoon[] = [];
  const belts: SkyBelt[] = [];
  const zones: SkyZoneLabel[] = [];
  let y = SUN.y + SUN.r + 22;
  let zone = 0;

  stations.forEach((station, i) => {
    if (station.planet !== zone) {
      if (zone !== 0) {
        belts.push({ n: zone, y: y + 6, h: BELT_H });
        y += BELT_H + 18;
      }
      zone = station.planet;
      zones.push({ n: zone, x: LINE_X + 40, y: y + 30 });
      y += 44;
    }

    const own = withMoons ? skills.filter((skill) => homeStation(skill) === station.n) : [];
    const r = planetRadius(station.skills.length);
    // Moons sit on an arc to the right of the planet, a thumb apart, with their names beside them.
    const orbit = own.length ? round2(Math.max(r + 36, (MOON_GAP * (own.length - 1)) / MAX_SPAN)) : 0;
    const step = own.length > 1 ? 2 * Math.asin(MOON_GAP / 2 / orbit) : 0;
    const span = step * (own.length - 1);
    const half = own.length ? orbit * Math.sin(span / 2) + MOON_GAP / 2 : 0;

    const x = round2(LINE_X + 14 * Math.sin(i * 0.8));
    // The question is written just above the moons, so it reads as this planet's and not the last one's.
    const cy = round2(y + Math.max(SHIP_ROOM + r, 40 + half));
    planets.push({
      n: station.n,
      zone: station.planet,
      x,
      y: cy,
      r,
      orbit,
      // Just above the moons when there are any; beside the planet when it has none.
      label: own.length ? { x: LINE_X + 40, y: round2(cy - half - 12) } : { x: round2(x + r + 18), y: cy },
    });
    own.forEach((skill, j) => {
      const a = -span / 2 + j * step;
      moons.push({ id: skill.id, station: station.n, x: round2(x + orbit * Math.cos(a)), y: round2(cy + orbit * Math.sin(a)) });
    });
    y = round2(cy + Math.max(r, half) + 22);
  });

  return {
    w: SKY_W,
    h: Math.ceil(y + 16),
    sun: SUN,
    planets,
    moons,
    belts,
    zones,
    route: routePath([{ x: SUN.x, y: SUN.y }, ...planets]),
  };
}
