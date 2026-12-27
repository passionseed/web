import { existsSync } from "node:fs";
import { join } from "node:path";

import { PLANETS } from "@/lib/content/shift-high/voyage";

import type { Voyage } from "../voyage";
import { SAMPLE_VOYAGES } from "../voyageSample";
import { goalOf, hazeSrc, HOLE_SRC, nearSrc, planetSrc, sceneOf, STRETCHES, stretchOf, worldSrc } from "../voyageScene";

const teamOf = (id: string) => SAMPLE_VOYAGES.find((team) => team.id === id)!;
/** The team with three finished loops, with as many as asked. */
const after = (n: number): Voyage => {
  const { loops, ...team } = teamOf("three");
  return { ...team, loops: Array.from({ length: n }, (_, i) => loops[i % 3]) };
};

it("changes colour with every finished loop, and starts again after the last", () => {
  expect(stretchOf(0).id).toBe("cold");
  expect(stretchOf(3).id).toBe("rust");
  for (let i = 0; i < 12; i++) expect(stretchOf(i).id).not.toBe(stretchOf(i + 1).id);
});

it("has a picture for every planet in every colour", () => {
  const files = STRETCHES.flatMap((stretch) => [hazeSrc(stretch), ...PLANETS.flatMap(({ n }) => [worldSrc(n, stretch), planetSrc(n, stretch), nearSrc(n, stretch)])]);
  for (const file of [HOLE_SRC, ...files]) expect([file, existsSync(join(process.cwd(), "public", file))]).toEqual([file, true]);
});

it("shows each of the seven once, with the loop's planets near", () => {
  for (const team of SAMPLE_VOYAGES) {
    const goal = goalOf(team, [1, 3, 5]);
    const { giant, near, far } = sceneOf(team, goal);
    const all = [giant, ...near.map((one) => one.n), ...far.map((one) => one.n)].filter((n) => n !== null);
    expect([...all].sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    if (!team.stuck) expect([giant, ...near.map((one) => one.n)]).toEqual([...goal]);
  }
});

it("keeps one stop a loop on the trail, however many there are, all inside the sky", () => {
  for (const loops of [0, 1, 3, 8, 20]) {
    const { trail, path, ship, far } = sceneOf(after(loops), []);
    expect(trail).toHaveLength(loops);
    expect(path === null).toBe(loops === 0);
    for (const { x, y } of [...trail, ship, ...far]) {
      expect(Math.min(x, y)).toBeGreaterThanOrEqual(0);
      expect(Math.max(x, y)).toBeLessThanOrEqual(100);
    }
    expect(new Set(far.map(({ x, y }) => `${x},${y}`)).size).toBe(far.length);
  }
});
