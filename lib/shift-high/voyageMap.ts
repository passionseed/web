/**
 * The whole map: all seven planets at once, the ship, and one loop's way: where the team came from, where it is and
 * where it goes next. Older loops are in the log; all their lines at once were a tangle (Big, 27 Dec: "so messy lol",
 * "show the trajectory so we know how we are gonna move from what planet to what planet"). Pure numbers, no React.
 *
 * A planet keeps its place, whoever looks and however far they are: it is a map. The places follow no order, because
 * planets are knowledge to use and not steps. Everything is measured in hundredths of the map's width, down as well as
 * across, so the drawing keeps its shape on every screen. Only names have a size of their own, in pixels.
 *
 * It is seen from high above (Big, 28 Dec: "bird's eye view. See your progress in the whole"): every globe whole and
 * small, with much sky in between, and all of it on one screen.
 */
import { finished, isGuided, openLoop, type Voyage } from "./voyage";
import { VOYAGE_CHOICES } from "./voyageChoices";
import { airOf, bestOf, type Blob, type Box, choicesFor, headingOf, type Point, type Round, type Route, routeOf, type Sky } from "./voyageRoute";

export type { Point } from "./voyageRoute";
export const MAP_HEIGHT = 136;
/** The narrowest the map is ever drawn, in pixels (map.module.css). Names take the most room there. */
const MAP_MIN_WIDTH = 318;

export type MapPlanet = Point & {
  n: number;
  /** Globe only. */
  radius: number;
};

export const MAP_PLANETS: readonly MapPlanet[] = [
  { n: 1, x: 70, y: 107, radius: 5.4 },
  { n: 2, x: 24, y: 7, radius: 3 },
  { n: 3, x: 31, y: 117.5, radius: 3.8 },
  { n: 4, x: 85, y: 67, radius: 2.6 },
  { n: 5, x: 19, y: 77, radius: 10 },
  { n: 6, x: 38, y: 40, radius: 4.6 },
  { n: 7, x: 77, y: 18, radius: 7 },
];
const mapPlanet = (n: number): MapPlanet => MAP_PLANETS[n - 1];

/** The black hole. It is on the map only while the team is in it. */
export const MAP_HOLE = { x: 46, y: 98, radius: 6 } as const;
/** Before its first loop a team waits here, low on the right: from here its way is one sweep over the first planet. */
const START: Point = { x: 92, y: 129 };

/** Saturn's ring reaches past its globe. */
const RING = 2;
const reach = ({ n, radius }: MapPlanet) => (n === 6 ? radius * RING : radius);

/** The room a name may take at the narrowest: the longest one. With the loops under it, it may have to move (voyageNames.ts). */
const px = (v: number) => (v * 100) / MAP_MIN_WIDTH;
const NAME = { width: px(88), height: px(24), gap: px(4) };
export function nameBox(planet: MapPlanet): Box {
  const top = planet.y + planet.radius + NAME.gap;
  return { left: planet.x - NAME.width / 2, right: planet.x + NAME.width / 2, top, bottom: top + NAME.height };
}

/** Around a planet the way only passes by. */
const AIR = 2.4;
/** Round a planet the way keeps this far from its middle: wide, but next to it. */
const roomOf = (planet: MapPlanet): number => ({ 6: 12.5 })[planet.n] ?? Math.min(planet.radius * 1.3 + 3.8, planet.radius + 6);
const roundOf = (at: Place["at"]): Round => {
  if (at === "hole") return { ...MAP_HOLE, room: 11.5 };
  const planet = mapPlanet(at as number);
  return { ...planet, room: roomOf(planet) };
};
/** What a way through some places keeps off. */
function skyFor(at: readonly Place["at"][]): Sky {
  const [to, others] = [MAP_PLANETS.filter(({ n }) => at.includes(n)), MAP_PLANETS.filter(({ n }) => !at.includes(n))];
  const blobs = others.flatMap((planet): Blob[] => {
    const box = nameBox(planet);
    const [top, bottom] = [planet.y - planet.radius, box.bottom];
    return [{ x: planet.x, y: (top + bottom) / 2, wide: Math.max(NAME.width / 2, reach(planet)) + AIR, high: (bottom - top) / 2 + AIR }];
  });
  return { discs: to.map((planet) => ({ ...planet, radius: planet.radius * (planet.n === 6 ? 1.7 : 1) })), boxes: to.map(nameBox), blobs, width: 100, height: MAP_HEIGHT };
}

/** A stop on the way: a planet's number, "start" before the first loop, or "hole". `along`: where on the route, in points. */
export type Place = Point & { at: number | "start" | "hole"; along: number };
export type Way = {
  /** In the order they are flown. */
  places: Place[];
  /** The one line all of it is on. The map draws it and the ship flies it. */
  route: Route;
  /** Where the ship is, in `places`. The way before it is flown, the way after it is still ahead. */
  here: number;
  ship: Point & { /** Degrees, nose first. */ turn: number; along: number };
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

/** How far off the ship comes in from when its way begins at a planet. */
const FROM_AFAR = 26;
/** Ways to come in, away from the next planet. */
const WAYS_IN = [0, 0.9, -0.9];
const within = (v: number, most: number) => Math.min(most - 6, Math.max(6, v));

/** What a way through some places is made of. */
export function planOf(at: readonly Place["at"][]): { starts: Point[]; rounds: Round[]; sky: Sky } {
  const [first, ...rest] = at;
  const sky = skyFor(at);
  if (first === "start") return { starts: [START], rounds: rest.map(roundOf), sky };
  // It comes in to the first planet from open sky, so that one is passed like any other.
  const rounds = at.map(roundOf);
  const [begin, next] = [rounds[0], rounds[1] ?? { x: 50, y: MAP_HEIGHT / 2 }];
  const away = Math.atan2(begin.y - next.y, begin.x - next.x);
  const far = begin.room + FROM_AFAR;
  return { starts: WAYS_IN.map((turn) => ({ x: within(begin.x + Math.cos(away + turn) * far, 100), y: within(begin.y + Math.sin(away + turn) * far, MAP_HEIGHT) })), rounds, sky };
}
export const wayKey = (at: readonly Place["at"][]): string => at.map((one) => (typeof one === "number" ? one : one[0])).join("");

/** The way through some places. The best choice for each was worked out beforehand (scripts/shift-high/voyage-ways.ts). */
export function wayThrough(at: readonly Place["at"][], here: number): Way {
  if (at.length === 1 && at[0] === "start") {
    return { places: [{ ...START, at: "start", along: 0 }], route: { points: [START], passes: [], sides: [] }, here: 0, ship: { ...START, turn: -90, along: 0 } };
  }
  const { starts, rounds, sky } = planOf(at);
  const choice = VOYAGE_CHOICES[wayKey(at)] ?? bestOf(starts, rounds, sky, choicesFor(rounds.length, starts.length, false)).choice;
  const route = routeOf(starts, rounds, sky, choice)!;
  const alongs = at[0] === "start" ? [0, ...route.passes] : route.passes;
  const places = at.map((one, i) => ({ ...route.points[alongs[i]], at: one, along: alongs[i] }));
  const turn = Math.round((headingOf(route.points, alongs[here], 4) * 180) / Math.PI);
  return { places, route, here, ship: { x: places[here].x, y: places[here].y, turn, along: alongs[here] } };
}

/** The way of the loop being flown, or of the last one. `first`: loop 1's planets, for a team that has them picked. */
export function wayOf(team: Voyage, first: readonly number[]): Way {
  const { at, here } = stopsOf(team, first);
  return wayThrough(at, here);
}

/** A piece of the way as an SVG path. */
export const pathOf = ({ points }: Route, from: number, to: number): string =>
  points.slice(from, to + 1).filter((_, i, all) => i % 3 === 0 || i === all.length - 1).map(({ x, y }, i) => `${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`).join(" ");
