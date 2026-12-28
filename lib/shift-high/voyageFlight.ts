/**
 * Flying the map: the same picture with depth. Every planet hangs at its own distance, so when the camera follows the
 * rocket the next planet grows from a dot to a world and the last one falls behind (Big, 27 Dec: "when moving follow the
 * rocket so the stars should change size like we are going in depth"). Pure numbers; Flight.tsx draws them.
 *
 * Space is measured like the map. Seen from `MAP_VIEW` every planet and every line lands exactly where the map has it.
 */
import { across, add, apart, cross, dot, ease, less, mix, size, times, turn, unit, type Vec } from "./space";
import { finished, openLoop, type Voyage } from "./voyage";
import { MAP_HEIGHT, MAP_HOLE, MAP_PLANETS, type Place, type Point, type Way } from "./voyageMap";
import { BEFORE, type Body, headingAt, nearest, paceOf, type Path, pathThrough, pointAt } from "./voyagePath";

/** `up`: which way is up in the picture. */
export type Camera = { at: Vec; aim: Vec; up: Vec };

/** How strongly things shrink with distance: at this depth one unit of space is one unit of the map. */
const LENS = 100;
const UP: Vec = { x: 0, y: -1, z: 0 };
/** How far off a camera's `aim` is put. */
const LOOK_AT = 100;
export const MAP_VIEW: Camera = { at: { x: 0, y: 0, z: 0 }, aim: { x: 0, y: 0, z: 150 }, up: UP };

const lift = ({ x, y }: Point, depth: number): Vec => ({ x: ((x - 50) * depth) / LENS, y: ((y - MAP_HEIGHT / 2) * depth) / LENS, z: depth });

const bodyOf = (one: Point & { radius: number; depth: number }): Body => ({ at: lift(one, one.depth), radius: (one.radius * one.depth) / LENS });
export const BODIES: readonly (Body & { n: number })[] = MAP_PLANETS.map((planet) => ({ n: planet.n, ...bodyOf(planet) }));
export const HOLE_BODY = bodyOf(MAP_HOLE);
const bodyAt = (at: Place["at"]): Body | null => {
  if (at === "start") return null;
  return at === "hole" ? HOLE_BODY : BODIES[at - 1];
};

/** Where a camera sees a point, from the middle of the picture, in the map's units. `depth` under 1: behind us. */
export type Seen = Point & { depth: number; /** Map units for one unit of space, there. */ scale: number };
export function eyeOf({ at, aim, up }: Camera): (point: Vec) => Seen {
  const forward = unit(less(aim, at));
  const right = unit(cross(forward, up));
  const down = cross(forward, right);
  return (point) => {
    const to = less(point, at);
    const depth = dot(to, forward);
    const scale = LENS / Math.max(depth, 0.001);
    return { x: dot(to, right) * scale, y: dot(to, down) * scale, depth, scale };
  };
}

/** Where a world stands in a still picture: how large its globe is, and how far under the middle, in the map's units. */
type Pose = { radius: number; y: number };
/** The camera that sees a world so, looking the way `like` looks. */
function facing(body: Body, like: Pick<Camera, "at" | "aim" | "up">, { radius, y }: Pose): Camera {
  const forward = lookOf(like);
  const up = unit(across(like.up, forward));
  const depth = (body.radius * LENS) / radius;
  const at = add(add(body.at, forward, -depth), up, (y * depth) / LENS);
  return { at, aim: add(at, forward, LOOK_AT), up };
}
/** Right above a world, the way the home sky shows it. */
const HOVER: Pose = { radius: 60, y: 38 };

/** A stop to read: the planet stands high in the picture, the rocket waits right below it, and the words go under both. */
const STOP: Pose = { radius: 12, y: -50 };
/** Between the middles of the two, in radii of the planet. As far off as the last planet, which the ship flies straight at. */
const WAITS = BEFORE - 0.05;
/** Seconds for the camera to come round to that picture, and to go on from it. */
const TO_STOP = 1.7;
const FROM_STOP = 1.5;
/** And this long before a stop it starts to move to that side. */
const LEAN = 2.6;

export type Frame = {
  camera: Camera;
  ship: Vec;
  /** Which way it flies. */
  nose: Vec;
  /** 0: seen from the whole map. 1: right behind the rocket. */
  close: number;
  /** The leg being flown, in `way.legs`. */
  leg: number;
  /** How far along `Flight.path` the ship is, in points. */
  along: number;
  /** Up to where the way ahead is shown, in the same points: the next stop. */
  until: number;
  /** 1: the still picture of a stop. */
  stop: number;
};
export type Flight = {
  frames: Frame[];
  path: Path;
  /** The frame each stop waits at, in order. */
  holds: number[];
};
/** From one place on the way to another. `halts`: the places where the ship waits until someone taps, `to` the last of them. */
export type Hop = { kind: "hop"; from: number; to: number; halts: readonly number[] };
/** "tour": from the whole map along the way, without a stop, and back out. "hop": from over the world the home sky shows. "out": from over a world to the whole map. */
export type Trip = { kind: "tour"; from: number; to: number } | Hop | { kind: "out"; over: Place["at"] };

export const FRAMES_A_SECOND = 60;
/** Seconds: for each planet, and more for each one it swings round. */
const LEG = 3;
const ROUND = 1.4;
const LEAD_IN = 2;
/** The ship starts while the camera is still coming down to it. */
const OFF = 1.2;
const LEAD_OUT = 3;
/** Still at the end, so the last turn has time to finish. */
const SETTLE = 0.6;
/** How long the camera hangs on at the last planet before the picture fades. */
const DRIFT = 0.8;
const PULL_BACK = 2.6;
/**
 * The camera's place: behind the rocket and well above its back, so its side shows and one can see which way it flies.
 * Up in the picture is the way ahead: the rocket flies up the screen, to the planet above it.
 */
const BEHIND = 12;
const ABOVE = 20;
/** The most the camera looks away from the rocket, to the planet it flies to, in radians. */
const GLANCE = 0.42;
/** How quickly the camera comes round, a second. Slower than the rocket, so one sees the rocket lean into a turn first. */
const FOLLOW = 6;
/** The most its view turns in a second, in radians: no faster than an eye can follow. */
const TURN = 1.9;
/** And how quickly it rolls over for the next planet. */
const ROLL = 1.5;
/** It has left a planet behind at this many of its radii. */
const CLEAR = 4;
/** Our side of the map, and a little up: where the camera is when there is nothing to go round. */
const OURS: Vec = { x: 0, y: -0.4, z: -1 };

/** A stop on the way takes this much longer: braking, and getting off again. */
const BRAKING = 1.2;

/** A trip, worked out before it starts. `pose`: where a planet stands on this screen while the ship waits at it. */
export function flightOf(way: Way, trip: Trip, pose: Pose = STOP): Flight {
  if (trip.kind === "out") return pullBack(way, trip.over);
  const halts = trip.kind === "hop" ? trip.halts : [];
  // The ship is at the first stop already: it comes in to it from a little way off.
  const waiting = halts.includes(trip.from);
  const begins = trip.from + (waiting ? 0 : 1);
  const stops = way.places.slice(begins, trip.to + 1).flatMap(({ at }) => bodyAt(at) ?? []);
  const start = way.places[trip.from];
  const path = pathThrough(waiting ? approachTo(stops[0], stops[1]) : offFrom(start, trip.kind), stops, BODIES);
  const flying = LEG * stops.length + ROUND * (stops.length - 1) + BRAKING * Math.max(0, halts.length - 1);
  const { chase, waits } = follow(path, stops, halts.map((place) => place - begins), flying, pose);
  const [first, last] = [chase[0], chase[chase.length - 1]];
  const mapFrom = (camera: Camera) => (isFar(camera, MAP_VIEW) ? null : MAP_VIEW);
  const over = bodyAt(start.at);
  /** The still views a trip begins and ends with. Null: right behind the rocket. A hop ends in the picture of its last stop. */
  const begin = trip.kind === "tour" ? mapFrom(first.camera) : over && facing(over, first.camera, HOVER);
  const finish = trip.kind === "tour" ? mapFrom(last.camera) : null;
  const arrived = OFF + flying;
  const after = finish ? LEAD_OUT : DRIFT;
  const count = Math.round((arrived + (trip.kind === "tour" ? after : 0)) * FRAMES_A_SECOND) + 1;
  const off = Math.round(OFF * FRAMES_A_SECOND);
  const frames = Array.from({ length: count }, (_, i) => {
    const t = i / FRAMES_A_SECOND;
    const frame = chase[Math.min(chase.length - 1, Math.max(0, i - off))];
    const into = begin ? ease(t / LEAD_IN) : 1;
    const away = finish ? ease((t - arrived) / (LEAD_OUT - SETTLE)) : 0;
    let { camera } = frame;
    if (begin && into < 1) camera = between(begin, camera, into);
    if (finish && away > 0) camera = between(camera, finish, away);
    return { ...frame, leg: frame.leg + begins - 1, camera, close: trip.kind === "tour" ? Math.min(into, 1 - away) : 1 };
  });
  return { frames, path, holds: waits.map((wait) => Math.min(count - 1, wait + off)) };
}

/** Where the ship sets off. On the map it is where the map shows it; over a world it keeps a little further off, so it can turn in a wide curve. */
function offFrom(start: Place, kind: "tour" | "hop"): Vec {
  const at = lift(start, start.depth);
  const body = bodyAt(start.at);
  if (kind === "tour" || !body) return at;
  const away = less(at, body.at);
  return add(body.at, unit(away), Math.max(size(away), body.radius * 2));
}

/** Ways to come in to a planet the ship is at already, the best first: from our side, and from around it. */
const WAYS_IN: readonly Vec[] = [OURS, { x: 0, y: 1, z: -0.3 }, { x: 1, y: 0, z: -0.3 }, { x: -1, y: 0, z: -0.3 }, { x: 0, y: -1, z: -0.3 }, { x: 0, y: 0, z: 1 }];
const FROM_AFAR = 7;
/** Open sky to come from: away from the next planet, so the ship goes on without turning back. */
function approachTo(body: Body, next: Body | undefined): Vec {
  const ways = next ? [less(body.at, next.at), ...WAYS_IN] : WAYS_IN;
  const from = ways.map((way) => add(body.at, unit(way), body.radius * FROM_AFAR));
  const isFree = (at: Vec) => [0.4, 0.7, 1].every((k) => BODIES.every((other) => other.at === body.at || size(less(mix(body.at, at, k), other.at)) > other.radius * 2.2));
  return from.find(isFree) ?? from[0];
}

const lookOf = ({ at, aim }: Camera): Vec => unit(less(aim, at));
/** Two views so different that the camera would have to swing right round, past empty sky. Then the pictures fade into each other. */
const isFar = (a: Camera, b: Camera): boolean => apart(lookOf(a), lookOf(b)) > 1.2 || apart(a.up, b.up) > 1.6;

function between(a: Camera, b: Camera, k: number): Camera {
  const at = mix(a.at, b.at, k);
  return { at, aim: add(at, turn(lookOf(a), lookOf(b), k), LOOK_AT), up: turn(a.up, b.up, k) };
}

function pullBack(way: Way, over: Place["at"]): Flight {
  const { x, y, depth } = way.places[way.here];
  const body = bodyAt(over);
  const from = body ? facing(body, MAP_VIEW, HOVER) : MAP_VIEW;
  const heading = (way.ship.turn * Math.PI) / 180;
  const ship = lift({ x, y }, depth);
  const next = way.places[way.here + 1] && bodyAt(way.places[way.here + 1].at);
  const path = next ? pathThrough(ship, [next], BODIES) : { points: [ship, ship], passes: [0], sides: [null] };
  const still = { ship, nose: { x: Math.cos(heading), y: Math.sin(heading), z: 0 }, close: 0, leg: way.here, along: 0, until: path.points.length - 1, stop: 0 };
  const count = Math.round(PULL_BACK * FRAMES_A_SECOND);
  return { path, holds: [], frames: Array.from({ length: count + 1 }, (_, i) => ({ ...still, camera: between(from, MAP_VIEW, ease(i / count)) })) };
}

/**
 * The camera behind the rocket. The rocket always points the way it flies; only the camera cares for the planets.
 * `halts`: which of `stops` the ship waits at. `waits`: the frame of each.
 */
function follow(path: Path, stops: readonly Body[], halts: readonly number[], seconds: number, pose: Pose): { chase: Frame[]; waits: number[] } {
  // First where it would stop, then again from the side the camera turned out to be on: so it never has to swing right round.
  const first = chaseTo(path, stops, seconds, halts.map((stop) => haltAt(path, stops, stop, path.sides[stop] ?? OURS, pose)));
  const waiting = halts.map((stop, k) => haltAt(path, stops, stop, first.backs[first.waits[k]], pose));
  const { chase, waits } = halts.length > 0 ? chaseTo(path, stops, seconds, waiting, true) : first;
  waits.forEach((wait, k) => {
    const view = stopView(path, stops[halts[k]], waiting[k], pose);
    chase.forEach((frame, i) => {
      const t = (i - wait) / FRAMES_A_SECOND;
      const stop = ease(1 + (t < 0 ? t / TO_STOP : -t / FROM_STOP));
      if (stop > frame.stop) chase[i] = { ...frame, stop, camera: between(frame.camera, view, stop) };
    });
  });
  return { chase, waits };
}

/** Right behind the rocket all the way, braking at each of `halts`. `leans`: it moves to the side it will see the next stop from. `backs`: the side it is on. */
function chaseTo(path: Path, stops: readonly Body[], seconds: number, halts: readonly Halt[], leans = false): { chase: Frame[]; waits: number[]; backs: Vec[] } {
  const places = halts.map(({ at }) => at);
  const pace = paceOf(path, stops, places, seconds, FRAMES_A_SECOND);
  const waits = places.map((place) => (place >= path.points.length - 1 ? pace.length - 1 : pace.findIndex((along) => along >= place)));
  const lag = 1 - Math.exp(-FOLLOW / FRAMES_A_SECOND);
  let ahead = headingAt(path, 0);
  const home = nearest(path.points[0], BODIES);
  const isOver = size(less(path.points[0], home.at)) < home.radius * 4;
  let back = unit(across(add(isOver ? unit(less(path.points[0], home.at)) : path.sides[0] ?? OURS, unit(OURS), 0.5), ahead));
  let look: Vec | null = null;
  const backs: Vec[] = [];
  const chase = pace.map((along, i) => {
    const ship = pointAt(path, along);
    // From where it was two frames ago to where it is in two: exactly the way one sees it fly, and the same while it waits.
    const nose = headingAt(path, along, Math.max(1, (pace[Math.min(pace.length - 1, i + 2)] - pace[Math.max(0, i - 2)]) / 2));
    ahead = unit(mix(ahead, nose, lag));
    const leg = path.passes.findIndex((pass) => along <= pass);
    const left = leg === 0 || size(less(ship, stops[leg - 1].at)) > stops[leg - 1].radius * CLEAR;
    const next = waits.findIndex((wait) => i <= wait);
    const near = leans && next >= 0 && i > waits[next] - LEAN * FRAMES_A_SECOND;
    const side = across((near && halts[next].side) || (left && path.sides[leg]) || back, ahead);
    back = unit(across(size(side) > 0.2 ? mix(back, unit(side), ROLL / FRAMES_A_SECOND) : back, ahead));
    backs.push(back);
    const at = outside(add(add(ship, ahead, -BEHIND), back, ABOVE), 1.35);
    const planet = stops[leg];
    const wish = glance(unit(less(ship, at)), unit(less(planet.at, at)));
    look = look ? unit(mix(look, wish, Math.min(lag, TURN / FRAMES_A_SECOND / Math.max(0.001, apart(look, wish))))) : wish;
    return { camera: { at, aim: add(at, look, LOOK_AT), up: unit(add(ahead, back)) }, ship, nose, close: 1, leg, along, until: places[next] ?? path.points.length - 1, stop: 0 };
  });
  return { chase, waits, backs };
}

/** Where on the path the ship waits, and from which side one sees it there. */
type Halt = { at: number; side: Vec };

/** The still picture of a stop: from the side, with the way ahead straight up, so nobody can take the rocket for flying anywhere else. */
function stopView(path: Path, body: Body, { at, side }: Halt, pose: Pose): Camera {
  return facing(body, { at: side, aim: { x: 0, y: 0, z: 0 }, up: headingAt(path, at) }, pose);
}

/** The last point before a planet where the rocket is clear of it in that picture, with the planet right above. `back`: the side the camera would rather be on. */
function haltAt(path: Path, stops: readonly Body[], stop: number, back: Vec, pose: Pose): Halt {
  const body = stops[stop];
  let best: Halt & { below: number } = { at: path.passes[stop], side: back, below: -Infinity };
  for (const wish of [back, times(back, -1)]) {
    for (let at = path.passes[stop]; at >= (path.passes[stop - 1] ?? 0); at--) {
      const ahead = headingAt(path, at);
      const off = across(less(pointAt(path, at), body.at), ahead);
      const side = size(off) > body.radius * 0.3 ? times(unit(off), dot(off, wish) < 0 ? -1 : 1) : unit(across(wish, ahead));
      const below = eyeOf(stopView(path, body, { at, side }, pose))(pointAt(path, at)).y - pose.y;
      if (below >= pose.radius * WAITS) return { at, side };
      if (below > best.below) best = { at, side, below };
    }
  }
  return best;
}

/** Half way from the rocket to the planet, so both are in the picture, but never so far that the rocket leaves it. */
function glance(ship: Vec, planet: Vec): Vec {
  const far = apart(ship, planet);
  const side = unit(across(planet, ship));
  const angle = Math.min(far / 2, GLANCE);
  return unit(add(times(ship, Math.cos(angle)), side, Math.sin(angle)));
}

/** True while a planet stands between the camera and a point. */
export function isHidden(see: ReturnType<typeof eyeOf>, point: Vec): boolean {
  const seen = see(point);
  return BODIES.some(({ at, radius }) => {
    const body = see(at);
    return body.depth > radius * 0.5 && body.depth < seen.depth && Math.hypot(body.x - seen.x, body.y - seen.y) < radius * body.scale;
  });
}

/** Never inside a planet: at least `room` of its radii from its middle. */
function outside(at: Vec, room: number): Vec {
  let free = at;
  for (const { at: middle, radius } of BODIES) {
    const away = less(free, middle);
    const least = radius * room;
    if (size(away) < least) free = add(middle, unit(away), least);
  }
  return free;
}

/** Taking off: the way to this loop's planets, with a stop at each. Null: no loop to fly, or the ship is in the black hole. `first`: loop 1's planets, while a team still has to start it. */
export function takeOff(team: Voyage, way: Way, first: readonly number[]): Hop | null {
  const planets = openLoop(team)?.planets ?? first;
  if (team.stuck || planets.length === 0) return null;
  const to = way.places.length - 1;
  const halts = planets.map((_, i) => to - planets.length + 1 + i);
  return { kind: "hop", from: Math.max(0, halts[0] - 1), to, halts };
}
/** Coming back: from a finished loop's first planet through the rest, with one stop at the last. `whole`: from where that loop began, as the map shows it. Null: nothing flown yet, a loop is open, or the ship is in the black hole. */
export function comeBack(team: Voyage, way: Way, whole = false): Hop | null {
  const last = finished(team).at(-1);
  if (!last || openLoop(team) || team.stuck) return null;
  return { kind: "hop", from: whole ? 0 : way.here - (last.planets.length - 1), to: way.here, halts: [way.here] };
}

export const placeName = (at: Place["at"], nameOf: (n: number) => string): string | null => {
  if (at === "start") return null;
  return at === "hole" ? "หลุมดำ" : nameOf(at);
};
