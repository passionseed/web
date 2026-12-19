import { SKILLS, STATIONS } from "@/lib/content/shift-high";

import { layoutSky, PLANETS, ringArcs, routePath, SKY_BOX, STAR_R, stationPoints } from "../sky";

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("SHIFT High sky layout", () => {
  const sky = layoutSky(SKILLS, STATIONS);

  it("gives the same positions every time", () => {
    expect(layoutSky(SKILLS, STATIONS)).toEqual(sky);
  });

  it("places every station on its planet and every skill in the sky", () => {
    expect(sky.stations.map((s) => s.n)).toEqual(STATIONS.map((s) => s.n));
    for (const st of sky.stations) {
      const planet = PLANETS.find((p) => p.n === st.planet)!;
      expect(dist(st, { x: planet.cx, y: planet.cy })).toBeLessThan(planet.r);
    }
    expect(sky.stars.map((s) => s.id).sort()).toEqual(SKILLS.map((s) => s.id).sort());
    for (const star of sky.stars) {
      expect(star.x).toBeGreaterThanOrEqual(SKY_BOX.x + STAR_R);
      expect(star.x).toBeLessThanOrEqual(SKY_BOX.x + SKY_BOX.w - STAR_R);
      expect(star.y).toBeGreaterThanOrEqual(SKY_BOX.y + STAR_R);
      expect(star.y).toBeLessThanOrEqual(SKY_BOX.y + SKY_BOX.h - STAR_R);
    }
  });

  it("keeps stars apart, off the planets and off the stations", () => {
    for (let i = 0; i < sky.stars.length; i++) {
      for (let j = i + 1; j < sky.stars.length; j++) {
        expect(dist(sky.stars[i], sky.stars[j])).toBeGreaterThan(2 * STAR_R + 6);
      }
    }
    for (const star of sky.stars) {
      for (const planet of PLANETS) expect(dist(star, { x: planet.cx, y: planet.cy })).toBeGreaterThan(planet.r);
      for (const st of sky.stations) expect(dist(star, st)).toBeGreaterThan(25 + STAR_R);
    }
  });

  it("keeps each star near a station that trains it", () => {
    const byN = new Map(sky.stations.map((s) => [s.n, s]));
    for (const star of sky.stars) {
      const nearest = Math.min(...star.stations.map((n) => dist(star, byN.get(n)!)));
      expect(nearest).toBeLessThan(330);
    }
  });

  it("links skills to their stations and to what should come first", () => {
    expect(sky.links).toHaveLength(SKILLS.reduce((sum, s) => sum + s.stations.length, 0));
    const ids = new Set(SKILLS.map((s) => s.id));
    for (const r of sky.requires) {
      expect(ids.has(r.from)).toBe(true);
      expect(ids.has(r.to)).toBe(true);
    }
  });

  it("matches the map's station layout and route", () => {
    const points = stationPoints(STATIONS);
    expect(points[0]).toMatchObject({ n: 1, x: 140, y: 330 });
    expect(points[11]).toMatchObject({ n: 12, x: 1390, y: 270 });
    expect(routePath([{ x: 0, y: 0 }, { x: 60, y: 0 }])).toBe("M 0 0 C 10 0, 50 0, 60 0");
    expect(sky.route.startsWith("M 40 430 C")).toBe(true);
  });

  it("draws one ring arc per level", () => {
    expect(ringArcs(5, 19)).toHaveLength(5);
    expect(ringArcs(2, 19)[0]).toMatch(/^M[-\d. ]+A19 19 0 0 1 [-\d. ]+$/);
  });
});
