import { apart, less, size, type Vec } from "../space";
import type { Voyage } from "../voyage";
import { BODIES, type Camera, comeBack, eyeOf, flightOf, type Frame, FRAMES_A_SECOND, MAP_VIEW, takeOff, type Trip } from "../voyageFlight";
import { BERTHS, MAP_HEIGHT, MAP_PLANETS, STOPS, type Way, wayOf } from "../voyageMap";
import { SAMPLE_VOYAGES } from "../voyageSample";

const DEGREES = 180 / Math.PI;
const team = (id: string) => SAMPLE_VOYAGES.find((one) => one.id === id)!;
const tripOf = (kind: "tour" | "hop", to: number): Trip => (kind === "tour" ? { kind, from: 0, to } : { kind, from: 0, to, halts: [to] });
const fly = (voyage: Voyage, kind: "tour" | "hop") => {
  const way = wayOf(voyage, [1, 3, 5]);
  const trip = tripOf(kind, kind === "tour" ? way.legs.length : Math.max(1, way.here));
  return { way, trip, ...flightOf(way, trip) };
};
/** How large a planet looks, in map units. */
const looks = (camera: Camera, n: number) => {
  const { at, radius } = BODIES[n - 1];
  const seen = eyeOf(camera)(at);
  return seen.depth < 1 ? 0 : radius * seen.scale;
};
/** The angle in the picture between two ways to go from the ship, in degrees. */
const angleSeen = ({ camera, ship }: Frame, one: Vec, two: Vec) => {
  const see = eyeOf(camera);
  const from = see(ship);
  const [a, b] = [one, two].map((way) => {
    const long = size(way) || 1;
    const to = see({ x: ship.x + way.x / long, y: ship.y + way.y / long, z: ship.z + way.z / long });
    return Math.atan2(to.y - from.y, to.x - from.x);
  });
  const angle = Math.abs(a - b) * DEGREES;
  return angle > 180 ? 360 - angle : angle;
};

/** From every planet to loops of one, two and three: every seventh of all there are. */
const LOOPS = [1, 2, 3, 4, 5, 6, 7].flatMap((a, i, all) => [[a], ...all.slice(i + 1).flatMap((b, k, rest) => [[a, b], ...rest.slice(k + 1).map((c) => [a, b, c])])]);
const ROUTES: Way[] = [1, 2, 3, 4, 5, 6, 7]
  .flatMap((from) => LOOPS.filter(([first]) => first !== from).map((loop) => [from, ...loop]))
  .filter((_, i) => i % 7 === 0)
  .map((stops) => ({
    // The flight needs the places only, not the lines between them on the map.
    places: stops.map((n, i) => ({ ...(i === 0 ? BERTHS : STOPS)[n - 1][0], at: n, depth: MAP_PLANETS[n - 1].depth })),
    legs: [],
    here: 0,
    ship: { x: 0, y: 0, turn: 0 },
  }));

it("looks exactly like the map from the map's own view", () => {
  const see = eyeOf(MAP_VIEW);
  for (const { n, x, y, radius } of MAP_PLANETS) {
    const seen = see(BODIES[n - 1].at);
    expect(seen.x + 50).toBeCloseTo(x);
    expect(seen.y + MAP_HEIGHT / 2).toBeCloseTo(y);
    expect(looks(MAP_VIEW, n)).toBeCloseTo(radius);
  }
});

it.each(["tour", "hop"] as const)("flies the way it points, on a %s from any planet to any loop", (kind) => {
  const worst = { travel: 0, dashes: 0, turn: 0, camera: 0, near: 9 };
  for (const route of ROUTES) {
    const { frames, path } = flightOf(route, tripOf(kind, kind === "tour" ? route.places.length - 1 : 1));
    for (let i = 2; i < frames.length - 2; i += 2) {
      const frame = frames[i];
      const moved = less(frames[i + 2].ship, frames[i - 2].ship);
      if (size(moved) < 0.08) continue;
      worst.travel = Math.max(worst.travel, angleSeen(frame, frame.nose, moved));
      // The line the dashes are drawn on, just ahead of the ship.
      const ahead = path.points[Math.min(path.points.length - 1, Math.ceil(frame.along) + 2)];
      if (size(less(ahead, frame.ship)) > 0.5) worst.dashes = Math.max(worst.dashes, angleSeen(frame, frame.nose, less(ahead, frame.ship)));
      worst.turn = Math.max(worst.turn, apart(frames[i - 1].nose, frame.nose) * DEGREES * FRAMES_A_SECOND);
      const [before, now] = [frames[i - 1].camera, frame.camera].map(({ at, aim }) => less(aim, at));
      worst.camera = Math.max(worst.camera, apart(before, now) * DEGREES * FRAMES_A_SECOND);
      for (const { at, radius } of BODIES) worst.near = Math.min(worst.near, size(less(frame.ship, at)) / radius);
    }
  }
  expect(worst.travel).toBeLessThan(10);
  expect(worst.dashes).toBeLessThan(10);
  // In smooth curves, never on the spot, and never through a planet. In degrees a second, and in radii.
  expect(worst.turn).toBeLessThan(240);
  expect(worst.camera).toBeLessThan(115);
  expect(worst.near).toBeGreaterThan(1.1);
});

it("never stops on the way past a planet", () => {
  const { frames } = fly(team("new"), "tour");
  const speeds = frames.slice(1).map((frame, i) => size(less(frame.ship, frames[i].ship)));
  const [first, last] = [speeds.findIndex((speed) => speed > 0.1), speeds.findLastIndex((speed) => speed > 0.1)];
  expect(Math.min(...speeds.slice(first, last))).toBeGreaterThan(0.05);
});

it.each(["new", "real", "one", "three", "eight"])("keeps the last planet of team %s in the picture with its whole name, and shows the rocket from the side", (id) => {
  const { way, frames } = fly(team(id), "tour");
  const { at, radius } = BODIES[(way.places[way.places.length - 1].at as number) - 1];
  for (const frame of frames.filter(({ close, leg }) => close > 0.9 && leg === way.legs.length - 1)) {
    const see = eyeOf(frame.camera);
    const [planet, ship] = [see(at), see(frame.ship)];
    // From about this size on the name is easy to read. Half of the longest one is 13 units wide.
    if (radius * planet.scale > 10) expect(Math.abs(planet.x)).toBeLessThan(50 - 13);
    expect(Math.abs(ship.x)).toBeLessThan(45);
    // 1: exactly from the side. 0: from straight behind, where nobody can tell which way it points.
    const nose = see({ x: frame.ship.x + frame.nose.x, y: frame.ship.y + frame.nose.y, z: frame.ship.z + frame.nose.z });
    expect(Math.hypot(nose.x - ship.x, nose.y - ship.y) / ship.scale).toBeGreaterThan(0.5);
  }
});

it("starts from the map itself, unless the camera would have to swing right round", () => {
  expect(fly(team("three"), "tour").frames[0].camera).toMatchObject({ at: MAP_VIEW.at, up: MAP_VIEW.up });
  expect(fly(team("eight"), "tour").frames[0].camera.at).not.toEqual(MAP_VIEW.at);
});

it("goes in depth: the next planet grows from far off", () => {
  const { way, frames } = fly(team("new"), "tour");
  way.legs.forEach((_, leg) => {
    const sizes = frames.filter((frame) => frame.leg === leg && frame.close === 1).map(({ camera }) => looks(camera, way.places[leg + 1].at as number));
    expect(Math.max(...sizes)).toBeGreaterThan(sizes[0] * 1.7);
  });
});

describe("the stops", () => {
  const POSE = { radius: 12, y: -50 };
  /** Taking off to all of a route's planets but the one it starts from. */
  const flown = ROUTES.map((route) => {
    const to = route.places.length - 1;
    const halts = route.places.map((_, i) => i).slice(1);
    return { route, halts, ...flightOf(route, { kind: "hop", from: 0, to, halts }, POSE) };
  });

  it("waits once at every planet, still, with the planet where the screen has room and the rocket right below it", () => {
    for (const { route, halts, frames, holds } of flown) {
      expect(holds).toHaveLength(halts.length);
      expect(holds.at(-1)).toBe(frames.length - 1);
      holds.forEach((hold, k) => {
        const frame = frames[hold];
        const see = eyeOf(frame.camera);
        const { at, radius } = BODIES[(route.places[halts[k]].at as number) - 1];
        const [planet, ship] = [see(at), see(frame.ship)];
        expect(planet.x).toBeCloseTo(0);
        expect(planet.y).toBeCloseTo(POSE.y);
        expect(radius * planet.scale).toBeCloseTo(POSE.radius);
        expect(Math.abs(ship.x)).toBeLessThan(4);
        expect(ship.y - planet.y).toBeGreaterThan(POSE.radius * 2.2);
        expect(ship.y - planet.y).toBeLessThan(POSE.radius * 2.7);
        // Nearly still on the frame before, so stopping is no jolt.
        expect(size(less(frame.ship, frames[hold - 1].ship))).toBeLessThan(0.15);
        // Seen exactly from the side, nose up at the planet or past it.
        const nose = see({ x: frame.ship.x + frame.nose.x, y: frame.ship.y + frame.nose.y, z: frame.ship.z + frame.nose.z });
        expect(Math.hypot(nose.x - ship.x, nose.y - ship.y) / ship.scale).toBeGreaterThan(0.95);
        expect(nose.y).toBeLessThan(ship.y);
      });
    }
  });

  it("points along its path while it slows down, waits and leaves, and never turns on the spot", () => {
    const worst = { travel: 0, dashes: 0, turn: 0, camera: 0, onTheSpot: 0 };
    for (const { frames, path, holds } of flown) {
      for (let i = 2; i < frames.length - 2; i += 1) {
        const [frame, before] = [frames[i], frames[i - 1]];
        const turned = apart(before.nose, frame.nose) * DEGREES;
        worst.turn = Math.max(worst.turn, turned * FRAMES_A_SECOND);
        const [a, b] = [before.camera, frame.camera].map(({ at, aim }) => less(aim, at));
        worst.camera = Math.max(worst.camera, apart(a, b) * DEGREES * FRAMES_A_SECOND);
        if (holds.some((hold) => Math.abs(hold - i) < 20)) {
          const moved = less(frames[i + 2].ship, frames[i - 2].ship);
          if (size(moved) > 0.02) worst.travel = Math.max(worst.travel, angleSeen(frame, frame.nose, moved));
          const ahead = path.points[Math.min(path.points.length - 1, Math.ceil(frame.along) + 2)];
          if (size(less(ahead, frame.ship)) > 0.5) worst.dashes = Math.max(worst.dashes, angleSeen(frame, frame.nose, less(ahead, frame.ship)));
          worst.onTheSpot = Math.max(worst.onTheSpot, turned / Math.max(0.01, size(less(frame.ship, before.ship))));
        }
      }
    }
    expect(worst.travel).toBeLessThan(4);
    expect(worst.dashes).toBeLessThan(10);
    expect(worst.turn).toBeLessThan(170);
    expect(worst.camera).toBeLessThan(155);
    // Degrees for each unit of way: it turns only as it flies.
    expect(worst.onTheSpot).toBeLessThan(20);
  });

  it("taking off, stops at every planet of the loop, also when the ship is at the first one already", () => {
    const off = (id: string, first: number[] = []) => takeOff(team(id), wayOf(team(id), first), first);
    expect(off("new", [1, 3, 5])).toEqual({ kind: "hop", from: 0, to: 3, halts: [1, 2, 3] });
    expect(off("real")).toEqual({ kind: "hop", from: 0, to: 2, halts: [1, 2] });
    expect(off("three")).toEqual({ kind: "hop", from: 0, to: 1, halts: [0, 1] });
    expect([off("stuck"), off("one")]).toEqual([null, null]);
  });

  it("coming back, stops once at the last planet, and is in the air first even after a loop of one", () => {
    const back = (voyage: Voyage) => comeBack(voyage, wayOf(voyage, []));
    expect(back(team("one"))).toEqual({ kind: "hop", from: 1, to: 3, halts: [3] });
    // From the map, the whole way of that loop.
    expect(comeBack(team("one"), wayOf(team("one"), []), true)).toEqual({ kind: "hop", from: 0, to: 3, halts: [3] });
    expect([back(team("new")), back(team("three")), back(team("stuck"))]).toEqual([null, null, null]);
    const single: Voyage = { ...team("one"), loops: [{ ...team("one").loops[0], planets: [4] }] };
    const { frames, holds } = flightOf(wayOf(single, []), back(single)!, POSE);
    expect(holds).toEqual([frames.length - 1]);
    expect(size(less(frames[0].ship, frames.at(-1)!.ship))).toBeGreaterThan(10);
  });
});
