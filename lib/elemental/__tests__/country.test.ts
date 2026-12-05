/**
 * @jest-environment node
 *
 * The Elemental country map (island/country.ts): an organic country with real
 * geography, every element living on its own ground all over it, every slot
 * number keeping its element, and SHIFT High's own island untouched.
 */
import { createHash } from "node:crypto";

import { buildScene, layoutFor } from "../../../bot/src/quests/island/scene";
import { COUNTRY_PCX, COUNTRY_PCY, ELEMENT_GROUND, TERRAIN, buildCountry, country, footprint, isWet, spotsClash } from "../island/country";
import { ELEMENTAL_SLOTS, SECTOR_ORDER, SLOT_POOL, candidateSlots, sectorOf, type SectorElement } from "../island/sectors";
import { ORIENTATIONS, elementalLayout, sectorOfTile, spotFor, terrainAt } from "../island/layout";

const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const ALL_SLOTS = Array.from({ length: ELEMENTAL_SLOTS }, (_, k) => k + 1);

/** sha256 of JSON.stringify(slot-pool.json's sectors) on main before the country map: which element owns each slot number. */
const SECTORS_BEFORE = "5086c082b314cf2c5158ac6982d39565f6ddf1de96750974e13974ef56f4119f";
/** sha256 of SHIFT High's 200-slot tile string (buildScene) on main before the country map. */
const SHIFT_TILES = "c5573baecca242294d78577362cae04e4e64739f6c2f871fadb0e6bcd49758a2";

describe("country map", () => {
  const c = country();
  const W = c.cols;
  const H = c.rows;
  /** Breadth-first distance in tiles (4-connected) from every tile to the nearest tile of these kinds. */
  const distanceTo = (kinds: number[]) => {
    const d = new Array<number>(W * H).fill(Infinity);
    let frontier: number[] = [];
    c.kind.forEach((k, i) => {
      if (kinds.includes(k)) {
        d[i] = 0;
        frontier.push(i);
      }
    });
    while (frontier.length) {
      const next: number[] = [];
      for (const i of frontier) {
        const x = i % W;
        for (const n of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
          if (n >= 0 && n < W * H && d[n] === Infinity) {
            d[n] = d[i] + 1;
            next.push(n);
          }
        }
      }
      frontier = next;
    }
    return d;
  };

  it("keeps every slot number's element exactly as before (teams keep their plot numbers)", () => {
    expect(sha(JSON.stringify(SLOT_POOL.sectors))).toBe(SECTORS_BEFORE);
    for (const e of SECTOR_ORDER) expect(SLOT_POOL.sectors[e]).toHaveLength(40);
  });

  it("leaves SHIFT High's island byte-identical", () => {
    const tiles = buildScene([{ slot: 200, stage: 0, visitor: false, key: false, helper: false, lantern: false, name: null, mine: false, plain: true }]).tiles;
    expect(sha(tiles)).toBe(SHIFT_TILES);
    expect([layoutFor(200).cols, layoutFor(200).rows]).toEqual([100, 56]);
  });

  it("is an organic country, not a box: sea on every side, deep bays, and a coast that never runs along the frame", () => {
    const land = (x: number, y: number) => c.kind[y * W + x] !== TERRAIN.sea;
    let tiles = 0;
    for (let k = 0; k < W * H; k++) if (c.kind[k] !== TERRAIN.sea) tiles++;
    expect(tiles / (W * H)).toBeLessThan(0.74);
    for (let x = 0; x < W; x++) expect([land(x, 0), land(x, H - 1)]).toEqual([false, false]);
    for (let y = 0; y < H; y++) for (const x of [0, 1, 2, 3, 4, 5, 94, 95, 96, 97, 98, 99]) expect(land(x, y)).toBe(false);
    // The outermost land line on each side is mostly sea: the coast bends away from the frame.
    const share = (cells: [number, number][]) => cells.filter(([x, y]) => land(x, y)).length / cells.length;
    expect(share(Array.from({ length: H }, (_, y) => [6, y]))).toBeLessThan(0.4);
    expect(share(Array.from({ length: H }, (_, y) => [93, y]))).toBeLessThan(0.4);
    expect(share(Array.from({ length: W }, (_, x) => [x, 1]))).toBeLessThan(0.4);
    expect(share(Array.from({ length: W }, (_, x) => [x, H - 2]))).toBeLessThan(0.4);
    // Deep bays: sea reaches at least 8 tiles in from the top and bottom edges, and from the east.
    const seaDepth = (cells: [number, number][]) => cells.findIndex(([x, y]) => land(x, y));
    expect(Math.max(...Array.from({ length: 80 }, (_, i) => seaDepth(Array.from({ length: H }, (_, y) => [10 + i, y]))))).toBeGreaterThanOrEqual(7);
    expect(Math.max(...Array.from({ length: 80 }, (_, i) => seaDepth(Array.from({ length: H }, (_, y) => [10 + i, H - 1 - y]))))).toBeGreaterThanOrEqual(7);
    expect(Math.max(...Array.from({ length: 40 }, (_, i) => seaDepth(Array.from({ length: W }, (_, x) => [W - 1 - x, 8 + i]))))).toBeGreaterThanOrEqual(12);
  });

  it("has real geography: two volcanoes with lava to the sea, mountain ranges, lakes, rivers that reach the sea, forest and farmland", () => {
    for (const kind of [TERRAIN.volcano, TERRAIN.mountain, TERRAIN.lake, TERRAIN.river, TERRAIN.lava, TERRAIN.farm, TERRAIN.forest, TERRAIN.marsh, TERRAIN.ash, TERRAIN.alpine, TERRAIN.highland]) {
      expect([kind, c.kind.includes(kind)]).toEqual([kind, true]);
    }
    const touchesSea = (kind: number) => c.kind.filter((k, i) => k === kind && [i - 1, i + 1, i - W, i + W].some((n) => c.kind[n] === TERRAIN.sea)).length;
    expect(touchesSea(TERRAIN.river)).toBeGreaterThanOrEqual(4);
    expect(touchesSea(TERRAIN.lava)).toBeGreaterThanOrEqual(2);
    // Craters: groups of touching volcano tiles.
    const seen = new Set<number>();
    let craters = 0;
    c.kind.forEach((k, i) => {
      if (k !== TERRAIN.volcano || seen.has(i)) return;
      craters++;
      const stack = [i];
      seen.add(i);
      while (stack.length) {
        const j = stack.pop()!;
        for (const n of [j - 1, j + 1, j - W, j + W]) {
          if (c.kind[n] !== TERRAIN.volcano || seen.has(n)) continue;
          seen.add(n);
          stack.push(n);
        }
      }
    });
    expect(craters).toBe(2);
  });

  it("gives every slot its own spot: a 4 x 4 footprint on its element's ground, and labels and trees that never clash", () => {
    const wrong: string[] = [];
    // SHIFT's lattice: a plot's bottom (tag) row is the top row of the plot below it, which owns that strip.
    const covers = new Map<number, number>();
    for (const slot of ALL_SLOTS) for (const k of footprint(c.spots[slot - 1]) ?? []) covers.set(k, (covers.get(k) ?? 0) + 1);
    for (const slot of ALL_SLOTS) {
      const spot = c.spots[slot - 1];
      const tiles = footprint(spot);
      if (!tiles) {
        wrong.push(`${slot} off the grid`);
        continue;
      }
      const e = sectorOf(slot)!;
      tiles.forEach((k, i) => {
        if ((i < 12 || covers.get(k) === 1) && !ELEMENT_GROUND[e].includes(c.kind[k])) wrong.push(`${slot} (${e}) on terrain ${c.kind[k]}`);
      });
    }
    for (let i = 0; i < ELEMENTAL_SLOTS; i++) {
      for (let j = i + 1; j < ELEMENTAL_SLOTS; j++) {
        const a = c.spots[i];
        const b = c.spots[j];
        if (spotsClash(b.x - a.x, b.y - a.y)) wrong.push(`${i + 1} and ${j + 1} clash`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("puts each element on its own kind of place: Water by rivers, lakes and the sea, Air by the mountains, Fire by the volcanoes, Aether on the central highland", () => {
    const near: Record<SectorElement, { d: number[]; max: number } | null> = {
      water: { d: distanceTo([TERRAIN.river, TERRAIN.lake, TERRAIN.sea]), max: 3 },
      air: { d: distanceTo([TERRAIN.mountain]), max: 9 },
      fire: { d: distanceTo([TERRAIN.volcano, TERRAIN.lava]), max: 14 },
      aether: { d: distanceTo([TERRAIN.plaza]), max: 14 },
      earth: null,
    };
    const far: string[] = [];
    for (const slot of ALL_SLOTS) {
      const e = sectorOf(slot)!;
      const rule = near[e];
      if (!rule) continue;
      const d = Math.min(...footprint(c.spots[slot - 1])!.map((k) => rule.d[k]));
      if (d > rule.max) far.push(`${slot} (${e}) ${d} tiles away`);
    }
    expect(far).toEqual([]);
  });

  it("spreads every element but Aether over several places on the map (Fire: around both volcanoes)", () => {
    for (const e of ["water", "earth", "air"] as const) expect([e, c.stats.clusters[e] >= 3]).toEqual([e, true]);
    expect(c.stats.clusters.fire).toBe(2);
    expect(c.stats.clusters.aether).toBe(1);
  });

  it("gives each element's first candidate slots its spots nearest the plaza", () => {
    const d = (s: { x: number; y: number }) => (s.x + 1) ** 2 + ((s.y - 0.5) * 1.4) ** 2;
    for (const e of SECTOR_ORDER) {
      const own = candidateSlots(e).slice(0, 40).map((slot) => d(c.spots[slot - 1]));
      for (let k = 1; k < own.length; k++) expect(own[k]).toBeGreaterThanOrEqual(own[k - 1]);
    }
  });

  it("keeps the plaza centre where SHIFT's was, on open ground in the Aether highland", () => {
    expect([COUNTRY_PCX, COUNTRY_PCY]).toEqual([50, 28]);
    expect(c.kind[COUNTRY_PCY * c.cols + COUNTRY_PCX]).toBe(TERRAIN.plaza);
    expect(SECTOR_ORDER[c.region[COUNTRY_PCY * c.cols + COUNTRY_PCX]]).toBe("aether");
  });

  it("tints each tile by the element its ground belongs to, and each plot's footprint by its own element", () => {
    for (const slot of ALL_SLOTS) {
      const tiles = footprint(c.spots[slot - 1])!;
      // The bottom row may be the tag row the plot below draws over; the rest is the plot's own.
      for (const k of tiles.slice(0, 12)) expect([slot, SECTOR_ORDER[c.region[k]]]).toEqual([slot, sectorOf(slot)]);
    }
    const kinds = SECTOR_ORDER.map((_, e) => new Set(Array.from(c.region).filter((r, k) => r === e && c.kind[k] !== TERRAIN.sea)).size);
    expect(kinds).toEqual([1, 1, 1, 1, 1]);
  });

  it("is deterministic", () => {
    const again = buildCountry();
    expect(Buffer.from(again.kind).equals(Buffer.from(c.kind))).toBe(true);
    expect(Buffer.from(again.region).equals(Buffer.from(c.region))).toBe(true);
    expect(again.spots).toEqual(c.spots);
  });

  it("draws the same tints and terrain in both orientations", () => {
    const [land, portrait] = ORIENTATIONS.map(elementalLayout);
    for (let y = 0; y < land.rows; y++) {
      for (let x = 0; x < land.cols; x++) {
        expect(sectorOfTile(portrait, y, x)).toBe(sectorOfTile(land, x, y));
        expect(terrainAt(portrait, y, x)).toBe(terrainAt(land, x, y));
      }
    }
    // Wet tiles are not land, so lakes and rivers never hold a plot.
    for (let k = 0; k < c.kind.length; k++) if (isWet(c.kind[k])) expect(land.land[Math.floor(k / c.cols)][k % c.cols]).toBe(false);
    for (const slot of ALL_SLOTS) expect(spotFor(slot, "portrait")).toEqual({ x: c.spots[slot - 1].y - 1, y: c.spots[slot - 1].x + 1 });
  });
});
