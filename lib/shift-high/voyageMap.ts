/**
 * The whole map: all seven planets at once, the way a team has flown, and its ship. Pure numbers, no React.
 *
 * A planet keeps its place, whoever looks and however far they are: it is a map. The places follow no order, because
 * planets are knowledge to use and not steps. Everything is measured in hundredths of the map's width, down as well as
 * across, so the drawing keeps its shape on every screen. Only names have a size of their own, in pixels.
 */
import { finished, type Voyage } from "./voyage";
import { goalOf } from "./voyageScene";

export type Point = { x: number; y: number };
export const MAP_HEIGHT = 160;
/** The narrowest the map is ever drawn, in pixels (map.module.css). Names take the most room there. */
const MAP_MIN_WIDTH = 330;

export type MapPlanet = Point & {
  n: number;
  /** Globe only. */
  radius: number;
  /** Where the name stands. */
  side: "below" | "right";
};

export const MAP_PLANETS: readonly MapPlanet[] = [
  { n: 1, x: 72, y: 122, radius: 8, side: "below" },
  { n: 2, x: 20, y: 15, radius: 3.6, side: "below" },
  { n: 3, x: 24, y: 134, radius: 5, side: "below" },
  { n: 4, x: 84, y: 75.5, radius: 2.7, side: "below" },
  { n: 5, x: 9, y: 92, radius: 17, side: "right" },
  { n: 6, x: 36, y: 50, radius: 6.2, side: "below" },
  { n: 7, x: 78, y: 34, radius: 11.5, side: "below" },
];
const mapPlanet = (n: number): MapPlanet => MAP_PLANETS[n - 1];

/** The black hole. It is on the map only while the team is in it. */
export const MAP_HOLE = { x: 43, y: 112, radius: 8, ship: { x: 57, y: 107 } } as const;
/** Before the first loop: up and to the left of its planet. */
const FIRST_BERTH: Point = { x: 57, y: 112 };
/** Every voyage comes in from far off to the right, and enters a phone's picture at START. */
const AFAR: Point = { x: 280, y: 78 };
const START: Point = { x: 104, y: 108 };

/** Saturn's ring reaches past its globe. */
const RING = 2;
const reach = ({ n, radius }: MapPlanet) => (n === 6 ? radius * RING : radius);
const round = (v: number) => Math.round(v * 10) / 10;

/** The room a name may take at the narrowest: its longest name, and two small lines under it. */
export type Box = { left: number; right: number; top: number; bottom: number };
const px = (v: number) => (v * 100) / MAP_MIN_WIDTH;
const NAME = { width: px(88), height: px(60), gap: px(5) };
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
export const BERTHS: readonly Point[][] = MAP_PLANETS.map((planet) => skyAround(planet, 9, 4.6, 24));

type Leg = readonly [Point, Point, Point, Point];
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
    if (isOnName(at) || (leg[0] !== START && isOutside(at))) cost += HIT;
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

type Way = { leg: Leg; cost: number };
/** The gentlest curve between two places that runs through no name, and behind a planet as little as it can. `flying`: the way the ship came in, in radians. Null: nothing under `below`. */
function wayBetween(from: Point, to: Point, flying: number, below: number): Way | null {
  const straight = Math.atan2(to.y - from.y, to.x - from.x);
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  let best: Way | null = null;
  for (const swing of SWINGS) {
    for (const out of HEADINGS) {
      // A long leg costs more, so a loop lands on the near side of its planet.
      const start = long / 40 + swing + turned(out, straight) + turned(out, flying);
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

/** Flies on to one of a few places, whichever makes the calmest line. What was flown before never moves. */
function flyTo(places: readonly Point[], flown: readonly Leg[], room: number): Leg {
  const from = flown.at(-1)?.[3] ?? START;
  const flying = flown.length > 0 ? headingOf(flown.at(-1)!) : Math.atan2(START.y - AFAR.y, START.x - AFAR.x);
  const lines = flown.map(pointsOf);
  let best: Way | null = null;
  for (const to of places) {
    const way = wayBetween(from, to, flying, best?.cost ?? Infinity);
    if (!way) continue;
    const line = pointsOf(way.leg);
    const near = lines.flat().some((at) => Math.hypot(at.x - to.x, at.y - to.y) < room);
    const cost = way.cost + lines.reduce((sum, other) => sum + crossings(line, other), 0) * CROSSING + (near ? ON_LINE : 0);
    if (!best || cost < best.cost) best = { leg: way.leg, cost };
  }
  return best!.leg;
}

/** Which way a leg ends, in radians. */
const headingOf = ([, , c, d]: Leg) => Math.atan2(d.y - c.y, d.x - c.x);
const pathOf = ([a, b, c, d]: Leg) => `M ${a === START ? `${AFAR.x} ${AFAR.y} L ` : ""}${a.x} ${a.y} C ${b.x} ${b.y} ${c.x} ${c.y} ${d.x} ${d.y}`;

export type MapScene = {
  /** One for each finished loop, the first one first. */
  stops: Point[];
  /** SVG paths between them, the last one ending at the ship. Empty: nothing flown yet. */
  legs: string[];
  /** `turn`: degrees, nose first. */
  ship: Point & { turn: number };
  /** What the camera pulls back from: the planet the home map is over, or the hole. */
  over: Point & { radius: number };
};

/** A loop is drawn at the first of its planets, the one the home map flew over. `first`: loop 1's planets, for a team that has them picked. */
export function mapOf(team: Voyage, first: readonly number[]): MapScene {
  const loops = finished(team);
  const legs: Leg[] = [];
  for (const { planets } of loops) {
    const all = STOPS[planets[0] - 1];
    const free = all.filter((place) => !legs.some(([, , , end]) => end === place));
    legs.push(flyTo(free.length > 0 ? free : all, legs, 3));
  }
  const stops = legs.map(([, , , end]) => end);
  const now = goalOf(team, first)[0] ?? loops.at(-1)?.planets[0] ?? 1;
  const berths = team.stuck ? [MAP_HOLE.ship] : BERTHS[now - 1];
  if (loops.length > 0) legs.push(flyTo(berths, legs, 5));
  const last = legs.at(-1);
  return {
    stops,
    legs: legs.map(pathOf),
    ship: last ? { ...last[3], turn: Math.round((headingOf(last) * 180) / Math.PI) } : { ...(team.stuck ? MAP_HOLE.ship : FIRST_BERTH), turn: -24 },
    over: team.stuck ? MAP_HOLE : mapPlanet(now),
  };
}
