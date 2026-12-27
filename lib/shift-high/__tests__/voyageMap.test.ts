import { PLANETS } from "@/lib/content/shift-high/voyage";

import type { Voyage } from "../voyage";
import { BERTHS, type Box, isOnName, MAP_HEIGHT, MAP_PLANETS, mapOf, nameBox, pointsOf, STOPS } from "../voyageMap";
import { SAMPLE_VOYAGES } from "../voyageSample";

const team = (id: string) => SAMPLE_VOYAGES.find((one) => one.id === id)!;
const flown = (planets: number[]): Voyage => ({ ...team("one"), loops: planets.map((n) => ({ ...team("one").loops[0], planets: [n] })) });
const meet = (a: Box, b: Box) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
/** The curve itself, without the straight way in from outside the picture. */
const line = (path: string) => {
  const [ax, ay, bx, by, cx, cy, dx, dy] = path.match(/-?[\d.]+/g)!.map(Number).slice(-8);
  return pointsOf([{ x: ax, y: ay }, { x: bx, y: by }, { x: cx, y: cy }, { x: dx, y: dy }]);
};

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

  it("draws one stop a finished loop and a line to the ship, and nothing before the first", () => {
    expect(mapOf(team("new"), [1, 3, 5])).toMatchObject({ stops: [], legs: [] });
    expect(mapOf(team("three"), []).stops).toHaveLength(3);
    expect(mapOf(team("eight"), []).legs).toHaveLength(9);
  });

  it("never moves what is already drawn when another loop ends", () => {
    const eight = team("eight");
    const before = mapOf({ ...eight, loops: eight.loops.slice(0, 5) }, []);
    const after = mapOf(eight, []);
    expect(after.stops.slice(0, 5)).toEqual(before.stops);
    expect(after.legs.slice(0, 5)).toEqual(before.legs.slice(0, 5));
  });

  it("keeps the line off every name, however long a team flies and wherever it goes", () => {
    const ways = [[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], [7, 6, 5, 4, 3, 2, 1, 7, 6, 5, 4, 3, 2, 1], [3, 4, 3, 4, 3, 4, 3, 4, 3, 4]];
    // Every planet to every other, in ways of eight.
    for (let step = 1; step < 7; step++) for (let from = 0; from < 7; from++) ways.push(Array.from({ length: 8 }, (_, i) => ((from + i * step) % 7) + 1));
    for (const way of ways) for (const leg of mapOf(flown(way), []).legs) expect(line(leg).some(isOnName)).toBe(false);
  });
});
