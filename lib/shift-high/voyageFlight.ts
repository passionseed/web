/**
 * Flying the map: the same flat page, looked at from behind and above the rocket, so the next planet grows from far off
 * and the last one falls behind (Big, 27 Dec: "when moving follow the rocket so the stars should change size like we are
 * going in depth"). The rocket flies exactly the line the map shows. The camera stands off, turns slowly and never with
 * the rocket: one sees the rocket itself turn. Pure numbers; Flight.tsx draws them.
 */
import { finished, openLoop, type Voyage } from "./voyage";
import { MAP_HEIGHT, MAP_HOLE, MAP_PLANETS, type Place, type Way } from "./voyageMap";
import { type Disc, type Point, type Route, STEP } from "./voyageRoute";

/** How the page is seen. */
export type View = Point & {
  /** Which way on the page is up in the picture, in radians, clockwise from the page's own top. */
  turn: number;
  /** Half a circle's half: straight from above. Less: from behind, with the far side higher in the picture. */
  lean: number;
  /** How far off the camera is. At LENS the page is as large as the map. */
  far: number;
};
export const LENS = 100;
const ABOVE = Math.PI / 2;
export const MAP_VIEW: View = { x: 50, y: MAP_HEIGHT / 2, turn: 0, lean: ABOVE, far: LENS };

export const BODIES: readonly (Disc & { n: number })[] = MAP_PLANETS.map(({ n, x, y, radius }) => ({ n, x, y, radius }));
export const HOLE_BODY: Disc = { x: MAP_HOLE.x, y: MAP_HOLE.y, radius: MAP_HOLE.radius };
const bodyAt = (at: Place["at"]): Disc | null => {
  if (at === "start") return null;
  return at === "hole" ? HOLE_BODY : BODIES[at - 1];
};

/** Where a camera sees a point, from the middle of the picture, in the map's units. `depth` under 1: behind us. `below`: under the page, for the stars. */
export type Seen = Point & { depth: number; /** Map units for one unit of the page, there. */ scale: number };
export function eyeOf({ x, y, turn, lean, far }: View): (point: Point, below?: number) => Seen {
  const [sin, cos, high, flat] = [Math.sin(turn), Math.cos(turn), Math.sin(lean), Math.cos(lean)];
  return (point, below = 0) => {
    const [dx, dy] = [point.x - x, point.y - y];
    const [right, on] = [dx * cos + dy * sin, dx * sin - dy * cos];
    const depth = far + on * flat + below * high;
    const scale = LENS / Math.max(depth, 0.001);
    return { x: right * scale, y: -(on * high - below * flat) * scale, depth, scale };
  };
}

/** The picture's edges from its middle, in the map's units, without the words at its foot. */
export type Screen = { left: number; right: number; top: number; bottom: number };
/** What a flight has of the screen: all of it, and only the part over the words at a stop. `globe`: the largest a planet gets there. */
export type Room = { flying: Screen; waiting: Screen; globe: number; /** How much of the tail has to be in the picture. */ tail: number; stop: StopRoom };
/** At a stop: the ship is `aside` of the middle and at `y`, and the planet `radius` large, `nearest` once the camera has pushed in, always `gap` off the ship. */
export type StopRoom = { aside: number; y: number; radius: number; nearest: number; gap: number };
const ROOM: Room = { flying: { left: -38, right: 38, top: -95, bottom: 70 }, waiting: { left: -38, right: 38, top: -95, bottom: -20 }, globe: 17, tail: 20, stop: { aside: 30, y: 10, radius: 52, nearest: 90, gap: 10 } };

/** A planet the ship stops at. `n`: 0 for none. `hand`: which side of the ship it is on, -1 is left. `share`: 1 at the stop, less on the way there and on the way out. */
export type Berth = { n: number; hand: number; share: number };
export type Frame = {
  view: View;
  ship: Point;
  /** Which way it flies on the page, in radians. */
  nose: number;
  /** 0: the still view a flight begins with. 1: following the rocket. */
  close: number;
  /** The leg being flown: from this place of the way to the next. */
  leg: number;
  /** How far along the route the ship is, in points. */
  along: number;
  /** Up to where the way ahead is shown: beside the next planet. */
  until: number;
  /** 1: the still picture of a stop. */
  stop: number;
  /** Against its fastest on this stretch, 0 to 1. */
  speed: number;
  /** How far the stars have streamed by, along the ship's own way. */
  travel: Point;
  /** How large each planet is drawn against its true size, 1 to 7: a far one is small and grows as the ship comes near. */
  sizes: readonly number[];
  /** The planet it flies to, and the one it comes from. */
  goal: Berth;
  past: Berth;
};
export type Flight = { frames: Frame[]; route: Route; /** The frame each stop waits at, in order. */ holds: number[] };
/** From one place on the way to another. `halts`: the places where the ship waits until someone taps, `to` the last of them. */
export type Hop = { kind: "hop"; from: number; to: number; halts: readonly number[] };
/** "tour": from the whole map along the way, without a stop. "hop": from over the world the home sky shows. "out": from over a world to the whole map. */
export type Trip = { kind: "tour"; from: number; to: number } | Hop | { kind: "out"; over: Place["at"] };

export const FRAMES_A_SECOND = 60;
/** Seconds for each stretch between two stops: some to get going and to brake, and the rest for how long it is in the picture, in the map's units a second. */
const GOING = 1.5;
const SPEED = 68;
const SHORTEST = 3.2;
const LONGEST = 4.5;
const LEAD_IN = 1.6;
/** The ship starts while the camera is still coming to it. */
const OFF = 0.7;
/** How long the camera hangs on at the end of a tour before the picture fades. */
const DRIFT = 0.8;
const PULL_BACK = 2.6;
/** The camera looks at the page from this high while it follows. */
const LEAN = 1.04;
/** Seconds to come to the still picture of a stop, and to go on from it. */
const TO_STOP = 1.8;
const FROM_STOP = 2.3;

const ease = (t: number): number => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * k * (k * (k * 6 - 15) + 10);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
/** The view that has a point of the page at one place in the picture. */
function holding(point: Point, spot: Point, turn: number, lean: number, far: number): View {
  const on = (-spot.y * far) / (LENS * Math.sin(lean) + spot.y * Math.cos(lean));
  const right = (spot.x * (far + on * Math.cos(lean))) / LENS;
  return { turn, lean, far, x: point.x - right * Math.cos(turn) - on * Math.sin(turn), y: point.y - right * Math.sin(turn) + on * Math.cos(turn) };
}
/** Where a view has a point, or the edge of the picture on that side when it is outside it or behind the camera. */
function placeIn(view: View, point: Point): Point {
  const { x, y, depth } = eyeOf(view)(point);
  return { x: Math.min(EDGE.aside, Math.max(-EDGE.aside, x)), y: depth < 2 ? EDGE.below : Math.min(EDGE.below, Math.max(-EDGE.above, y)) };
}
const EDGE = { aside: 40, above: 95, below: 66 };
/** From one view to another. What is `kept` moves straight across the picture meanwhile, so it cannot leave it. */
function between(a: View, b: View, k: number, kept: Point): View {
  const [from, to] = [placeIn(a, kept), placeIn(b, kept)];
  // Zooming looks even when it multiplies.
  return holding(kept, { x: mix(from.x, to.x, k), y: mix(from.y, to.y, k) }, a.turn + wrap(b.turn - a.turn) * k, mix(a.lean, b.lean, k), a.far * (b.far / a.far) ** k);
}

const pointAt = ({ points }: Route, along: number): Point => {
  const at = Math.min(points.length - 1, Math.max(0, along));
  const i = Math.min(points.length - 2, Math.floor(at));
  return i < 0 ? points[0] : { x: mix(points[i].x, points[i + 1].x, at - i), y: mix(points[i].y, points[i + 1].y, at - i) };
};
/** The direction of the line there, from a little before to a little after. */
const noseAt = (route: Route, along: number): number => {
  const [a, b] = [pointAt(route, along - 2), pointAt(route, along + 2)];
  return Math.atan2(b.y - a.y, b.x - a.x);
};
/** A direction on the page as a turn of the camera: straight up in the picture. */
const upFor = (heading: number) => heading + Math.PI / 2;

/** Looks at the page from right above, with a disc at this place and size in the picture. */
const facing = (disc: Disc, { radius, ...spot }: Disc, turn: number): View => holding(disc, spot, turn, ABOVE, (disc.radius * LENS) / radius);
/** Right above a world, the way the home sky shows it. */
const HOVER: Disc = { x: 0, y: 38, radius: 60 };

/** How far from a planet's middle the ship waits, against its room. */
const WAITS = 1.6;
/** At a stop the rocket is this far off from straight under its planet, in radians. */
const ASIDE = 0.62;
/** Half of the turning a stop asks for is left to the rocket, so the camera swings less. */
const CALM = 0.25;

/** The next planet is this many times further off when the ship leaves than when it is there, and so this many times smaller: a far light for most of the way, and then it rushes up (Big, 28 Dec: "more distance, but more speed"). */
const GROWS = 20;
/** Planets nobody flies to yet are smaller the further off they are. None gets smaller than this. */
const FARTHEST = 0.12;
const FAR_OFF = 9;
/** One left behind is this much larger than at its stop once it has slid past. */
const PASSING = 0.7;
/** One it only flies past gets this large, against one it stops at. */
const FLOWN_BY = 0.5;
/** As a flight begins the camera is this much further off, and pushes in. After a stop it comes from close by. */
const PUSH = 0.32;
/** It leans into a turn, at most this far, in radians. */
const BANK = 0.17;
/** How fast the stars stream by at full speed, in map units a second. */
export const STREAM = 260;

/** A trip, worked out before it starts. */
export function flightOf(way: Way, trip: Trip, room: Room = ROOM): Flight {
  if (trip.kind === "out") return pullBack(way, trip.over);
  const { route, places } = way;
  const halts = trip.kind === "hop" ? trip.halts : [];
  const waiting = halts.includes(trip.from);
  const targets = places.map((_, i) => i).slice(trip.from + (waiting ? 0 : 1), trip.to + 1);
  const begin = waiting ? 0 : places[trip.from].along;
  const discs = targets.map((i) => bodyAt(places[i].at)!);
  const passes = targets.map((i) => places[i].along);
  const side = (k: number) => route.sides[route.sides.length - (places.length - targets[k])];
  /** Where the ship is at its stop, or beside a planet it only passes. */
  const reach = targets.map((i, k) => (halts.includes(i) ? waitAt(route, discs[k], passes[k], passes[k - 1] ?? begin) : passes[k]));
  const end = reach[reach.length - 1];

  // Which way the camera looks at each planet: past the rocket at it, then calmer.
  const wishes = reach.map((along, k) => {
    const ship = pointAt(route, waitAt(route, discs[k], passes[k], passes[k - 1] ?? begin));
    return upFor(Math.atan2(discs[k].y - ship.y, discs[k].x - ship.x)) - side(k) * ASIDE;
  });
  wishes.forEach((_, k) => { if (k > 0) wishes[k] = wishes[k - 1] + wrap(wishes[k] - wishes[k - 1]); });
  const turns = wishes.map((wish, k) => {
    const near = [wishes[k - 1], wishes[k + 1]].filter((one) => one !== undefined);
    return near.length === 0 ? wish : mix(wish, near.reduce((sum, one) => sum + one, 0) / near.length, CALM / (3 - near.length));
  });

  // It sets off looking at the first planet, a little to one side.
  const start = pointAt(route, begin);
  turns.unshift(turns[0] + wrap(upFor(Math.atan2(discs[0].y - start.y, discs[0].x - start.x)) - side(0) * ASIDE * 0.7 - turns[0]));

  /** From one stop to the next, whatever is flown past on the way. */
  const ends = [...targets.flatMap((i, k) => (halts.includes(i) && reach[k] < end ? [reach[k]] : [])), end];
  const flyIn = (seconds: readonly number[]) => {
    const pace = ends.flatMap((to, i) => paceOf(route, ends[i - 1] ?? begin, to, discs, seconds[i]).slice(i === 0 ? 0 : 1));
    const times = reach.map((along) => (along >= end ? pace.length - 1 : pace.findIndex((one) => one >= along - 0.01)));
    return { pace, times, views: follow({ route, pace, times, passes, discs, turns, room }) };
  };
  // Once to see how long each stretch is in the picture, then as long as that asks for.
  const first = flyIn(ends.map(() => 4));
  const longs = ends.map(() => 0);
  for (let i = 1; i < first.pace.length; i++) {
    const scale = LENS / first.views[i].far;
    longs[ends.findIndex((to) => first.pace[i] <= to + 0.01)] += (first.pace[i] - first.pace[i - 1]) * STEP * scale;
  }
  /** Planets on each stretch: the one it ends at, and those it only flies past. */
  const past = ends.map((to, i) => reach.filter((along) => along <= to && along > (ends[i - 1] ?? begin)).length);
  const seconds = longs.map((long, i) => {
    const from = ends[i - 1] ?? begin;
    const turning = turningTimes(route, from, Math.round(ends[i] - from)).reduce((sum, time) => sum + time, 0);
    // A tangled way takes longer: it turns no faster than any other.
    return Math.max(turning * 1.5, Math.min(LONGEST * past[i], Math.max(SHORTEST, GOING + long / SPEED)));
  });
  const { pace, times, views } = flyIn(seconds);
  const legAt = (i: number) => { const k = times.findIndex((time) => i <= time); return k < 0 ? targets.length - 1 : k; };

  const stops = targets.flatMap((i, k) => {
    if (!halts.includes(i)) return [];
    const ship = pointAt(route, reach[k]);
    const { far, turn } = fit([ship, ...tailOf(route, reach[k], discs[k], room)], discs[k], turns[k + 1], room.waiting, room.globe);
    return [{ time: times[k], view: holding(ship, { x: -side(k) * room.stop.aside, y: room.stop.y }, turn, LEAN, far) }];
  });
  const speeds = speedsOf(pace, ends);
  const banks = evened(pace.map((along, i) => wrap(noseAt(route, pace[Math.min(pace.length - 1, i + 9)]) - noseAt(route, pace[Math.max(0, i - 9)])) * 1.1), 14);
  const moves = pace.map((along, i) => {
    const k = legAt(i);
    const ship = pointAt(route, along);
    const since = k === 0 ? begin : reach[k - 1];
    /** 1 at the start of a stretch, 0 at its end. */
    const ahead = Math.min(1, Math.max(0, (reach[k] - along) / Math.max(1, reach[k] - since)));
    const bank = Math.max(-BANK, Math.min(BANK, banks[i]));
    let view = holding(ship, eyeOf(views[i])(ship), views[i].turn + bank, LEAN, views[i].far * (1 + (k === 0 ? PUSH * ahead : 0)));
    let [coming, leaving] = [0, 0];
    for (const one of stops) {
      const t = (i - one.time) / FRAMES_A_SECOND;
      const share = ease(1 + (t < 0 ? t / TO_STOP : -t / FROM_STOP));
      if (share > 0) view = between(view, one.view, share, ship);
      if (t > 0) leaving = Math.max(leaving, share);
      else coming = Math.max(coming, share);
    }
    return { along, k, ship, ahead, view, coming, leaving };
  });
  /** How large each of the flight's planets is in the picture once the ship is there. */
  const there = targets.map((i) => room.stop.radius * (halts.includes(i) ? 1 : FLOWN_BY));
  const sizes = BODIES.map((body) => {
    const own = targets.findIndex((i) => places[i].at === body.n);
    const flownPast = places.findIndex(({ at }) => at === body.n) >= 0 && own < 0;
    const beside = own >= 0 ? distanceTo(pointAt(route, reach[own]), body) : body.radius * 1.5 + 8;
    const raw = moves.map(({ k, ship, ahead, view }) => {
      const wide = body.radius * eyeOf(view)(body).scale;
      if (own === k) return there[k] / (1 + (GROWS - 1) * ahead) / wide;
      const off = Math.max(0, distanceTo(ship, body) - beside);
      if (flownPast || (own >= 0 && own < k)) return ((there[own] ?? wide) * (1 + Math.min(PASSING, off / 30))) / wide;
      return Math.max(FARTHEST, 1 / (1 + off / FAR_OFF));
    });
    // From stop to stop, so nothing grows on while the ship waits.
    const parts = [0, ...stops.map(({ time }) => time), raw.length - 1];
    return [raw[0], ...parts.slice(1).flatMap((to, i) => evened(raw.slice(parts[i], to + 1), 12).slice(1))];
  });
  let travel: Point = { x: 0, y: 0 };
  const planetAt = (i: number): number => { const one = places[i]?.at; return typeof one === "number" ? one : 0; };
  const chase = moves.map(({ along, k, ship, view, coming, leaving }, i): Frame => {
    const nose = noseAt(route, along);
    travel = at(travel, nose, (speeds[i] * STREAM) / FRAMES_A_SECOND);
    return { view, ship, nose, close: 1, leg: targets[k] - 1, along, until: passes[k], stop: Math.max(coming, leaving), speed: speeds[i], travel, sizes: sizes.map((size) => size[i]), goal: { n: planetAt(targets[k]), hand: side(k), share: coming }, past: { n: planetAt(targets[k] - 1), hand: side(Math.max(0, k - 1)), share: leaving } };
  });

  const over = bodyAt(places[trip.from].at);
  const still = trip.kind === "tour" ? MAP_VIEW : over && facing(over, HOVER, chase[0].view.turn);
  /** What stays in the picture as the flight begins: first the world the team is over, then more and more the ship. */
  const kept = ({ ship }: Frame, k: number): Point => (over ? { x: mix(over.x, ship.x, k), y: mix(over.y, ship.y, k) } : ship);
  const off = still ? Math.round(OFF * FRAMES_A_SECOND) : 0;
  const count = off + chase.length + (trip.kind === "tour" ? Math.round(DRIFT * FRAMES_A_SECOND) : 0);
  const frames = Array.from({ length: count }, (_, i) => {
    const frame = chase[Math.min(chase.length - 1, Math.max(0, i - off))];
    const into = still ? ease(i / FRAMES_A_SECOND / LEAD_IN) : 1;
    return { ...frame, view: still && into < 1 ? between(still, frame.view, into, kept(frame, into)) : frame.view, sizes: into < 1 ? frame.sizes.map((size) => mix(1, size, into)) : frame.sizes, close: into };
  });
  return { frames, route, holds: stops.map(({ time }) => time + off) };
}

const NONE: Berth = { n: 0, hand: -1, share: 0 };
const distanceTo = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const at = (from: Point, angle: number, far: number): Point => ({ x: from.x + Math.cos(angle) * far, y: from.y + Math.sin(angle) * far });
/** Every value becomes the middle of those up to `reach` before and after it. */
function evened(values: readonly number[], reach: number): number[] {
  const sums = [0];
  for (const value of values) sums.push(sums[sums.length - 1] + value);
  return values.map((_, i) => {
    const wide = Math.min(reach, i, values.length - 1 - i);
    return (sums[i + wide + 1] - sums[i - wide]) / (wide * 2 + 1);
  });
}
/** How fast the ship is at every frame, against its fastest between two stops. */
function speedsOf(pace: readonly number[], ends: readonly number[]): number[] {
  const steps = pace.map((along, i) => along - (pace[i - 1] ?? along));
  const stretch = pace.map((along) => ends.findIndex((to) => along <= to + 0.01));
  const fastest = ends.map((_, k) => Math.max(1e-6, ...steps.filter((_step, i) => stretch[i] === k)));
  return evened(steps.map((step, i) => step / fastest[stretch[i]]), 5);
}

/** On the way to a planet, where the ship has it ahead of it and to one side. */
function waitAt({ points }: Route, disc: Disc, pass: number, since: number): number {
  const beside = Math.hypot(points[pass].x - disc.x, points[pass].y - disc.y);
  for (let at = pass; at > since; at--) if (Math.hypot(points[at].x - disc.x, points[at].y - disc.y) >= beside * WAITS) return at;
  return pass;
}

/** The most the ship turns in a second, in radians. */
const TURN = 1.5;
/** The steps this near to a sharp one are as slow. */
const BESIDE = 3;
/** How much slower it is close to a small planet, where everything is large in the picture. */
const EVEN = 0.1;
/** Over this share of the time it gets under way, so what fills the screen at a stop is not torn off. */
const GENTLY = 0.14;
const gently = (t: number) => (t < GENTLY ? (t * t) / (2 * GENTLY) : t - GENTLY / 2) / (1 - GENTLY / 2);
/** It pushes off over this share of the way, cruises, and brakes over that share. */
const PUSH_OFF = 0.24;
const BRAKE = 0.3;
/** The least each step of the way takes, in seconds, so the ship never turns too fast. Those near a sharp one are as slow, so it does not dart from bend to bend. */
function turningTimes(route: Route, begin: number, count: number): number[] {
  const turns = Array.from({ length: count }, (_, i) => Math.abs(wrap(noseAt(route, begin + i + 0.5) - noseAt(route, begin + i - 0.5))) / TURN);
  return evened(turns.map((_, i) => Math.max(...turns.slice(Math.max(0, i - BESIDE), i + BESIDE + 1))), BESIDE);
}
/** How far along the ship is at every frame, from one stop to the next: slower where planets are small and the camera is close. */
function paceOf(route: Route, begin: number, end: number, discs: readonly Disc[], seconds: number): number[] {
  const { points } = route;
  const count = Math.max(2, Math.round(end - begin) + 1);
  const turns = turningTimes(route, begin, count);
  const steps = turns.map((turn, i) => {
    const at = begin + i;
    const near = Math.min(...discs.map((disc) => Math.hypot(points[at].x - disc.x, points[at].y - disc.y) / 3 + disc.radius)) ** EVEN;
    const edge = Math.min(1, Math.sqrt((i + 0.5) / (count * PUSH_OFF)), ((count - i - 0.5) / (count * BRAKE)) ** 0.7);
    return { slow: 1 / (near * edge), turn };
  });
  const timeAt = (k: number, unhurried: number) => Math.max(steps[k].slow * unhurried, steps[k].turn);
  let [low, high] = [0, 1e4];
  for (let round = 0; round < 60; round++) {
    const middle = (low + high) / 2;
    if (steps.reduce((sum, _, k) => sum + timeAt(k, middle), 0) > seconds) high = middle;
    else low = middle;
  }
  const until = [0];
  for (let i = 1; i < count; i++) until.push(until[i - 1] + timeAt(i, high));
  const frames = Math.round(seconds * FRAMES_A_SECOND) + 1;
  let k = 0;
  return Array.from({ length: frames }, (_, i) => {
    const want = gently(i / (frames - 1)) * until[count - 1];
    while (k < count - 2 && until[k + 1] < want) k++;
    return begin + k + Math.min(1, (want - until[k]) / (until[k + 1] - until[k]));
  });
}

type Following = { route: Route; pace: number[]; times: number[]; passes: number[]; discs: Disc[]; turns: number[]; room: Room };
/** Every how many frames the camera is worked out; in between it glides. */
const EVERY = 6;
/** Room for a name over a planet, in the picture. */
const NAME = 11;
/** The camera behind the rocket: near enough, but with the rocket, the way ahead and the next planet with its name all in the picture. */
function follow({ route, pace, times, passes, discs, turns, room }: Following): View[] {
  const keys = Array.from({ length: Math.ceil((pace.length - 1) / EVERY) + 1 }, (_, i) => Math.min(pace.length - 1, i * EVERY));
  const fits = keys.map((i) => {
    const k = Math.max(0, times.findIndex((time) => i <= time));
    const since = times[k - 1] ?? 0;
    const turn = mix(turns[k], turns[k + 1], ease((i - since) / (times[k] - since)));
    const ahead = Array.from({ length: 9 }, (_, step) => pointAt(route, mix(pace[i], passes[k], step / 8)));
    const view = fit([...ahead, ...tailOf(route, pace[i], discs[k], room)], discs[k], turn, room.flying, room.globe);
    return { view, spot: eyeOf(view)(ahead[0]) };
  });
  // As far off as it has to be anywhere near: then evening out leaves nothing outside.
  const wide = fits.map((_, i) => Math.max(...fits.slice(Math.max(0, i - 4), i + 5).map(({ view }) => view.far)));
  // Even out what is left of jumps: over about a second, without mixing the picture before a planet with the one after.
  const smooth = (value: (one: (typeof fits)[number], at: number) => number) =>
    fits.map((_, i) => {
      let [sum, all] = [0, 0];
      for (let k = -9; k <= 9; k++) {
        const at = Math.min(fits.length - 1, Math.max(0, i + k));
        const share = Math.exp(-((k / 4.5) ** 2));
        sum += value(fits[at], at) * share;
        all += share;
      }
      return sum / all;
    });
  const [x, y, turn, far] = [smooth(({ spot }) => spot.x), smooth(({ spot }) => spot.y), smooth(({ view }) => view.turn), smooth((_, at) => Math.log(wide[at]))];
  return pace.map((along, i) => {
    const at = Math.min(fits.length - 1.001, i / EVERY);
    const [k, rest] = [Math.floor(at), at % 1];
    const glide = (list: number[]) => mix(list[k], list[k + 1] ?? list[k], rest);
    return holding(pointAt(route, along), { x: glide(x), y: glide(y) }, glide(turn), LEAN, Math.exp(glide(far)));
  });
}

/** The end of the rocket's tail: about where it is once the picture is as near as at a stop. */
function tailOf(route: Route, along: number, disc: Disc, { globe, tail }: Room): Point[] {
  const long = (tail * disc.radius) / globe / STEP;
  return [pointAt(route, along - long / 2), pointAt(route, along - long)];
}

/** The nearest view that has a line and a planet in the picture, the planet no larger than `globe`. */
function fit(line: readonly Point[], disc: Disc, turn: number, { left, right, top, bottom }: Screen, globe = Infinity): View {
  const view: View = { ...line[0], turn, lean: LEAN, far: LENS };
  /** Puts them in the middle of the picture, and says how much of it they take. */
  const settle = (far: number): number => {
    view.far = far;
    let share = 0;
    for (let round = 0; round < 7; round++) {
      const see = eyeOf(view);
      const planet = see(disc);
      const wide = disc.radius * planet.scale;
      const seen = line.map((point) => see(point));
      if (planet.depth < 5 || seen.some(({ depth }) => depth < 5)) return 9;
      const [xs, ys] = [seen.map((one) => one.x), seen.map((one) => one.y)];
      const box = { left: Math.min(...xs, planet.x - wide), right: Math.max(...xs, planet.x + wide), top: Math.min(...ys, planet.y - wide - NAME), bottom: Math.max(...ys, planet.y + wide) };
      share = Math.max(wide / globe, (box.right - box.left) / (right - left), (box.bottom - box.top) / (bottom - top));
      const middle = see(view);
      const [dx, dy] = [((box.left + box.right) / 2 - (left + right) / 2) / middle.scale, (-(box.top + box.bottom) / 2 + (top + bottom) / 2) / middle.scale / Math.sin(LEAN)];
      view.x += dx * Math.cos(turn) + dy * Math.sin(turn);
      view.y += dx * Math.sin(turn) - dy * Math.cos(turn);
    }
    return share;
  };
  let [near, far] = [12, 400];
  for (let round = 0; round < 12; round++) {
    const middle = Math.sqrt(near * far);
    if (settle(middle) > 1) near = middle;
    else far = middle;
  }
  settle(far);
  return view;
}

function pullBack(way: Way, over: Place["at"]): Flight {
  const body = bodyAt(over);
  const from = body ? facing(body, HOVER, 0) : MAP_VIEW;
  const { along } = way.places[way.here];
  const still = { ship: { x: way.ship.x, y: way.ship.y }, nose: (way.ship.turn * Math.PI) / 180, close: 0, leg: way.here, along, until: way.places.at(-1)!.along, stop: 0, speed: 0, travel: { x: 0, y: 0 }, sizes: BODIES.map(() => 1), goal: NONE, past: NONE };
  const count = Math.round(PULL_BACK * FRAMES_A_SECOND);
  return { route: way.route, holds: [], frames: Array.from({ length: count + 1 }, (_, i) => ({ ...still, view: between(from, MAP_VIEW, ease(i / count), still.ship) })) };
}

/** A planet in the picture, in the map's units from its middle. `depth`: how far off the camera its true place is. */
export type Globe = Disc & { n: number; depth: number; /** 1 at its stop. */ close: number };
/**
 * Where all seven planets are in the picture. One as large as the screen would lie over the ship, so it gives way: its
 * edge stays `gap` off the ship, on the side where the planet truly is. So the ship leaves along a huge curve, which
 * then falls behind. `closer`: how far the camera has pushed in, 0 to 1, on the planet it flies to and on the one it
 * comes from.
 */
export function globesOf({ view, ship, sizes, close, goal, past }: Frame, { nearest, radius, gap }: StopRoom, closer = { goal: 0, past: 0 }): Globe[] {
  const see = eyeOf(view);
  const rocket = see(ship);
  return BODIES.map((body, i) => {
    const { x, y, scale, depth } = see(body);
    let [berth, nearer] = [NONE, 0];
    if (body.n === goal.n) [berth, nearer] = [goal, closer.goal];
    else if (body.n === past.n) [berth, nearer] = [past, closer.past];
    const { hand, share } = berth;
    const large = body.radius * sizes[i] * scale + (nearest - radius) * nearer * share;
    const [dx, dy] = [x - rocket.x, y - rocket.y];
    const apart = Math.hypot(dx, dy);
    const towards = Math.atan2(dy, dx);
    const angle = towards + wrap((hand < 0 ? OVER.left : OVER.right) - towards) * share;
    const least = (large + gap) * close;
    // The larger of the two, without a corner where one takes over from the other.
    const away = (apart + least + Math.hypot(apart - least, SOFT * close)) / 2;
    return { n: body.n, x: rocket.x + Math.cos(angle) * away, y: rocket.y + Math.sin(angle) * away, radius: large, depth, close: share };
  });
}
const SOFT = 5;
/** At a stop the planet hangs over the ship so that its lit side, up and to the left, stays in the picture: which way it is from the ship, in radians. */
const OVER = { left: -Math.PI / 2 - 0.2, right: -Math.PI / 2 + 0.36 };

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
