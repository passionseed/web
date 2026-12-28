import { PLANETS } from "@/lib/content/shift-high/voyage";

import { VOYAGE_CHOICES } from "../voyageChoices";
import { MAP_HEIGHT, MAP_PLANETS, nameBox, type Place, planOf, wayKey, wayOf, wayThrough } from "../voyageMap";
import { away, meet, nameAt, nameSpots } from "../voyageNames";
import { faultsOf, headingOf } from "../voyageRoute";
import { SAMPLE_VOYAGES } from "../voyageSample";

const team = (id: string) => SAMPLE_VOYAGES.find((one) => one.id === id)!;
/** Every way there can be: from the start or any planet to a loop of one, two or three, and a loop begun where the last one ended. */
const N = [1, 2, 3, 4, 5, 6, 7];
const LOOPS = N.flatMap((a) => [[a], ...N.filter((b) => b > a).flatMap((b) => [[a, b], ...N.filter((c) => c > b).map((c) => [a, b, c])])]);
const WAYS: Place["at"][][] = [...LOOPS, ...LOOPS.flatMap((loop) => ["start" as const, ...N].filter((from) => from !== loop[0]).map((from) => [from, ...loop]))];
const stops = (id: string, first: number[] = []) => {
  const { places, here } = wayOf(team(id), first);
  return [places.map(({ at }) => at), here];
};
describe("the whole map", () => {
  it("shows all seven whole, with room for their names, in clearly different sizes", () => {
    expect(MAP_PLANETS.map(({ n }) => n)).toEqual(PLANETS.map(({ n }) => n));
    const boxes = MAP_PLANETS.map(nameBox);
    boxes.forEach((box, i) => {
      const { x, y, radius } = MAP_PLANETS[i];
      expect(Math.min(x, 100 - x, y, MAP_HEIGHT - y)).toBeGreaterThan(radius);
      expect(box.left).toBeGreaterThan(0);
      expect(box.right).toBeLessThan(100);
      expect(box.bottom).toBeLessThan(MAP_HEIGHT);
      for (const other of boxes.slice(i + 1)) expect(meet([box], [other])).toBe(false);
    });
    const sizes = MAP_PLANETS.map(({ radius }) => radius);
    expect(new Set(sizes).size).toBe(7);
    expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(3.5);
  });

  it("follows no order: neither down the page nor across it", () => {
    for (const key of ["x", "y"] as const) {
      const order = [...MAP_PLANETS].sort((a, b) => a[key] - b[key]).map(({ n }) => n);
      expect(order).not.toEqual([1, 2, 3, 4, 5, 6, 7]);
      expect(order).not.toEqual([7, 6, 5, 4, 3, 2, 1]);
    }
  });

  it("shows one way only: where the team came from, where it is and where it goes next", () => {
    expect(stops("new", [1, 3, 5])).toEqual([["start", 1, 3, 5], 0]);
    expect(stops("real")).toEqual([["start", 1, 2], 1]);
    // Between two loops: the last one, with the ship at its end.
    expect(stops("one")).toEqual([["start", 1, 3, 5], 3]);
    // This loop begins where the last one ended.
    expect(stops("three")).toEqual([[5, 6], 0]);
    expect(stops("eight")).toEqual([[6, 7], 0]);
    expect(stops("stuck")).toEqual([[1, "hole"], 1]);
  });

  it("has a way worked out beforehand for every loop there can be", () => {
    for (const at of WAYS) expect(VOYAGE_CHOICES[wayKey(at)]).toBeDefined();
    for (const n of N) expect(VOYAGE_CHOICES[wayKey([n, "hole"])]).toBeDefined();
  });

  it("flies loop 1 as one sweep: round the first planet, never sharply, never across itself", () => {
    const { route, places } = wayThrough(["start", 1, 3, 5], 0);
    const { sharp, near, off } = faultsOf(route.points, planOf(["start", 1, 3, 5]).sky);
    expect([near, off]).toEqual([0, 0]);
    // In radians for each unit of way: a circle with a radius of 7.
    expect(sharp).toBeLessThan(1 / 7);
    expect(places[0]).toMatchObject({ x: 92, y: 129 });
    // Over the top of the first planet.
    expect(places[1].y).toBeLessThan(MAP_PLANETS[0].y - MAP_PLANETS[0].radius);
  });

  it("goes past every planet of a loop in order, on the page, through none, and points along the line", () => {
    for (const at of WAYS) {
      const { places, route, ship } = wayThrough(at, 0);
      const alongs = places.map(({ along }) => along);
      expect(alongs).toEqual([...alongs].sort((a, b) => a - b));
      expect(Math.cos((ship.turn * Math.PI) / 180 - headingOf(route.points, ship.along, 4))).toBeGreaterThan(0.999);
      for (const point of route.points) {
        expect(Math.min(point.x, 100 - point.x, point.y, MAP_HEIGHT - point.y)).toBeGreaterThan(0);
        for (const { x, y, radius } of MAP_PLANETS) expect(Math.hypot(point.x - x, point.y - y)).toBeGreaterThan(radius);
      }
      // Past it, not somewhere near it.
      for (const { at: n, x, y } of places) if (typeof n === "number") expect(Math.hypot(x - MAP_PLANETS[n - 1].x, y - MAP_PLANETS[n - 1].y)).toBeLessThan(MAP_PLANETS[n - 1].radius + 15);
    }
  });

  it("moves a name out of the way of the line, the ship and the other names", () => {
    let crossed = 0;
    for (const at of WAYS) {
      const way = wayThrough(at, 0);
      // A new team has no loops to count. Any other may have been everywhere: every name with its loops under it.
      const counted = at[0] === "start" ? [] : N;
      const spots = nameSpots(way, counted);
      for (const map of [320, 390]) {
        const boxes = MAP_PLANETS.map((planet, i) => nameAt(planet, spots[i], map, counted.length > 0));
        boxes.forEach((box, i) => {
          expect(away(box, way.ship)).toBeGreaterThan(1);
          for (const other of boxes.slice(i + 1)) expect(meet(box, other)).toBe(false);
          for (const { left, right, top } of box) expect(Math.min(left, 100 - right, top)).toBeGreaterThan(-1);
        });
        if (boxes.some((box) => way.route.points.slice(way.places[0].along).some((point) => away(box, point) === 0))) crossed += 1;
      }
    }
    // A few tangled ways have no side free for two lines. Loop 1 does.
    expect(crossed).toBeLessThan(WAYS.length * 2 * 0.04);
  });
});
