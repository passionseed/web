import { SKILLS, STATIONS } from "@/lib/content/shift-high";

import { BODIES, BODY_MIN_R, bodyOf, bodyRadius } from "../bodies";
import { beltField, beltPassage, beltWeave, homeStation, layoutSky, LINE_X, MOON_GAP, MOON_R, orbitRadius, PARK_AT, ringArcs, routePath, shipPose, SKY_W, ZONES } from "../sky";

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("SHIFT High sky as a solar system", () => {
  const sky = layoutSky(STATIONS, SKILLS);

  it("gives the same positions every time", () => {
    expect(layoutSky(STATIONS, SKILLS)).toEqual(sky);
  });

  it("puts the 12 stations on one line, each further out than the last", () => {
    expect(sky.planets.map((p) => p.n)).toEqual(STATIONS.map((s) => s.n));
    let last = 0;
    for (const planet of sky.planets) {
      expect(planet.y - planet.r).toBeGreaterThan(last);
      expect(Math.abs(planet.x - LINE_X)).toBeLessThanOrEqual(14);
      last = planet.y + planet.r;
    }
    expect(sky.h).toBeGreaterThan(last);
  });

  it("gives every station a real body, in the order a ship flying out from Earth meets them", () => {
    expect(BODIES.map((b) => b.station)).toEqual(STATIONS.map((s) => s.n));
    expect(BODIES.map((b) => b.id)).toEqual(["earth", "moon", "mars", "phobos", "jupiter", "saturn", "uranus", "neptune", "pluto", "eris", "sedna", "interstellar"]);
    expect(new Set(BODIES.map((b) => b.name)).size).toBe(BODIES.length);
  });

  it("sizes each planet by its real body, never under a thumb", () => {
    for (const planet of sky.planets) {
      expect(planet.r).toBe(bodyRadius(bodyOf(planet.n)!.km));
      expect(2 * planet.r).toBeGreaterThanOrEqual(48);
    }
    const r = (id: string) => bodyRadius(BODIES.find((b) => b.id === id)!.km);
    expect(r("jupiter")).toBeGreaterThan(r("saturn"));
    expect(r("saturn")).toBeGreaterThan(r("uranus"));
    expect(r("uranus")).toBeGreaterThan(r("earth"));
    expect(r("earth")).toBeGreaterThan(r("mars"));
    expect(r("phobos")).toBe(BODY_MIN_R);
    expect(bodyRadius(null)).toBe(BODY_MIN_R);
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
      expect(planet.orbit).toBeGreaterThan(planet.r * (bodyOf(planet.n)!.rings ?? 1) + MOON_R);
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

  it("flies the ship round every planet and never through one", () => {
    expect(sky.route.startsWith("M")).toBe(true);
    expect(routePath([])).toBe("");
    const end = sky.planets[11].y + 200;
    const seen = new Set<number>();
    for (let y = 0; y <= end; y += 3) {
      const pose = shipPose(sky.planets, y);
      if (pose.orbiting) seen.add(pose.orbiting);
      for (const planet of sky.planets) expect(dist(pose, planet)).toBeGreaterThanOrEqual(orbitRadius(planet) - 0.5);
    }
    expect([...seen]).toEqual(sky.planets.map((p) => p.n));
  });

  it("moves the ship smoothly: no jump between one step of scrolling and the next", () => {
    let before = shipPose(sky.planets, 0);
    for (let y = 1; y <= sky.h; y += 1) {
      const pose = shipPose(sky.planets, y);
      expect(dist(pose, before)).toBeLessThan(12);
      before = pose;
    }
  });

  it("parks the ship in orbit at its own station, however far the page scrolls", () => {
    const station = sky.planets[4];
    const parked = shipPose(sky.planets, sky.h, station.n);
    expect(parked.orbiting).toBe(station.n);
    expect(parked.turn).toBe(PARK_AT);
    expect(dist(parked, station)).toBeCloseTo(orbitRadius(station), 1);
    expect(shipPose(sky.planets, station.y + 5000, station.n)).toEqual(parked);
    // On the way there it is still wherever the scroll puts it.
    expect(shipPose(sky.planets, sky.planets[1].y, station.n)).toEqual(shipPose(sky.planets, sky.planets[1].y));
  });
});

describe("flying through a belt", () => {
  const sky = layoutSky(STATIONS, SKILLS);

  it("runs from 0 to 1 as the belt passes the middle of the screen, and stays there", () => {
    for (const belt of sky.belts) {
      const gate = beltField(belt).y;
      expect(beltPassage(belt, gate - 2000)).toBe(0);
      expect(beltPassage(belt, gate + 2000)).toBe(1);
      expect(beltPassage(belt, gate)).toBeGreaterThan(0.4);
      expect(beltPassage(belt, gate)).toBeLessThan(0.7);
      expect(beltPassage(belt, gate + 50)).toBeGreaterThan(beltPassage(belt, gate - 50));
    }
  });

  it("keeps the gate's words inside the belt and clear of the planets", () => {
    for (const belt of sky.belts) {
      const field = beltField(belt);
      expect(field.y).toBeGreaterThan(belt.y);
      expect(field.words).toBeGreaterThan(field.y);
      expect(field.words + 150).toBeLessThan(belt.y + belt.h);
    }
  });

  it("weaves the ship only inside a belt, and never at its gate", () => {
    const gate = beltField(sky.belts[0]).y;
    expect(beltWeave(sky.belts, gate)).toBe(0);
    expect(Math.abs(beltWeave(sky.belts, gate + 40))).toBeGreaterThan(5);
    expect(Math.abs(beltWeave(sky.belts, gate + 40))).toBeLessThanOrEqual(15);
    expect(beltWeave(sky.belts, sky.planets[0].y)).toBe(0);
  });
});

describe("level ring", () => {
  it("draws one arc per level", () => {
    for (const levels of [1, 2, 3, 4, 5, 6]) expect(ringArcs(levels, 19)).toHaveLength(levels);
    expect(ringArcs(4, 19)[0].startsWith("M")).toBe(true);
  });
});
