import { PLANETS } from "@/lib/content/shift-high/voyage";

import type { Voyage } from "../voyage";
import { BERTHS, type Box, isOnName, MAP_HEIGHT, MAP_PLANETS, nameBox, pointsOf, STOPS, wayOf } from "../voyageMap";
import { SAMPLE_VOYAGES } from "../voyageSample";

const team = (id: string) => SAMPLE_VOYAGES.find((one) => one.id === id)!;
/** A team that ended a loop at one planet and now flies to others. */
const flying = (from: number, planets: number[]): Voyage => {
  const [loop] = team("one").loops;
  return { ...team("one"), loops: [{ ...loop, planets: [from] }, { ...loop, planets, landing: null }] };
};
const stops = (id: string, first: number[] = []) => {
  const { places, here } = wayOf(team(id), first);
  return [places.map(({ at }) => at), here];
};
const meet = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
describe("the whole map", () => {
  it("has room for all seven names, in clearly different sizes", () => {
    expect(MAP_PLANETS.map(({ n }) => n)).toEqual(PLANETS.map(({ n }) => n));
    const boxes = MAP_PLANETS.map(nameBox);
    boxes.forEach((box, i) => {
      expect(box.left).toBeGreaterThan(0);
      expect(box.right).toBeLessThan(100);
      expect(box.bottom).toBeLessThan(MAP_HEIGHT);
      for (const other of boxes.slice(i + 1)) expect(meet(box, other)).toBe(false);
    });
    const sizes = MAP_PLANETS.map(({ radius }) => radius);
    expect(new Set(sizes).size).toBe(7);
    expect(Math.max(...sizes) / Math.min(...sizes)).toBeGreaterThan(5);
  });

  it("follows no order: neither down the page nor across it", () => {
    for (const key of ["x", "y"] as const) {
      const order = [...MAP_PLANETS].sort((a, b) => a[key] - b[key]).map(({ n }) => n);
      expect(order).not.toEqual([1, 2, 3, 4, 5, 6, 7]);
      expect(order).not.toEqual([7, 6, 5, 4, 3, 2, 1]);
    }
  });

  it("has a place to land and a place to wait at every planet", () => {
    for (const places of [...STOPS, ...BERTHS]) expect(places.length).toBeGreaterThan(0);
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

  it("keeps the way off every name, from any planet to any loop", () => {
    for (let from = 1; from <= 7; from++) {
      for (let a = 1; a <= 7; a++) {
        for (let b = a + 1; b <= 7; b++) {
          const { places, legs } = wayOf(flying(from, [a, b]), []);
          expect(legs).toHaveLength(places.length - 1);
          for (const leg of legs) expect(pointsOf(leg).some(isOnName)).toBe(false);
        }
      }
    }
  });
});
