import { SKILLS, STATIONS } from "@/lib/content/shift-high";

import { homeStation, layoutSky, LINE_X, MOON_GAP, MOON_R, PLANET_MIN_R, planetRadius, ringArcs, routePath, SKY_W, ZONES } from "../sky";

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("SHIFT High sky as a solar system", () => {
  const sky = layoutSky(STATIONS, SKILLS);

  it("gives the same positions every time", () => {
    expect(layoutSky(STATIONS, SKILLS)).toEqual(sky);
  });

  it("puts the 12 stations on one line, each further from the sun than the last", () => {
    expect(sky.planets.map((p) => p.n)).toEqual(STATIONS.map((s) => s.n));
    let last = sky.sun.y + sky.sun.r;
    for (const planet of sky.planets) {
      expect(planet.y - planet.r).toBeGreaterThan(last);
      expect(Math.abs(planet.x - LINE_X)).toBeLessThanOrEqual(14);
      last = planet.y + planet.r;
    }
    expect(sky.h).toBeGreaterThan(last);
  });

  it("sizes each planet by the skills its station trains, never under a thumb", () => {
    for (const planet of sky.planets) {
      const station = STATIONS.find((s) => s.n === planet.n)!;
      expect(planet.r).toBe(planetRadius(station.skills.length));
      expect(2 * planet.r).toBeGreaterThanOrEqual(44);
    }
    expect(planetRadius(0)).toBe(PLANET_MIN_R);
    expect(planetRadius(8)).toBeGreaterThan(planetRadius(3));
  });

  it("splits the line into four zones with a belt between each two, and the last zone is Scale", () => {
    expect(ZONES.map((z) => z.name)).toEqual(["ปัญหา", "ทางแก้", "ตลาด", "Scale"]);
    expect(sky.zones.map((z) => z.n)).toEqual([1, 2, 3, 4]);
    expect(sky.belts.map((b) => b.n)).toEqual([1, 2, 3]);
    for (const belt of sky.belts) {
      const before = sky.planets.filter((p) => p.zone === belt.n);
      const after = sky.planets.filter((p) => p.zone === belt.n + 1);
      expect(Math.max(...before.map((p) => p.y + p.r))).toBeLessThan(belt.y);
      expect(Math.min(...after.map((p) => p.y - p.r))).toBeGreaterThan(belt.y + belt.h);
    }
  });

  it("makes every skill a moon of the first station that trains it, and of no other", () => {
    expect(sky.moons.map((m) => m.id).sort()).toEqual(SKILLS.map((s) => s.id).sort());
    for (const moon of sky.moons) {
      const skill = SKILLS.find((s) => s.id === moon.id)!;
      const planet = sky.planets.find((p) => p.n === moon.station)!;
      expect(moon.station).toBe(homeStation(skill));
      expect(dist(moon, planet)).toBeCloseTo(planet.orbit, 1);
      expect(planet.orbit).toBeGreaterThan(planet.r + MOON_R);
    }
  });

  it("keeps moons a thumb apart, inside the sky, with room for a name on the right", () => {
    for (let i = 0; i < sky.moons.length; i++) {
      for (let j = i + 1; j < sky.moons.length; j++) {
        expect(dist(sky.moons[i], sky.moons[j])).toBeGreaterThanOrEqual(MOON_GAP - 0.5);
      }
    }
    for (const moon of sky.moons) {
      expect(moon.x - MOON_R).toBeGreaterThan(0);
      expect(moon.x).toBeLessThan(SKY_W - 150);
      expect(moon.y).toBeLessThan(sky.h);
      for (const belt of sky.belts) expect(moon.y + MOON_R < belt.y || moon.y - MOON_R > belt.y + belt.h).toBe(true);
    }
  });

  it("draws the journey alone, shorter, when the moons are left out", () => {
    const journey = layoutSky(STATIONS, SKILLS, { moons: false });
    expect(journey.moons).toEqual([]);
    expect(journey.planets.map((p) => p.n)).toEqual(sky.planets.map((p) => p.n));
    expect(journey.h).toBeLessThan(sky.h);
  });

  it("draws the route from the sun through every planet", () => {
    expect(sky.route.startsWith(`M ${sky.sun.x} ${sky.sun.y} C`)).toBe(true);
    expect(sky.route.endsWith(`${sky.planets[11].x} ${sky.planets[11].y}`)).toBe(true);
    expect(routePath([])).toBe("");
  });
});

describe("level ring", () => {
  it("draws one arc per level", () => {
    for (const levels of [1, 2, 3, 4, 5, 6]) expect(ringArcs(levels, 19)).toHaveLength(levels);
    expect(ringArcs(4, 19)[0].startsWith("M")).toBe(true);
  });
});
