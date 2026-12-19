/**
 * Geometry for the SHIFT High sky, drawn as our own solar system.
 *
 * The ship leaves Earth and flies outward. The 12 stations sit on 12 real bodies on one line, in the
 * order a ship meets them (see ./bodies.ts), so moving to the next station is visibly further out.
 * Three real belts split the line into four zones. Each skill is a moon of the first station that
 * trains it, and nothing else: there are no lines between skills and stations.
 *
 * The line runs down the page, which is how a phone scrolls. Pure and deterministic: everything that
 * touches Math.sin or Math.cos is rounded to 2 decimals, so the server and the browser draw the same sky.
 */
import { bodyOf, bodyRadius } from "./bodies";

export type Zone = { n: 1 | 2 | 3 | 4; name: string; /** A plain Thai gloss for an English name. */ gloss?: string };

/** The four stretches of the journey. A belt lies between each two. */
export const ZONES: readonly Zone[] = [
  { n: 1, name: "ปัญหา" },
  { n: 2, name: "ทางแก้" },
  { n: 3, name: "ตลาด" },
  { n: 4, name: "Scale", gloss: "โตให้ได้มากขึ้น" },
];

/** The sky's width in its own units. On a 390px phone one unit is one pixel. */
export const SKY_W = 390;
/** Where the line of planets runs, measured from the left. */
export const LINE_X = 84;
/** Radius of a moon (a skill), ring included. */
export const MOON_R = 15;
/** Distance between two moons of one planet, centre to centre: a thumb's width. */
export const MOON_GAP = 46;
/** A belt is as tall as its field of rocks round the gate, plus the gate's words under it. */
export const BELT_H = 380;

/** Where the sky starts: a little room above Earth for the sun's light. */
const TOP = 70;
/** Room above a planet, so the ship can swing in from the last one. */
const SHIP_ROOM = 84;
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
  planets: SkyPlanet[];
  moons: SkyMoon[];
  belts: SkyBelt[];
  zones: SkyZoneLabel[];
  /** The way a ship flies it, as an SVG path: around each planet, never through one. */
  route: string;
};

type StationInput = { n: number; planet: number; skills: string[] };
type SkillInput = { id: string; stations: number[] };

const round2 = (v: number) => Math.round(v * 100) / 100;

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
  let y = TOP;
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
    const body = bodyOf(station.n);
    const r = bodyRadius(body?.km ?? null);
    // Moons sit on an arc to the right of the planet, a thumb apart, with their names beside them,
    // and outside its rings when it has them.
    const reach = r * (body?.rings ?? 1);
    const orbit = own.length ? round2(Math.max(reach + 34, (MOON_GAP * (own.length - 1)) / MAX_SPAN)) : 0;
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
      label: own.length ? { x: LINE_X + 40, y: round2(cy - half - 12) } : { x: round2(x + reach + 18), y: round2(cy + 5) },
    });
    own.forEach((skill, j) => {
      const a = -span / 2 + j * step;
      moons.push({ id: skill.id, station: station.n, x: round2(x + orbit * Math.cos(a)), y: round2(cy + orbit * Math.sin(a)) });
    });
    y = round2(cy + Math.max(reach * (body?.rings ? 0.6 : 1), half) + 24);
  });

  return {
    w: SKY_W,
    h: Math.ceil(y + 16),
    planets,
    moons,
    belts,
    zones,
    route: flightRoute(planets),
  };
}

// ---- how the ship flies: around each planet, then a slingshot out to the next

/** How far above a planet's surface the ship orbits. */
const ORBIT_ABOVE = 16;
/** How far before and after a planet, in sky units of scrolling, the ship is in its orbit. */
const ORBIT_ZONE = 64;
/** The ship meets a planet at its upper left and goes once round it and a quarter more, leaving at its lower left. */
const ORBIT_FROM = -135;
const ORBIT_SWEEP = -450;
/** Share of an orbit after which the ship counts as arrived: here it parks at its own station. */
export const PARK_AT = 0.5;

export type ShipPose = SkyPoint & {
  /** Degrees, clockwise on screen, 0 pointing right: the way the ship is flying. */
  heading: number;
  /** The station whose planet it is orbiting, or null between planets. */
  orbiting: number | null;
  /** How far round that orbit, 0 to 1. */
  turn: number;
};

type Orbited = Pick<SkyPlanet, "n" | "x" | "y" | "r">;

export function orbitRadius(planet: Pick<SkyPlanet, "r">): number {
  return planet.r + ORBIT_ABOVE;
}

function onOrbit(planet: Orbited, turn: number): ShipPose {
  const a = ((ORBIT_FROM + ORBIT_SWEEP * turn) * Math.PI) / 180;
  const ro = orbitRadius(planet);
  // Going round with the angle falling, so it passes the planet's left side heading down the page.
  const heading = (Math.atan2(-Math.cos(a), Math.sin(a)) * 180) / Math.PI;
  return { x: round2(planet.x + ro * Math.cos(a)), y: round2(planet.y + ro * Math.sin(a)), heading: round2(heading), orbiting: planet.n, turn };
}

/** A point on the slingshot between two poses: a curve that leaves along one heading and arrives along the other. */
function between(from: ShipPose, to: ShipPose, t: number): ShipPose {
  const reach = Math.hypot(to.x - from.x, to.y - from.y) * 0.4;
  const dir = (pose: ShipPose) => ({ x: Math.cos((pose.heading * Math.PI) / 180), y: Math.sin((pose.heading * Math.PI) / 180) });
  const [d0, d1] = [dir(from), dir(to)];
  const c1 = { x: from.x + d0.x * reach, y: from.y + d0.y * reach };
  const c2 = { x: to.x - d1.x * reach, y: to.y - d1.y * reach };
  const u = 1 - t;
  const at = (a: number, b: number, c: number, d: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
  const slope = (a: number, b: number, c: number, d: number) => 3 * u * u * (b - a) + 6 * u * t * (c - b) + 3 * t * t * (d - c);
  const heading = (Math.atan2(slope(from.y, c1.y, c2.y, to.y), slope(from.x, c1.x, c2.x, to.x)) * 180) / Math.PI;
  return { x: round2(at(from.x, c1.x, c2.x, to.x)), y: round2(at(from.y, c1.y, c2.y, to.y)), heading: round2(heading), orbiting: null, turn: 0 };
}

/**
 * How much scrolling either side of a planet the ship spends in its orbit. Two planets that sit
 * close together share the room between them, so one orbit ends before the next begins.
 */
function orbitSpan(planets: Orbited[], i: number): number {
  const gap = (j: number) => (planets[j] ? Math.abs(planets[j].y - planets[i].y) / 2 - 10 : Infinity);
  return Math.min(orbitRadius(planets[i]) + ORBIT_ZONE, gap(i - 1), gap(i + 1));
}

/** Where the ship comes from before Earth: the top of the sky, heading down. */
const LAUNCH: ShipPose = { x: LINE_X + 34, y: 0, heading: 90, orbiting: null, turn: 0 };

/**
 * Where the ship is when the point `y` of the sky is in the middle of the screen. Near a planet it
 * is in orbit round it; between two it is on the curve from one to the other. It never goes past
 * `upTo`, its own station: there it stays, half way round.
 */
export function shipPose(planets: Orbited[], y: number, upTo?: number): ShipPose {
  const last = upTo === undefined ? planets.length - 1 : Math.max(0, planets.findIndex((p) => p.n === upTo));
  let from = LAUNCH;
  let fromY = 0;
  for (let i = 0; i <= last && i < planets.length; i++) {
    const planet = planets[i];
    const span = orbitSpan(planets, i);
    const start = planet.y - span;
    if (y < start) return between(from, onOrbit(planet, 0), Math.max(0, (y - fromY) / Math.max(1, start - fromY)));
    const turn = Math.min(1, (y - start) / (2 * span));
    if (i === last && upTo !== undefined) return onOrbit(planet, Math.min(turn, PARK_AT));
    if (turn < 1) return onOrbit(planet, turn);
    from = onOrbit(planet, 1);
    fromY = planet.y + span;
  }
  return from;
}

/** The whole flight as an SVG path, for the faint line the ship follows. */
export function flightRoute(planets: Orbited[]): string {
  if (!planets.length) return "";
  const end = planets[planets.length - 1];
  const points: SkyPoint[] = [];
  for (let y = 0; y <= end.y + orbitRadius(end) + ORBIT_ZONE; y += 3) points.push(shipPose(planets, y));
  return points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join("");
}

// ---- flying through a belt

/** Where a belt's field of rocks is centred (its gate), and where the gate's words start below it. */
export function beltField(belt: SkyBelt): SkyPoint & { words: number } {
  return { x: SKY_W / 2, y: belt.y + 118, words: belt.y + 196 };
}

/** How much scrolling a belt's fly-through takes: it starts this far before the gate reaches the middle of the screen. */
const FLY_BEFORE = 400;
const FLY_AFTER = 230;

/**
 * How far through a belt the reader is, 0 to 1, when the point `y` of the sky is in the middle of
 * the screen: 0 as the field comes up from the bottom, 1 once its near rocks have flown past.
 */
export function beltPassage(belt: SkyBelt, y: number): number {
  const gate = beltField(belt).y;
  return Math.min(1, Math.max(0, round2((y - (gate - FLY_BEFORE)) / (FLY_BEFORE + FLY_AFTER))));
}

/** The ship's sideways drift as it picks its way through a belt: none outside the field, none at the gate itself. */
export function beltWeave(belts: SkyBelt[], y: number): number {
  for (const belt of belts) {
    const from = y - beltField(belt).y;
    if (Math.abs(from) < 150) return round2(15 * Math.sin((from / 75) * Math.PI) * Math.cos((from / 300) * Math.PI));
  }
  return 0;
}

/** Where the ship waits when it has been sent to a planet: in its orbit, on the left, clear of the moons. */
export function parkPose(planet: Orbited): ShipPose {
  // A tenth of the way round the orbit is its left side, heading down the page.
  return onOrbit(planet, 0.1);
}
