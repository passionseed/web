/**
 * The whole map: all seven planets at once, the ship, and one loop's way: where the team came from, where it is and
 * where it goes next. Older loops are in the log; all their lines at once were a tangle (Big, 27 Dec: "so messy lol",
 * "show the trajectory so we know how we are gonna move from what planet to what planet"). Pure numbers, no React.
 *
 * A planet keeps its place, whoever looks and however far they are: it is a map. The places follow no order, because
 * planets are knowledge to use and not steps. Everything is measured in hundredths of the map's width, down as well as
 * across, so the drawing keeps its shape on every screen. Only names have a size of their own, in pixels.
 */
import { finished, isGuided, openLoop, type Voyage } from "./voyage";

export type Point = { x: number; y: number };
export const MAP_HEIGHT = 160;
/** The narrowest the map is ever drawn, in pixels (map.module.css). Names take the most room there. */
const MAP_MIN_WIDTH = 330;

export type MapPlanet = Point & {
  n: number;
  /** Globe only. */
  radius: number;
  /** How far away it hangs. The nearer, the larger: the same picture, now with depth to fly through (voyageFlight.ts). */
  depth: number;
  /** Where the name stands. */
  side: "below" | "right";
};

export const MAP_PLANETS: readonly MapPlanet[] = [
  { n: 1, x: 72, y: 122, radius: 8, depth: 112, side: "below" },
  { n: 2, x: 20, y: 15, radius: 3.6, depth: 222, side: "below" },
  { n: 3, x: 24, y: 134, radius: 5, depth: 160, side: "below" },
  { n: 4, x: 84, y: 75.5, radius: 2.7, depth: 222, side: "below" },
  { n: 5, x: 9, y: 92, radius: 17, depth: 76, side: "right" },
  { n: 6, x: 36, y: 50, radius: 6.2, depth: 145, side: "below" },
  { n: 7, x: 78, y: 34, radius: 11.5, depth: 104, side: "below" },
];
export const mapPlanet = (n: number): MapPlanet => MAP_PLANETS[n - 1];

/** The black hole. It is on the map only while the team is in it. */
export const MAP_HOLE = { x: 43, y: 112, radius: 8, depth: 130, ship: { x: 57, y: 107 } } as const;
/** Before its first loop a team waits here, low and close to us. */
const START: Point = { x: 48, y: 134 };
const START_DEPTH = 60;

/** Saturn's ring reaches past its globe. */
const RING = 2;
const reach = ({ n, radius }: MapPlanet) => (n === 6 ? radius * RING : radius);
const round = (v: number) => Math.round(v * 10) / 10;

/** The room a name may take at the narrowest: the longest one. */
export type Box = { left: number; right: number; top: number; bottom: number };
const px = (v: number) => (v * 100) / MAP_MIN_WIDTH;
const NAME = { width: px(88), height: px(23), gap: px(5) };
export function nameBox(planet: MapPlanet): Box {
  if (planet.side === "right") {
    const left = planet.x + planet.radius + px(8);
    return { left, right: left + NAME.width, top: planet.y - NAME.height / 2, bottom: planet.y + NAME.height / 2 };
  }
  const top = planet.y + planet.radius + NAME.gap;
  return { left: planet.x - NAME.width / 2, right: planet.x + NAME.width / 2, top, bottom: top + NAME.height };
}

/** Air between the line and a name. */
const CLEAR = 1;
const inBox = ({ x, y }: Point, box: Box) => x > box.left - CLEAR && x < box.right + CLEAR && y > box.top - CLEAR && y < box.bottom + CLEAR;
const inGlobe = ({ x, y }: Point, planet: MapPlanet) => ((x - planet.x) / (reach(planet) + CLEAR)) ** 2 + ((y - planet.y) / (planet.radius + CLEAR)) ** 2 < 1;
const NAMES = MAP_PLANETS.map(nameBox);
/** True where the line would run through a name. */
export const isOnName = (at: Point): boolean => NAMES.some((box) => inBox(at, box));
/** Behind a planet the line is only out of sight. */
const isBehind = (at: Point) => MAP_PLANETS.some((planet) => inGlobe(at, planet));

const EDGE = 3;
const isOutside = ({ x, y }: Point, edge = 1) => x < edge || x > 100 - edge || y < edge || y > MAP_HEIGHT - edge;

/** Open sky all around a planet, `away` from it, with `room` to every side. */
function skyAround(planet: MapPlanet, away: number, room: number, count: number): Point[] {
  const places = Array.from({ length: count }, (_, i) => {
    const angle = (i * 2 * Math.PI) / count;
    const radius = planet.radius + (reach(planet) - planet.radius) * Math.abs(Math.cos(angle)) ** 3 + away;
    return { x: round(planet.x + Math.cos(angle) * radius), y: round(planet.y + Math.sin(angle) * radius) };
  });
  const sides = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: Math.cos((i * Math.PI) / 4) * room, y: Math.sin((i * Math.PI) / 4) * room }));
  return places.filter((at) => [{ x: 0, y: 0 }, ...sides].every((side) => {
    const spot = { x: at.x + side.x, y: at.y + side.y };
    return !isOnName(spot) && !isBehind(spot) && !isOutside(spot, EDGE);
  }));
}
/** Where a loop can land at each planet, and where the ship can wait. */
export const STOPS: readonly Point[][] = MAP_PLANETS.map((planet) => skyAround(planet, 4.4, 0, 12));
export const BERTHS: readonly Point[][] = MAP_PLANETS.map((planet) => skyAround(planet, 9, 5.4, 36));

export type Leg = readonly [Point, Point, Point, Point];
const STEPS = 28;
/** How much each of a leg's four points counts, step by step. */
const SHARES = Array.from({ length: STEPS + 1 }, (_, i) => {
  const t = i / STEPS;
  return [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3] as const;
});
const pointAt = ([a, b, c, d]: Leg, [p, q, r, s]: (typeof SHARES)[number]): Point => ({ x: p * a.x + q * b.x + r * c.x + s * d.x, y: p * a.y + q * b.y + r * c.y + s * d.y });
/** A leg of the way, as points close together. */
export const pointsOf = (leg: Leg): Point[] => SHARES.map((share) => pointAt(leg, share));

/** Ways to leave and to arrive, in radians. */
const HEADINGS = Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12);
/** How far a leg swings out before it turns, against its length. */
const SWINGS = [0.35, 0.6, 0.9, 1.3];
const HIT = 100;
const HIDDEN = 0.12;
const towards = (from: Point, heading: number, far: number): Point => ({ x: round(from.x + Math.cos(heading) * far), y: round(from.y + Math.sin(heading) * far) });
/** How sharp a turn is: 0 straight on, 2 back. */
const turned = (a: number, b: number) => 1 - Math.cos(a - b);

/** Turning more than this between two steps looks like a corner. */
const CORNER = 0.2;
const SHARP = 6;

/** What is wrong with a leg: running through a name, leaving the picture, hiding, sharp corners. Stops counting at `most`. */
function faults(leg: Leg, out: number, most: number): number {
  let cost = 0;
  let before = leg[0];
  let heading = out;
  for (const share of SHARES) {
    const at = pointAt(leg, share);
    if (isOnName(at) || isOutside(at)) cost += HIT;
    else if (isBehind(at)) cost += HIDDEN;
    if (at.x !== before.x || at.y !== before.y) {
      const next = Math.atan2(at.y - before.y, at.x - before.x);
      const turn = Math.abs(Math.atan2(Math.sin(next - heading), Math.cos(next - heading)));
      if (turn > CORNER) cost += (turn - CORNER) * SHARP;
      heading = next;
    }
    before = at;
    if (cost >= most) break;
  }
  return cost;
}

type Curve = { leg: Leg; cost: number };
/** The gentlest curve between two places that runs through no name, and behind a planet as little as it can. `flying`: the way the ship came in, in radians, or null at the start. Gives null when nothing costs less than `below`. */
function wayBetween(from: Point, to: Point, flying: number | null, below: number): Curve | null {
  const straight = Math.atan2(to.y - from.y, to.x - from.x);
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  let best: Curve | null = null;
  for (const swing of SWINGS) {
    for (const out of HEADINGS) {
      // A long leg costs more, so a loop lands on the near side of its planet.
      const start = long / 40 + swing + turned(out, straight) + (flying === null ? 0 : turned(out, flying));
      for (const into of HEADINGS) {
        const most: number = best?.cost ?? below;
        const bend = start + turned(into, straight);
        if (bend >= most) continue;
        const leg: Leg = [from, towards(from, out, long * swing), towards(to, into + Math.PI, long * swing), to];
        const cost: number = bend + faults(leg, out, most - bend);
        if (cost < most) best = { leg, cost };
      }
    }
  }
  return best;
}

/** How often two lines cross. */
function crossings(one: readonly Point[], two: readonly Point[]): number {
  const side = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
  let count = 0;
  for (let i = 1; i < one.length; i++) {
    for (let k = 1; k < two.length; k++) {
      const [a, b, c, d] = [one[i - 1], one[i], two[k - 1], two[k]];
      if (side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)) count++;
    }
  }
  return count;
}
const CROSSING = 0.5;
const ON_LINE = 1.5;

/** Flies on to one of a few places, whichever makes the calmest line. */
function flyTo(from: Point, places: readonly Point[], flown: readonly Leg[], room: number): Curve {
  const flying = flown.length > 0 ? headingOf(flown.at(-1)!) : null;
  const lines = flown.map(pointsOf);
  let best: Curve | null = null;
  for (const to of places) {
    const way = wayBetween(from, to, flying, best?.cost ?? Infinity);
    if (!way) continue;
    const line = pointsOf(way.leg);
    const near = lines.flat().some((at) => Math.hypot(at.x - to.x, at.y - to.y) < room);
    const cost = way.cost + lines.reduce((sum, other) => sum + crossings(line, other), 0) * CROSSING + (near ? ON_LINE : 0);
    if (!best || cost < best.cost) best = { leg: way.leg, cost };
  }
  return best!;
}

/** Which way a leg ends, in radians. */
const headingOf = ([, , c, d]: Leg) => Math.atan2(d.y - c.y, d.x - c.x);
export const pathOf = ([a, b, c, d]: Leg) => `M ${a.x} ${a.y} C ${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`;

/** A stop on the way: a planet's number, "start" before the first loop, or "hole". */
export type Place = Point & { at: number | "start" | "hole"; depth: number };
export type Way = {
  /** In the order they are flown. */
  places: Place[];
  /** One fewer: legs[i] goes from places[i] to places[i + 1]. */
  legs: Leg[];
  /** Where the ship is, in `places`. Legs before it are flown, legs after it are still ahead. */
  here: number;
  ship: Point & { /** Degrees, nose first. */ turn: number };
};

/** Which places, in order, and how far the ship is. */
function stopsOf(team: Voyage, first: readonly number[]): { at: Place["at"][]; here: number } {
  const loops = finished(team);
  const open = openLoop(team);
  const endOf = (loop: number): Place["at"] => loops[loop]?.planets.at(-1) ?? "start";
  if (team.stuck) return { at: [open?.planets[0] ?? endOf(loops.length - 1), "hole"], here: 1 };
  const last = loops.at(-1);
  const way = (from: Place["at"], planets: readonly number[], done: number) =>
    // A loop may begin where the last one ended.
    from === planets[0] ? { at: [...planets], here: Math.max(0, done - 1) } : { at: [from, ...planets], here: done };
  if (open) return way(endOf(loops.length - 1), open.planets, 1);
  if (last) return way(endOf(loops.length - 2), last.planets, last.planets.length);
  return way("start", isGuided(team) ? first : [], 0);
}

function spotsFor(at: Place["at"], here: boolean): { spots: readonly Point[]; depth: number } {
  if (at === "start") return { spots: [START], depth: START_DEPTH };
  if (at === "hole") return { spots: [MAP_HOLE.ship], depth: MAP_HOLE.depth };
  return { spots: (here ? BERTHS : STOPS)[at - 1], depth: mapPlanet(at).depth };
}

/** The way of the loop being flown, or of the last one. `first`: loop 1's planets, for a team that has them picked. */
export function wayOf(team: Voyage, first: readonly number[]): Way {
  const { at, here } = stopsOf(team, first);
  const [begin, ...rest] = at.map((one, i) => ({ at: one, ...spotsFor(one, i === here) }));
  let best: { places: Place[]; legs: Leg[]; cost: number } | null = null;
  // A few places to begin from, then always the calmest way on.
  for (const from of begin.spots) {
    const places: Place[] = [{ ...from, at: begin.at, depth: begin.depth }];
    const legs: Leg[] = [];
    let cost = 0;
    for (const { at: next, spots, depth } of rest) {
      const way = flyTo(places.at(-1)!, spots, legs, 5);
      legs.push(way.leg);
      places.push({ ...way.leg[3], at: next, depth });
      cost += way.cost;
    }
    if (!best || cost < best.cost) best = { places, legs, cost };
  }
  const { places, legs } = best!;
  // Nose along the leg it came in on, or towards the one it leaves on.
  const flown = legs[here - 1];
  const ahead = legs[here];
  const nose = flown ? headingOf(flown) : ahead ? Math.atan2(ahead[1].y - ahead[0].y, ahead[1].x - ahead[0].x) : -0.4;
  return { places, legs, here, ship: { x: places[here].x, y: places[here].y, turn: Math.round((nose * 180) / Math.PI) } };
}
