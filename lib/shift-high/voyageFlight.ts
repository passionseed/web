/**
 * Flying the map: the same picture with depth. Every planet hangs at its own distance, so when the camera follows the
 * rocket the next planet grows from a dot to a world and the last one falls behind (Big, 27 Dec: "when moving follow the
 * rocket so the stars should change size like we are going in depth"). Pure numbers; Flight.tsx draws them.
 *
 * Space is measured like the map. Seen from `MAP_VIEW` every planet and every line lands exactly where the map has it.
 */
import { finished, openLoop, type Voyage } from "./voyage";
import { type Leg, MAP_HEIGHT, MAP_HOLE, MAP_PLANETS, type Place, type Point, pointsOf, type Way } from "./voyageMap";

export type Vec = { x: number; y: number; z: number };
export type Camera = { at: Vec; aim: Vec };

const add = (a: Vec, b: Vec, k = 1): Vec => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k });
const less = (a: Vec, b: Vec): Vec => add(a, b, -1);
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z;
const size = (a: Vec) => Math.hypot(a.x, a.y, a.z);
const unit = (a: Vec): Vec => {
  const long = size(a) || 1;
  return { x: a.x / long, y: a.y / long, z: a.z / long };
};
const cross = (a: Vec, b: Vec): Vec => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const mix = (a: Vec, b: Vec, k: number): Vec => add(a, less(b, a), k);
const ease = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * k * (k * (k * 6 - 15) + 10);
};

/** How strongly things shrink with distance: at this depth one unit of space is one unit of the map. */
const LENS = 100;
const DOWN: Vec = { x: 0, y: 1, z: 0 };
export const MAP_VIEW: Camera = { at: { x: 0, y: 0, z: 0 }, aim: { x: 0, y: 0, z: 150 } };

const lift = ({ x, y }: Point, depth: number): Vec => ({ x: ((x - 50) * depth) / LENS, y: ((y - MAP_HEIGHT / 2) * depth) / LENS, z: depth });

export type Body = { at: Vec; radius: number };
const bodyOf = (one: Point & { radius: number; depth: number }): Body => ({ at: lift(one, one.depth), radius: (one.radius * one.depth) / LENS });
export const BODIES: readonly (Body & { n: number })[] = MAP_PLANETS.map((planet) => ({ n: planet.n, ...bodyOf(planet) }));
export const HOLE_BODY = bodyOf(MAP_HOLE);
const bodyAt = (at: Place["at"]): Body | null => {
  if (at === "start") return null;
  return at === "hole" ? HOLE_BODY : BODIES[at - 1];
};

/** Where a camera sees a point, from the middle of the picture, in the map's units. `depth` under 1: behind us. */
export type Seen = Point & { depth: number; /** Map units for one unit of space, there. */ scale: number };
export function eyeOf({ at, aim }: Camera): (point: Vec) => Seen {
  const forward = unit(less(aim, at));
  const right = unit(cross(DOWN, forward));
  const down = cross(forward, right);
  return (point) => {
    const to = less(point, at);
    const depth = dot(to, forward);
    const scale = LENS / Math.max(depth, 0.001);
    return { x: dot(to, right) * scale, y: dot(to, down) * scale, depth, scale };
  };
}

/** A leg of the map, with depth. Straight on the map is straight in space: depth goes by its inverse, as seeing does. */
export function trackOf(leg: Leg, from: Place, to: Place): Vec[] {
  const line = pointsOf(leg);
  return line.map((point, i) => {
    const t = i / (line.length - 1);
    return outside(lift(point, 1 / ((1 - t) / from.depth + t / to.depth)), 1.2);
  });
}
const along = (track: readonly Vec[], t: number): Vec => {
  const at = Math.min(1, Math.max(0, t)) * (track.length - 1);
  const i = Math.min(track.length - 2, Math.floor(at));
  return mix(track[i], track[i + 1], at - i);
};

/** Right above a world, the way the home sky shows it. */
const HOVER = { radius: 60, below: 38 };
function hover(body: Body, forward: Vec): Camera {
  const right = unit(cross(DOWN, forward));
  const depth = (body.radius * LENS) / HOVER.radius;
  const at = add(add(body.at, forward, -depth), cross(forward, right), (-HOVER.below * depth) / LENS);
  return { at, aim: add(at, forward, 100) };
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
};
/** "tour": from the whole map along the way and back out. "hop": from over one world to over the next. "out": from over a world to the whole map. */
export type Trip = { kind: "tour" | "hop"; from: number; to: number } | { kind: "out"; over: Place["at"] };

export const FRAMES_A_SECOND = 60;
const LEG = 3;
/** At a planet between two legs the ship turns to the next one, and the camera comes round with it. */
const STAY = 1.4;
const LEAD_IN = 2;
const LEAD_OUT = 3;
/** Still at the end, so the last turn has time to finish. */
const SETTLE = 0.6;
/** How long the camera hangs on at the last planet before the picture fades. */
const DRIFT = 0.8;
const PULL_BACK = 2.6;
/** The camera's place behind the rocket: back, up and to a side, so we see where it goes. */
const BEHIND = 20;
const ABOVE = 7;
const BESIDE = 4;
/** From this share of a leg on, the rocket turns to the planet it flies to, and how much. */
const ARRIVE = 0.4;
const FACING = { far: 0.6, near: 0.8 };
/** How much the camera looks at that planet and not at the rocket. A far one only pulls as if it were at `reach`, so the rocket stays in the picture. */
const LOOK = { far: 0.26, near: 0.5, reach: 45 };
/** How wide the bow is between two very different views. */
const WIDE = 40;
/** The most the camera turns in a second, in radians. */
const TURN = 1.9;

/** Every frame of a trip, worked out before it starts. */
export function framesOf(way: Way, trip: Trip): Frame[] {
  if (trip.kind === "out") return pullBack(way, trip.over);
  const tracks = way.legs.map((leg, i) => trackOf(leg, way.places[i], way.places[i + 1]));
  const flown = tracks.slice(trip.from, trip.to);
  if (flown.length === 0) return [];
  const arrived = LEAD_IN + flown.length * LEG + (flown.length - 1) * STAY;
  const seconds = arrived + LEAD_OUT;
  const chase = follow(flown, way.places.slice(trip.from, trip.to + 1).map(({ at }) => bodyAt(at)), seconds);
  const [first, last] = [chase[0], chase[chase.length - 1]];
  const goalOf = (place: number) => bodyAt(way.places[place].at)?.at;
  // Flying back towards the map's own view, the camera would have to turn right round: past empty sky, with the planet out
  // of the picture. Then the map and the flight fade into each other instead.
  const isBack = (nose: Vec) => trip.kind === "tour" && nose.z < 0.35;
  /** The still view a trip begins or ends with. Null: right behind the rocket. */
  const stillAt = (place: number, nose: Vec): Camera | null => {
    if (trip.kind === "tour") return isBack(nose) ? null : MAP_VIEW;
    const body = bodyAt(way.places[place].at);
    return body && hover(body, unit({ ...nose, y: nose.y * 0.3 }));
  };
  const begin = stillAt(trip.from, first.nose);
  const finish = stillAt(trip.to, last.nose);
  const frames = (isBack(last.nose) ? chase.slice(0, (arrived + DRIFT) * FRAMES_A_SECOND) : chase).map((frame, i) => {
    const t = i / FRAMES_A_SECOND;
    const into = begin ? ease(t / LEAD_IN) : 1;
    const out = finish ? ease((t - (seconds - LEAD_OUT)) / (LEAD_OUT - SETTLE)) : 0;
    let { camera } = frame;
    if (begin && into < 1) camera = swing(begin, camera, into, goalOf(trip.from + 1) ?? frame.ship);
    if (finish && out > 0) camera = swing(camera, finish, out, goalOf(trip.to) ?? frame.ship);
    return { ...frame, leg: frame.leg + trip.from, camera, close: trip.kind === "tour" ? Math.min(into, 1 - out) : 1 };
  });
  return steady(frames);
}

const between = (a: Camera, b: Camera, k: number): Camera => ({ at: mix(a.at, b.at, k), aim: mix(a.aim, b.aim, k) });

/** From one view to a very different one: in a wide bow, with `keep` in sight on the way. */
function swing(a: Camera, b: Camera, k: number, keep: Vec): Camera {
  const [one, two] = [unit(less(a.aim, a.at)), unit(less(b.aim, b.at))];
  const round = ((1 - dot(one, two)) / 2) * Math.sin(Math.PI * k) * WIDE;
  const side = unit(cross(DOWN, less(b.at, a.at)));
  return { at: add(mix(a.at, b.at, k), side, round), aim: mix(mix(a.aim, keep, k), mix(keep, b.aim, k), k) };
}

/** No view turns faster than an eye can follow. */
function steady(frames: Frame[]): Frame[] {
  const most = TURN / FRAMES_A_SECOND;
  let forward: Vec | null = null;
  return frames.map((frame) => {
    const { at, aim } = frame.camera;
    const wish = unit(less(aim, at));
    if (forward) {
      const apart = Math.acos(Math.min(1, Math.max(-1, dot(forward, wish))));
      forward = apart > most ? unit(mix(forward, wish, most / apart)) : wish;
    } else forward = wish;
    return { ...frame, camera: { at, aim: add(at, forward, 150) } };
  });
}

function pullBack(way: Way, over: Place["at"]): Frame[] {
  const { x, y, depth } = way.places[way.here];
  const body = bodyAt(over);
  const from = body ? hover(body, { x: 0, y: 0, z: 1 }) : MAP_VIEW;
  const turn = (way.ship.turn * Math.PI) / 180;
  const still = { ship: lift({ x, y }, depth), nose: { x: Math.cos(turn), y: Math.sin(turn), z: 0 }, close: 0, leg: way.here };
  const count = Math.round(PULL_BACK * FRAMES_A_SECOND);
  return Array.from({ length: count + 1 }, (_, i) => ({ ...still, camera: between(from, MAP_VIEW, ease(i / count)) }));
}

const startOf = (track: readonly Vec[]): Vec => unit(less(along(track, 0.12), track[0]));

const towards = (from: Vec, to: Vec, most: number): Vec => add(from, unit(less(to, from)), Math.min(most, size(less(to, from))));
const facing = (from: Vec, onward: Vec, to: Vec, much: number): Vec => unit(mix(onward, unit(less(to, from)), much));

/** The camera behind the rocket. It lags a little, as if it had weight, and looks to the next planet as it comes near. */
function follow(tracks: readonly Vec[][], bodies: readonly (Body | null)[], seconds: number): Frame[] {
  const step = 1 / FRAMES_A_SECOND;
  const frames: Frame[] = [];
  let nose: Vec | null = null;
  let camera: Camera | null = null;
  for (let i = 0; i <= seconds * FRAMES_A_SECOND; i++) {
    const since = Math.max(0, i * step - LEAD_IN * 0.6);
    const leg = Math.min(tracks.length - 1, Math.floor(since / (LEG + STAY)));
    const share = ease((since - leg * (LEG + STAY)) / LEG);
    const ship = along(tracks[leg], share);
    const turning = share === 1 && leg < tracks.length - 1;
    // At a planet between two legs it already looks for the one after.
    const next = bodies[turning ? leg + 2 : leg + 1];
    const onward = turning ? startOf(tracks[leg + 1]) : unit(less(along(tracks[leg], share + 0.1), along(tracks[leg], share - 0.1)));
    const near = turning ? 0 : ease((share - ARRIVE) / (1 - ARRIVE));
    // It arrives facing the planet, so the planet and its name stay ahead of the camera too.
    const heading = next ? facing(ship, onward, next.at, FACING.far + (FACING.near - FACING.far) * near) : onward;
    nose = nose ? unit(mix(nose, heading, 1 - Math.exp(-step * 2.4))) : heading;
    const beside = unit(cross(DOWN, nose));
    const ahead = add(ship, nose, 14);
    const wish: Camera = {
      at: add(add(add(ship, nose, -BEHIND), DOWN, -ABOVE), beside, -BESIDE),
      aim: next ? mix(ahead, towards(ship, next.at, LOOK.reach), LOOK.far + (LOOK.near - LOOK.far) * near) : ahead,
    };
    const last: Camera = camera ?? wish;
    camera = { at: outside(mix(last.at, wish.at, 1 - Math.exp(-step * 2.4)), 1.35), aim: mix(last.aim, wish.aim, 1 - Math.exp(-step * 4)) };
    frames.push({ camera, ship, nose, close: 1, leg });
  }
  return frames;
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
