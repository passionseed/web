/**
 * The way through space that a flight takes: one smooth curve. It swings round each planet on the way, as a real ship
 * would, and ends flying straight at the last one. The rocket's nose is this curve's direction and nothing else (Big, 27
 * Dec: "the trajectory of the rocket, it facing weirdly"), and the dashes are drawn on this same curve.
 */
import { across, add, apart, cross, dot, ease, less, mix, size, times, unit, type Vec } from "./space";

export type Body = { at: Vec; radius: number };
export type Path = {
  /** The same distance apart, first to last. */
  points: Vec[];
  /** How far along, in points, the ship is at its nearest to each stop. */
  passes: number[];
  /** Which side of a stop the ship goes round, seen from the stop. Null at the last one: there it flies straight in. */
  sides: (Vec | null)[];
};

/** How many of a planet's radii from its middle the ship goes round it, and stops before it. */
const ROUND = 2.2;
export const BEFORE = 2.4;
/** Other planets are given this much room. */
const ROOM = 1.5;
/** Points between two stops while the curve is shaped. */
const SHAPE = 90;
/** Space between two points of the finished curve. */
export const STEP = 0.5;

/** Which side of a planet to go round: the outside of the turn, so the planet lies inside it. */
function outsideOf(before: Vec, planet: Vec, after: Vec): Vec {
  const [back, on] = [unit(less(before, planet)), unit(less(after, planet))];
  const corner = times(add(back, on), -1);
  // Nearly straight on: pass on the side away from us, so the planet never comes between.
  const side = across({ x: 0, y: -0.4, z: 1 }, unit(less(on, back)));
  return unit(add(corner, unit(side), Math.max(0, 0.7 - size(corner))));
}

/** A point the curve goes through, which way it goes there, and how far that holds. */
type Knot = { at: Vec; way: Vec; reach: number };

/** `from`: where the ship is. `stops`: the planets it flies to, in order. `others`: whatever else is in the sky. */
export function pathThrough(from: Vec, stops: readonly Body[], others: readonly Body[]): Path {
  const knots: Knot[] = [];
  const sides: (Vec | null)[] = [];
  stops.forEach(({ at, radius }, i) => {
    const before = i === 0 ? from : stops[i - 1].at;
    if (i === stops.length - 1) {
      const way = unit(less(at, knots.at(-1)?.at ?? from));
      knots.push({ at: add(at, way, -radius * BEFORE), way, reach: radius * 3 });
      sides.push(null);
      return;
    }
    const after = stops[i + 1].at;
    const out = outsideOf(before, at, after);
    const straight = across(less(unit(less(after, at)), unit(less(before, at))), out);
    // Right back the way it came: any way round will do.
    const way = size(straight) > 0.05 ? unit(straight) : unit(cross(out, { x: 0, y: 1, z: 0 }));
    knots.push({ at: add(at, out, radius * ROUND), way, reach: radius * ROUND * 1.5 });
    sides.push(out);
  });
  const chain = [...leave(from, knots[0].at, others), ...knots];
  let points: Vec[] = [];
  chain.slice(0, -1).forEach((a, i) => {
    const b = chain[i + 1];
    const far = size(less(b.at, a.at)) * 0.45;
    const [c, d] = [add(a.at, a.way, Math.min(far, a.reach)), add(b.at, b.way, -Math.min(far, b.reach))];
    for (let k = i === 0 ? 0 : 1; k <= SHAPE; k++) points.push(bezier(a.at, c, d, b.at, k / SHAPE));
  });
  points = relax(points, [...stops, ...others]);
  return { ...evenly(points, stops), sides };
}

/** Off from the planet the ship waits at: straight to the first stop, or round that planet first if it is in the way. */
function leave(from: Vec, to: Vec, bodies: readonly Body[]): Knot[] {
  const home = nearest(from, bodies);
  const [up, way] = [unit(less(from, home.at)), unit(less(to, from))];
  const high = size(less(from, home.at));
  const reach = home.radius * 1.2;
  if (high > home.radius * 3 || dot(way, up) > -0.1) return [{ at: from, way, reach: 14 }];
  const side = unit(across(way, up));
  const turn = add(home.at, unit(add(side, up, 0.35)), Math.max(high, home.radius * 1.9));
  return [
    { at: from, way: unit(add(side, up, 0.3)), reach: high * 0.5 },
    { at: turn, way: unit(across(unit(less(to, turn)), unit(less(turn, home.at)))), reach },
  ];
}

export const nearest = (to: Vec, bodies: readonly Body[]): Body => bodies.reduce((best, one) => (size(less(one.at, to)) - one.radius < size(less(best.at, to)) - best.radius ? one : best));

const bezier = (a: Vec, b: Vec, c: Vec, d: Vec, t: number): Vec => {
  const [ab, bc, cd] = [mix(a, b, t), mix(b, c, t), mix(c, d, t)];
  return mix(mix(ab, bc, t), mix(bc, cd, t), t);
};

/** Takes the last corners out, and keeps clear of every planet. The ends stay. */
function relax(points: Vec[], all: readonly Body[]): Vec[] {
  let line = points;
  const bodies = all.filter(({ at, radius }) => points.some((point) => size(less(point, at)) < radius * ROOM * 2));
  // First clear of the planets, then only smooth.
  for (let round = 0; round < 150; round++) {
    line = line.map((at, i) => {
      if (i === 0 || i > line.length - 3) return at;
      const smooth = mix(at, mix(line[i - 1], line[i + 1], 0.5), 0.6);
      return round > 125 ? smooth : bodies.reduce((free, { at: middle, radius }) => {
        const away = less(free, middle);
        const least = radius * ROOM;
        return size(away) < least ? add(free, unit(away), (least - size(away)) * 0.3) : free;
      }, smooth);
    });
  }
  return line;
}

function evenly(line: readonly Vec[], stops: readonly Body[]): Pick<Path, "points" | "passes"> {
  const points: Vec[] = [line[0]];
  let left = STEP;
  for (let i = 1; i < line.length; i++) {
    let at = line[i - 1];
    let long = size(less(line[i], at));
    while (long >= left) {
      at = add(at, unit(less(line[i], at)), left);
      points.push(at);
      long -= left;
      left = STEP;
    }
    left -= long;
  }
  let since = 0;
  const passes = stops.map(({ at }, i) => {
    if (i === stops.length - 1) return points.length - 1;
    // The nearest point after the last stop, before the way leads to the next one.
    let best = since;
    for (let k = since; k < points.length; k++) if (size(less(points[k], at)) < size(less(points[best], at))) best = k;
    since = best;
    return best;
  });
  return { points, passes };
}

const pointOf = (points: readonly Vec[], at: number): Vec => {
  const k = Math.min(points.length - 1.001, Math.max(0, at));
  const i = Math.floor(k);
  return mix(points[i], points[i + 1], k - i);
};
export const pointAt = ({ points }: Path, at: number): Vec => pointOf(points, at);
/** The way the ship flies there, from `reach` points before to as many after. */
export function headingAt({ points }: Path, at: number, reach = 2): Vec {
  const [a, b] = [Math.max(0, at - reach), Math.min(points.length - 1, at + reach)];
  return unit(less(pointOf(points, b), pointOf(points, a)));
}

/** The most the ship turns in a second, in radians. */
const TURN = 1.7;
/** It brakes for a stop over this many points, and is this slow, against full speed, right at it. */
const BRAKE = 70;
const CRAWL = 0.03;
/** How far along the ship is at every frame, in points: slower round a planet, gentle at both ends, and nearly still at each of `halts`. */
export function paceOf(path: Path, bodies: readonly Body[], halts: readonly number[], seconds: number, framesASecond: number): number[] {
  const { points } = path;
  const frames = Math.round(seconds * framesASecond) + 1;
  const steps = points.map((at, i) => {
    const near = Math.min(...bodies.map(({ at: middle, radius }) => size(less(at, middle)) / radius));
    const ends = 0.1 + 0.9 * ease(0.2 + Math.min(i, points.length - 1 - i) / 80);
    // The same braking all the way, as a real ship does it.
    const gentle = Math.min(ends, ...halts.map((halt) => Math.max(CRAWL, Math.sqrt(Math.abs(i - halt) / BRAKE))));
    return { slow: 1 / ((0.35 + 0.65 * ease((near - 2) / 9)) * gentle), turn: apart(headingAt(path, i - 1), headingAt(path, i + 1)) / 2 / TURN };
  });
  // As fast as it can be everywhere for the whole way to take this long, but no faster than it can turn.
  const timeAt = (k: number, unhurried: number) => Math.max(steps[k].slow * unhurried, steps[k].turn);
  let [low, high] = [0, seconds];
  for (let round = 0; round < 40; round++) {
    const middle = (low + high) / 2;
    if (steps.reduce((sum, _, k) => sum + timeAt(k, middle), 0) > seconds) high = middle;
    else low = middle;
  }
  const until = [0];
  for (let i = 1; i < steps.length; i++) until.push(until[i - 1] + timeAt(i, high));
  const all = until[until.length - 1];
  let k = 0;
  return Array.from({ length: frames }, (_, i) => {
    const want = (i / (frames - 1)) * all;
    while (k < until.length - 2 && until[k + 1] < want) k++;
    return k + Math.min(1, (want - until[k]) / (until[k + 1] - until[k]));
  });
}
