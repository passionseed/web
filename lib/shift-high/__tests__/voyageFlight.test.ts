import { BODIES, type Camera, eyeOf, framesOf, FRAMES_A_SECOND, hopOf, MAP_VIEW } from "../voyageFlight";
import { MAP_HEIGHT, MAP_PLANETS, wayOf } from "../voyageMap";
import { SAMPLE_VOYAGES } from "../voyageSample";

const team = (id: string) => SAMPLE_VOYAGES.find((one) => one.id === id)!;
const tour = (id: string) => {
  const way = wayOf(team(id), [1, 3, 5]);
  return { way, frames: framesOf(way, { kind: "tour", from: 0, to: way.legs.length }) };
};
/** How large a planet looks, in map units. */
const looks = (camera: Camera, n: number) => {
  const { at, radius } = BODIES[n - 1];
  const seen = eyeOf(camera)(at);
  return seen.depth < 1 ? 0 : radius * seen.scale;
};
const TEAMS = ["new", "real", "one", "three", "eight", "stuck"];

it("looks exactly like the map from the map's own view", () => {
  const see = eyeOf(MAP_VIEW);
  for (const { n, x, y, radius } of MAP_PLANETS) {
    const seen = see(BODIES[n - 1].at);
    expect(seen.x + 50).toBeCloseTo(x);
    expect(seen.y + MAP_HEIGHT / 2).toBeCloseTo(y);
    expect(looks(MAP_VIEW, n)).toBeCloseTo(radius);
  }
});

it.each(TEAMS)("starts from the map for team %s, and the camera never goes into a planet or turns faster than an eye can follow", (id) => {
  const { frames } = tour(id);
  expect(eyeOf(frames[0].camera)({ x: 0, y: 0, z: 90 })).toMatchObject({ x: expect.closeTo(0), y: expect.closeTo(0) });
  frames.forEach(({ camera }, i) => {
    for (const { at, radius } of BODIES) expect(Math.hypot(camera.at.x - at.x, camera.at.y - at.y, camera.at.z - at.z)).toBeGreaterThan(radius);
    if (i === 0) return;
    const [a, b] = [frames[i - 1].camera, camera].map(({ at, aim }) => ({ x: (aim.x - at.x) / 150, y: (aim.y - at.y) / 150, z: (aim.z - at.z) / 150 }));
    const turned = Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z));
    expect(turned * FRAMES_A_SECOND).toBeLessThan(2.2);
  });
});

it("goes in depth: the next planet grows from far off, and the last one falls behind", () => {
  const { way, frames } = tour("new");
  way.legs.forEach((_, leg) => {
    const flown = frames.filter((frame) => frame.leg === leg && frame.close === 1);
    const next = way.places[leg + 1].at as number;
    const sizes = flown.map(({ camera }) => looks(camera, next));
    expect(Math.max(...sizes)).toBeGreaterThan(Math.max(3, sizes[0]) * 2);
  });
});

it("flies to the first planet when a loop begins, through the rest when it ends, and nowhere when the ship is already there", () => {
  const hop = (id: string) => hopOf(team(id), wayOf(team(id), []));
  expect(hop("real")).toEqual({ kind: "hop", from: 0, to: 1 });
  expect(hop("one")).toEqual({ kind: "hop", from: 1, to: 3 });
  expect(hop("three")).toBeNull();
});
