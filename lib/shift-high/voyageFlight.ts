/**
 * Flying the map: the same picture with depth. Every planet hangs at its own distance, so when the camera follows the
 * rocket the next planet grows from a dot to a world and the last one falls behind (Big, 27 Dec: "when moving follow the
 * rocket so the stars should change size like we are going in depth"). Pure numbers; Flight.tsx draws them.
 *
 * Space is measured like the map. Seen from `MAP_VIEW` every planet and every line lands exactly where the map has it.
 */
import { across, add, apart, cross, dot, ease, less, mix, size, times, unit, type Vec } from "./space";
import { finished, openLoop, type Voyage } from "./voyage";
import { MAP_HEIGHT, MAP_HOLE, MAP_PLANETS, type Place, type Point, type Way } from "./voyageMap";
import { type Body, headingAt, nearest, paceOf, type Path, pathThrough, pointAt } from "./voyagePath";

/** `up`: which way is up in the picture. */
export type Camera = { at: Vec; aim: Vec; up: Vec };

/** How strongly things shrink with distance: at this depth one unit of space is one unit of the map. */
const LENS = 100;
const UP: Vec = { x: 0, y: -1, z: 0 };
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

/** Right above a world, the way the home sky shows it, seen the way `like` looks. */
const HOVER = { radius: 60, below: 38 };
function hover(body: Body, like: Pick<Camera, "at" | "aim" | "up">): Camera {
  const forward = unit(less(like.aim, like.at));
  const up = unit(across(like.up, forward));
  const depth = (body.radius * LENS) / HOVER.radius;
  const at = add(add(body.at, forward, -depth), up, (HOVER.below * depth) / LENS);
  return { at, aim: add(at, forward, 100), up };
}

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
};
export type Flight = { frames: Frame[]; path: Path };
/** "tour": from the whole map along the way and back out. "hop": from over one world to over the next. "out": from over a world to the whole map. */
export type Trip = { kind: "tour" | "hop"; from: number; to: number } | { kind: "out"; over: Place["at"] };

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

/** A trip, worked out before it starts. */
export function flightOf(way: Way, trip: Trip): Flight {
  if (trip.kind === "out") return pullBack(way, trip.over);
  const stops = way.places.slice(trip.from + 1, trip.to + 1).flatMap(({ at }) => bodyAt(at) ?? []);
  const path = pathThrough(lift(way.places[trip.from], way.places[trip.from].depth), stops, BODIES);
  const flying = LEG * stops.length + ROUND * (stops.length - 1);
  const chase = follow(path, stops, flying);
  const [first, last] = [chase[0], chase[chase.length - 1]];
  /** The still view a trip begins or ends with. Null: right behind the rocket. */
  const stillAt = (place: number, camera: Camera): Camera | null => {
    if (trip.kind === "tour") return isFar(camera, MAP_VIEW) ? null : MAP_VIEW;
    const body = bodyAt(way.places[place].at);
    return body && hover(body, camera);
  };
  const begin = stillAt(trip.from, first.camera);
  const finish = stillAt(trip.to, last.camera);
  const fades = trip.kind === "tour" && !finish;
  const arrived = OFF + flying;
  const count = (arrived + (fades ? DRIFT : LEAD_OUT)) * FRAMES_A_SECOND;
  const frames = Array.from({ length: Math.round(count) }, (_, i) => {
    const t = i / FRAMES_A_SECOND;
    const frame = chase[Math.min(chase.length - 1, Math.max(0, i - OFF * FRAMES_A_SECOND))];
    const into = begin ? ease(t / LEAD_IN) : 1;
    const out = finish ? ease((t - arrived) / (LEAD_OUT - SETTLE)) : 0;
    let { camera } = frame;
    if (begin && into < 1) camera = between(begin, camera, into);
    if (finish && out > 0) camera = between(camera, finish, out);
    return { ...frame, leg: frame.leg + trip.from, camera, close: trip.kind === "tour" ? Math.min(into, 1 - out) : 1 };
  });
  return { frames, path };
}

const lookOf = ({ at, aim }: Camera): Vec => unit(less(aim, at));
/** Two views so different that the camera would have to swing right round, past empty sky. Then the pictures fade into each other. */
const isFar = (a: Camera, b: Camera): boolean => apart(lookOf(a), lookOf(b)) > 1.2 || apart(a.up, b.up) > 1.6;

const LOOK_AT = 100;
function between(a: Camera, b: Camera, k: number): Camera {
  const at = mix(a.at, b.at, k);
  return { at, aim: add(at, unit(mix(lookOf(a), lookOf(b), k)), LOOK_AT), up: unit(mix(a.up, b.up, k)) };
}

function pullBack(way: Way, over: Place["at"]): Flight {
  const { x, y, depth } = way.places[way.here];
  const body = bodyAt(over);
  const from = body ? hover(body, MAP_VIEW) : MAP_VIEW;
  const turn = (way.ship.turn * Math.PI) / 180;
  const ship = lift({ x, y }, depth);
  const next = way.places[way.here + 1] && bodyAt(way.places[way.here + 1].at);
  const path = next ? pathThrough(ship, [next], BODIES) : { points: [ship, ship], passes: [0], sides: [null] };
  const still = { ship, nose: { x: Math.cos(turn), y: Math.sin(turn), z: 0 }, close: 0, leg: way.here, along: 0 };
  const count = Math.round(PULL_BACK * FRAMES_A_SECOND);
  return { path, frames: Array.from({ length: count + 1 }, (_, i) => ({ ...still, camera: between(from, MAP_VIEW, ease(i / count)) })) };
}

/** The camera behind the rocket. The rocket always points the way it flies; only the camera cares for the planets. */
function follow(path: Path, stops: readonly Body[], seconds: number): Frame[] {
  const pace = paceOf(path, stops, seconds, FRAMES_A_SECOND);
  const lag = 1 - Math.exp(-FOLLOW / FRAMES_A_SECOND);
  let ahead = headingAt(path, 0);
  // It leaves belly first too: the planet it waited at never stands between the camera and the rocket.
  const home = nearest(path.points[0], BODIES);
  const near = size(less(path.points[0], home.at)) < home.radius * 4;
  let back = unit(across(add(near ? unit(less(path.points[0], home.at)) : path.sides[0] ?? OURS, unit(OURS), 0.5), ahead));
  let look: Vec | null = null;
  const ships = pace.map((along) => pointAt(path, along));
  return pace.map((along, i) => {
    const ship = ships[i];
    // The way it really moves, frame by frame. Standing still, the way it will go or came.
    const moved = less(ships[Math.min(ships.length - 1, i + 2)], ships[Math.max(0, i - 2)]);
    const nose = size(moved) > 0.02 ? unit(moved) : headingAt(path, along);
    ahead = unit(mix(ahead, nose, lag));
    const leg = path.passes.findIndex((pass) => along <= pass);
    // It goes round a planet belly first, so the planet passes below it and not off the side of a narrow screen.
    // Not before it has left the last planet behind, or that one would come in between.
    const left = leg === 0 || size(less(ship, stops[leg - 1].at)) > stops[leg - 1].radius * CLEAR;
    const side = across((left && path.sides[leg]) || back, ahead);
    back = unit(across(size(side) > 0.2 ? mix(back, unit(side), ROLL / FRAMES_A_SECOND) : back, ahead));
    const at = outside(add(add(ship, ahead, -BEHIND), back, ABOVE), 1.35);
    const planet = stops[leg];
    const wish = glance(unit(less(ship, at)), unit(less(planet.at, at)));
    look = look ? unit(mix(look, wish, Math.min(lag, TURN / FRAMES_A_SECOND / Math.max(0.001, apart(look, wish))))) : wish;
    return { camera: { at, aim: add(at, look, LOOK_AT), up: unit(add(ahead, back)) }, ship, nose, close: 1, leg, along };
  });
}

/** Half way from the rocket to the planet, so both are in the picture, but never so far that the rocket leaves it. */
function glance(ship: Vec, planet: Vec): Vec {
  const far = apart(ship, planet);
  const side = unit(across(planet, ship));
  const turn = Math.min(far / 2, GLANCE);
  return unit(add(times(ship, Math.cos(turn)), side, Math.sin(turn)));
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

/** What to fly when a loop has just begun (to its first planet) or just ended (from its first planet to its last). Null: the ship stays where it is. */
export function hopOf(team: Voyage, way: Way): Trip | null {
  const planets = finished(team).at(-1)?.planets.length ?? 1;
  const from = openLoop(team) ? 0 : way.here - (planets - 1);
  return way.here > from ? { kind: "hop", from, to: way.here } : null;
}

export const placeName = (at: Place["at"], nameOf: (n: number) => string): string | null => {
  if (at === "start") return null;
  return at === "hole" ? "หลุมดำ" : nameOf(at);
};
