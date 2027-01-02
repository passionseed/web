import type { Voyage } from "../voyage";
import { BODIES, comeBack, eyeOf, flightOf, type Frame, FRAMES_A_SECOND, type Globe, globesOf, type Hop, MAP_VIEW, type Room, takeOff } from "../voyageFlight";
import { MAP_HEIGHT, MAP_PLANETS, type Way, wayOf, wayThrough } from "../voyageMap";
import { SAMPLE_VOYAGES } from "../voyageSample";

const DEGREES = 180 / Math.PI;
const team = (id: string) => SAMPLE_VOYAGES.find((one) => one.id === id)!;
/** A phone of 390 by 844, as Flight.tsx measures it. */
const PHONE: Room = { flying: { left: -37, right: 37, top: -99, bottom: 67.7 }, waiting: { left: -37, right: 37, top: -99, bottom: 8 }, globe: 23.2, tail: 20.5, stop: { aside: 22, y: 8.7, radius: 52.5, nearest: 89.3, gap: 10.3 } };
const HALF = { wide: 50, high: 108 };
const turnBetween = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** From every planet and the start to loops of one, two and three: every seventh of all there are. */
const N = [1, 2, 3, 4, 5, 6, 7];
const LOOPS = N.flatMap((a) => [[a], ...N.filter((b) => b > a).flatMap((b) => [[a, b], ...N.filter((c) => c > b).map((c) => [a, b, c])])]);
const LONG = ["start" as const, ...N].flatMap((from) => LOOPS.filter(([first]) => first !== from).map((loop) => [from, ...loop])).filter((_, i) => i % 7 === 0);
const flown = LONG.map((at) => {
  const way = wayThrough(at, 0);
  const halts = at.map((_, i) => i).slice(1);
  const trip: Hop = { kind: "hop", from: 0, to: halts.length, halts };
  return { way, halts, ...flightOf(way, trip, PHONE) };
});
const FIRST = [1, 3, 5];
const samples = (["new", "real", "three", "eight", "one"] as const).map((id) => {
  const first = id === "new" ? FIRST : [];
  const way = wayOf(team(id), first);
  return { way, id, ...flightOf(way, (takeOff(team(id), way, first) ?? comeBack(team(id), way))!, PHONE) };
});
/** Once the camera has come to the ship. */
const following = ({ frames }: { frames: Frame[] }) => frames.filter(({ close }) => close > 0.94);

it("looks exactly like the map from the map's own view", () => {
  const see = eyeOf(MAP_VIEW);
  for (const planet of MAP_PLANETS) {
    const seen = see(planet);
    expect(seen.x + 50).toBeCloseTo(planet.x);
    expect(seen.y + MAP_HEIGHT / 2).toBeCloseTo(planet.y);
    expect(seen.scale).toBeCloseTo(1);
  }
});

it("flies exactly the line of the map, and the rocket points along it, also while it slows down and waits", () => {
  let worst = 0;
  for (const { frames, route } of flown) {
    for (const { ship, nose, along } of frames) {
      const [a, b] = [route.points[Math.floor(along)], route.points[Math.min(route.points.length - 1, Math.floor(along) + 1)]];
      expect(Math.min(Math.hypot(ship.x - a.x, ship.y - a.y), Math.hypot(ship.x - b.x, ship.y - b.y))).toBeLessThan(0.3);
      worst = Math.max(worst, turnBetween(nose, Math.atan2(b.y - a.y, b.x - a.x) || nose));
    }
  }
  expect(worst * DEGREES).toBeLessThan(25);
});

it("turns the rocket in curves and the camera slowly, never either on the spot", () => {
  const worst = { ship: 0, camera: 0 };
  for (const { frames } of flown) {
    frames.slice(1).forEach((frame, i) => {
      worst.ship = Math.max(worst.ship, turnBetween(frame.nose, frames[i].nose) * DEGREES * FRAMES_A_SECOND);
      worst.camera = Math.max(worst.camera, turnBetween(frame.view.turn, frames[i].view.turn) * DEGREES * FRAMES_A_SECOND);
    });
  }
  expect(worst.ship).toBeLessThan(110);
  // It leans into a turn, but never swings round.
  expect(worst.camera).toBeLessThan(260);
});

it("keeps the rocket in the picture, over the words at the foot", () => {
  for (const flight of [...flown, ...samples]) {
    for (const { view, ship } of following(flight)) {
      const { x, y } = eyeOf(view)(ship);
      expect(Math.abs(x)).toBeLessThan(HALF.wide - 5);
      expect(y).toBeGreaterThan(-HALF.high + 5);
      expect(y).toBeLessThan(HALF.high - 26);
    }
  }
});

/** What of a flight's planets can be seen: those in front of the camera. */
const inSight = (frame: Frame, closer: number): Globe[] => globesOf(frame, PHONE.stop, { goal: closer, past: closer }).filter(({ n, depth }) => depth > BODIES[n - 1].radius * 0.5);

it("never has the rocket over a planet, on any way, however near the camera has come", () => {
  let least = Infinity;
  for (const flight of [...flown, ...samples]) {
    for (const frame of following(flight)) {
      const rocket = eyeOf(frame.view)(frame.ship);
      for (const closer of [0, 1]) for (const { x, y, radius } of inSight(frame, closer)) least = Math.min(least, Math.hypot(x - rocket.x, y - rocket.y) - radius);
    }
  }
  // About the length of the rocket.
  expect(least).toBeGreaterThan(8);
});

it("flies in depth: the next planet grows from far off, the ship pushes off, cruises and brakes, and the sky never stands still", () => {
  const { way, frames, holds } = samples[0];
  const seenAt = (n: number, i: number) => globesOf(frames[i], PHONE.stop)[n - 1].radius;
  const first = way.places[1].at as number;
  // A far light as the ship leaves, still small halfway, and then it rushes up.
  expect(seenAt(first, holds[0]) / seenAt(first, FRAMES_A_SECOND / 2)).toBeGreaterThan(12);
  expect(seenAt(first, holds[0]) / seenAt(first, Math.round(holds[0] / 2))).toBeGreaterThan(4);
  const speeds = frames.slice(0, holds[0]).map(({ speed }) => speed);
  const fastest = speeds.indexOf(Math.max(...speeds)) / speeds.length;
  expect(fastest).toBeGreaterThan(0.2);
  expect(fastest).toBeLessThan(0.6);
  expect(speeds[holds[0] - 1]).toBeLessThan(0.35);
  frames.slice(0, holds[0]).forEach(({ travel }, i) => { if (i > 1) expect(Math.hypot(travel.x - frames[i - 1].travel.x, travel.y - frames[i - 1].travel.y)).toBeGreaterThan(0); });
});

it("begins with a world in the picture, not with an empty sky", () => {
  for (const { frames } of [...flown.filter(({ way }) => way.places[0].at !== "start"), ...samples]) {
    const empty = frames.slice(0, 2 * FRAMES_A_SECOND).filter(({ view }) => {
      const see = eyeOf(view);
      return !BODIES.some((body) => {
        const { x, y, depth, scale } = see(body);
        const edge = body.radius * scale * 0.5;
        return depth > body.radius && Math.abs(x) < HALF.wide + edge && Math.abs(y) < HALF.high + edge;
      });
    });
    // A tenth of a second at most, between one world and the next.
    expect(empty.length).toBeLessThan(FRAMES_A_SECOND / 10);
  }
});

describe("the stops", () => {
  it("waits once at every planet, still, with the planet as wide as the screen and the rocket under it, over the words", () => {
    for (const { way, halts, frames, holds } of flown) {
      expect(holds).toHaveLength(halts.length);
      expect(holds.at(-1)).toBe(frames.length - 1);
      holds.forEach((hold, k) => {
        const { view, ship, stop } = frames[hold];
        const rocket = eyeOf(view)(ship);
        const n = way.places[halts[k]].at as number;
        const [planet, closest] = [0, 1].map((closer) => globesOf(frames[hold], PHONE.stop, { goal: closer, past: 0 })[n - 1]);
        expect(stop).toBeCloseTo(1);
        expect(planet.radius).toBeCloseTo(PHONE.stop.radius, 0);
        expect(closest.radius).toBeCloseTo(PHONE.stop.nearest, 0);
        // Its lit side, up and to the left, is in the picture, also from closest by.
        for (const { x, y, radius } of [planet, closest]) {
          expect(Math.abs(x - radius * 0.4)).toBeLessThan(HALF.wide);
          expect(y).toBeGreaterThan(-HALF.high);
          expect(y + radius).toBeLessThan(rocket.y + 4);
        }
        expect(rocket.y).toBeCloseTo(PHONE.stop.y, 0);
        expect(Math.abs(rocket.x)).toBeLessThan(HALF.wide - 12);
        // Nearly still on the frame before, so stopping is no jolt.
        const before = eyeOf(frames[hold - 1].view)(frames[hold - 1].ship);
        expect(Math.hypot(before.x - rocket.x, before.y - rocket.y)).toBeLessThan(0.4);
      });
    }
  });

  it("leaves without a jump, whether someone taps at once or after a long look", () => {
    for (const { frames, holds } of flown) {
      for (const hold of holds.slice(0, -1)) {
        for (const closer of [0, 0.5, 1]) {
          const seen = [0, 1, 2, 3, 4, 5].map((i) => globesOf(frames[hold + i], PHONE.stop, { goal: closer, past: closer })[(i === 0 ? frames[hold].goal.n : frames[hold + i].past.n) - 1]);
          // The first frames after the tap, in the map's units: 1 is 4 pixels.
          seen.slice(1).forEach(({ x, y, radius }, i) => expect(Math.hypot(x - seen[i].x, y - seen[i].y) + Math.abs(radius - seen[i].radius)).toBeLessThan(0.8));
        }
      }
    }
  });

  it("gives a longer stretch more time, and no stretch so little that it jumps", () => {
    for (const { holds } of [...flown, ...samples]) {
      holds.forEach((hold, k) => expect((hold - (holds[k - 1] ?? 0)) / FRAMES_A_SECOND).toBeGreaterThan(2.7));
    }
  });

  it("taking off, stops at every planet of the loop, also when the ship is at the first one already", () => {
    const off = (id: string, first: number[] = []) => takeOff(team(id), wayOf(team(id), first), first);
    expect(off("new", FIRST)).toEqual({ kind: "hop", from: 0, to: 3, halts: [1, 2, 3] });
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
    const way: Way = wayOf(single, []);
    const { frames, holds } = flightOf(way, back(single)!, PHONE);
    expect(holds).toEqual([frames.length - 1]);
    expect(frames.at(-1)!.along - frames[0].along).toBeGreaterThan(20);
  });
});
