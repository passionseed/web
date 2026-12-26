import { STATIONS, SKILLS } from "@/lib/content/shift-high";

import { seedFromId } from "../rocket";
import { layoutSky, SKY_W } from "../sky";
import { CHIP_H, CHIP_W, CHIPS_LEFT, layoutStationShips, publicTeamShips, type ShipSpot, type TeamShip } from "../teamShips";

const ship = (i: number, station = 3): TeamShip => ({ id: `t${i}`, name: `ทีมทดลอง ${i}`, station, shipSeed: i + 1 });
const ships = (n: number, station = 3) => Array.from({ length: n }, (_, i) => ship(i + 1, station));

const overlaps = (a: ShipSpot, b: ShipSpot) => a.x < b.x + CHIP_W && b.x < a.x + CHIP_W && a.y < b.y + CHIP_H && b.y < a.y + CHIP_H;

describe("publicTeamShips: what the map sends about other teams", () => {
  const rows = [
    {
      id: "a",
      name: "  ทีมจรวด ",
      station: 4,
      ship_seed: 77,
      whiteboard_id: "board-secret",
      danger_since: "2026-12-20T00:00:00Z",
      danger_note: "mentor note",
      invite_token: "tok",
      project: "secret project",
      members: ["user-1"],
    },
    { id: "b", name: "ทีมบี", station: 1, ship_seed: null },
    { id: "own", name: "ทีมเรา", station: 2, ship_seed: 5 },
    { id: "bad", name: "ทีมหลุด", station: 13, ship_seed: 1 },
    { id: "blank", name: "  ", station: 2, ship_seed: 1 },
  ];

  it("returns only id, name, station and shipSeed", () => {
    const out = publicTeamShips(rows, "own");
    for (const s of out) expect(Object.keys(s).sort()).toEqual(["id", "name", "shipSeed", "station"]);
    const json = JSON.stringify(out);
    for (const secret of ["board-secret", "2026-12-20", "mentor note", "tok", "secret project", "user-1"]) expect(json).not.toContain(secret);
  });

  it("leaves out the viewer's own team, bad stations and blank names, in station order", () => {
    expect(publicTeamShips(rows, "own")).toEqual([
      { id: "b", name: "ทีมบี", station: 1, shipSeed: seedFromId("b") },
      { id: "a", name: "ทีมจรวด", station: 4, shipSeed: 77 },
    ]);
  });

  it("keeps every team when the viewer has none", () => {
    expect(publicTeamShips(rows, null).map((s) => s.id)).toEqual(["b", "own", "a"]);
  });
});

describe("layoutStationShips: tags above a station's name", () => {
  const sky = layoutSky(STATIONS, SKILLS, { moons: false });
  const full = { right: SKY_W - 6 };

  it("puts nothing down for no teams", () => {
    expect(layoutStationShips({ y: 500 }, [], full)).toEqual([]);
  });

  it("shows up to six teams, two to a row, none overlapping, all above the name and inside the sky", () => {
    for (const p of sky.planets) {
      const spots = layoutStationShips(p.label, ships(6, p.n), full);
      expect(spots).toHaveLength(6);
      expect(spots.every((s) => s.kind === "ship")).toBe(true);
      for (const s of spots) {
        expect(s.x).toBeGreaterThanOrEqual(CHIPS_LEFT);
        expect(s.x + CHIP_W).toBeLessThanOrEqual(SKY_W);
        expect(s.y + CHIP_H).toBeLessThan(p.label.y - 13);
        // Clear of the planet itself.
        expect(s.x).toBeGreaterThan(p.x + p.r);
      }
      for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) expect(overlaps(spots[i], spots[j])).toBe(false);
    }
  });

  it("stays below the station above it", () => {
    for (let i = 1; i < sky.planets.length; i++) {
      const p = sky.planets[i];
      const top = Math.min(...layoutStationShips(p.label, ships(6, p.n), full).map((s) => s.y));
      // The station above's question line ends about 28 units under its centre.
      expect(top).toBeGreaterThan(sky.planets[i - 1].y + 28);
    }
  });

  it("caps at six places: five teams and +N", () => {
    const spots = layoutStationShips({ y: 600 }, ships(11), full);
    expect(spots).toHaveLength(6);
    expect(spots.slice(0, 5).every((s) => s.kind === "ship")).toBe(true);
    expect(spots[5]).toMatchObject({ kind: "more", count: 6 });
  });

  it("narrows to one column, two rows beside the black hole", () => {
    const spots = layoutStationShips({ y: 600 }, ships(4), { right: 266, maxRows: 2 });
    expect(spots).toHaveLength(2);
    expect(spots[0]).toMatchObject({ kind: "ship" });
    expect(spots[1]).toMatchObject({ kind: "more", count: 3 });
    for (const s of spots) expect(s.x + CHIP_W).toBeLessThanOrEqual(266);
    expect(overlaps(spots[0], spots[1])).toBe(false);
  });
});
