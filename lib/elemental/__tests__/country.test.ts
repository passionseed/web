/**
 * @jest-environment node
 *
 * The Elemental country map (island/country.ts): an organic country with real
 * geography, every element living on its own ground all over it, every slot
 * number keeping its element, and SHIFT High's own island untouched.
 */
import { createHash } from "node:crypto";

import { buildScene, layoutFor } from "../../../bot/src/quests/island/scene";
import { COUNTRY_PCX, COUNTRY_PCY, ELEMENT_GROUND, MAX_COAST_RUN, TERRAIN, buildCountry, country, footprint, isWet, spotsClash } from "../island/country";
import { ELEMENTAL_SLOTS, SECTOR_ORDER, SLOT_POOL, candidateSlots, sectorOf, type SectorElement } from "../island/sectors";
import { ORIENTATIONS, elementalLayout, sectorOfTile, spotFor, terrainAt, tileAt } from "../island/layout";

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

  it("is an organic country, not a box: open sea on every side, deep bays, and a coast that never runs along the margin", () => {
    const land = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && c.kind[y * W + x] !== TERRAIN.sea;
    let tiles = 0;
    for (let k = 0; k < W * H; k++) if (c.kind[k] !== TERRAIN.sea) tiles++;
    expect(tiles / (W * H)).toBeLessThan(0.7);
    for (let x = 0; x < W; x++) for (const y of [0, 1, 2, H - 3, H - 2, H - 1]) expect([x, y, land(x, y)]).toEqual([x, y, false]);
    for (let y = 0; y < H; y++) for (const x of [0, 1, 2, 3, 4, W - 4, W - 3, W - 2, W - 1]) expect([x, y, land(x, y)]).toEqual([x, y, false]);
    // The outermost land line on each side is at most 40% land: the coast is ragged along the margin.
    const box = elementalLayout("landscape").landBox;
    const share = (cells: [number, number][]) => cells.filter(([x, y]) => land(x, y)).length / cells.length;
    expect(share(Array.from({ length: H }, (_, y) => [box.x, y]))).toBeLessThanOrEqual(0.4);
    expect(share(Array.from({ length: H }, (_, y) => [box.x + box.w - 1, y]))).toBeLessThanOrEqual(0.4);
    expect(share(Array.from({ length: W }, (_, x) => [x, box.y]))).toBeLessThanOrEqual(0.4);
    expect(share(Array.from({ length: W }, (_, x) => [x, box.y + box.h - 1]))).toBeLessThanOrEqual(0.4);
    // Deep bays: sea reaches at least 10 tiles in from the top and bottom edges, and from the east.
    const seaDepth = (cells: [number, number][]) => cells.findIndex(([x, y]) => land(x, y));
    expect(Math.max(...Array.from({ length: 80 }, (_, i) => seaDepth(Array.from({ length: H }, (_, y) => [10 + i, y]))))).toBeGreaterThanOrEqual(10);
    expect(Math.max(...Array.from({ length: 80 }, (_, i) => seaDepth(Array.from({ length: H }, (_, y) => [10 + i, H - 1 - y]))))).toBeGreaterThanOrEqual(10);
    expect(Math.max(...Array.from({ length: 50 }, (_, i) => seaDepth(Array.from({ length: W }, (_, x) => [W - 1 - x, 10 + i]))))).toBeGreaterThanOrEqual(10);
  });

  it(`never runs a straight stretch of coast longer than ${MAX_COAST_RUN} tiles along any side`, () => {
    expect(MAX_COAST_RUN).toBe(8);
    const land = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && c.kind[y * W + x] !== TERRAIN.sea;
    const long: string[] = [];
    // For each way the coast can face: runs of land tiles in a line, each with open sea on that side.
    for (const [ox, oy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const lines = ox === 0 ? H : W;
      const len = ox === 0 ? W : H;
      for (let a = 0; a < lines; a++) {
        let run = 0;
        for (let b = 0; b <= len; b++) {
          const [x, y] = ox === 0 ? [b, a] : [a, b];
          if (b < len && land(x, y) && !land(x + ox, y + oy)) run++;
          else {
            if (run > MAX_COAST_RUN) long.push(`facing ${ox},${oy}: ${run} tiles ending at ${x},${y}`);
            run = 0;
          }
        }
      }
    }
    expect(long).toEqual([]);
  });

  it("has 3 to 5 real islets offshore, each at least 6 tiles and cut off by open sea", () => {
    const seen = new Uint8Array(W * H);
    const sizes: number[] = [];
    c.kind.forEach((k, i) => {
      if (k === TERRAIN.sea || seen[i]) return;
      let n = 0;
      const stack = [i];
      seen[i] = 1;
      while (stack.length) {
        const j = stack.pop()!;
        n++;
        const x = j % W;
        for (const m of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) {
          if (m < 0 || m >= W * H || seen[m] || c.kind[m] === TERRAIN.sea) continue;
          seen[m] = 1;
          stack.push(m);
        }
      }
      sizes.push(n);
    });
    sizes.sort((a, b) => b - a);
    const islets = sizes.slice(1);
    expect(c.stats.islets).toBe(islets.length);
    expect(islets.length).toBeGreaterThanOrEqual(3);
    expect(islets.length).toBeLessThanOrEqual(5);
    for (const n of islets) expect(n).toBeGreaterThanOrEqual(6);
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
      fire: { d: distanceTo([TERRAIN.volcano, TERRAIN.lava]), max: 15 },
      // Aether spreads out over the central highland and the highland patches near it (country.ts AETHER_REACH).
      aether: { d: distanceTo([TERRAIN.plaza]), max: 24 },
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

  it("spreads every element over several places on the map (Fire: around both volcanoes; Air: by every range; Aether: around the plaza)", () => {
    for (const e of ["water", "earth"] as const) expect([e, c.stats.clusters[e] >= 3]).toEqual([e, true]);
    expect(c.stats.clusters.fire).toBe(2);
    expect(c.stats.clusters.aether).toBeLessThanOrEqual(3);
    // Air: plots by every mountain range (4-connected mountain tiles, 10 or more).
    const seen = new Uint8Array(W * H);
    const ranges: number[][] = [];
    c.kind.forEach((k, i) => {
      if (k !== TERRAIN.mountain || seen[i]) return;
      const comp: number[] = [];
      const stack = [i];
      seen[i] = 1;
      while (stack.length) {
        const j = stack.pop()!;
        comp.push(j);
        for (const n of [j - 1, j + 1, j - W, j + W]) {
          if (c.kind[n] !== TERRAIN.mountain || seen[n]) continue;
          seen[n] = 1;
          stack.push(n);
        }
      }
      if (comp.length >= 10) ranges.push(comp);
    });
    expect(ranges.length).toBeGreaterThanOrEqual(3);
    const air = candidateSlots("air").slice(0, 40).map((slot) => footprint(c.spots[slot - 1])!);
    for (const range of ranges) {
      const near = air.some((fp) => fp.some((a) => range.some((m) => Math.abs((a % W) - (m % W)) + Math.abs(Math.floor(a / W) - Math.floor(m / W)) <= 9)));
      expect([range[0], near]).toEqual([range[0], true]);
    }
  });

  it("keeps the coast off the frame: at most about 20% of rows (and columns) reach within 3 tiles of the land box's edge", () => {
    const box = elementalLayout("landscape").landBox;
    const land = (x: number, y: number) => c.kind[y * W + x] !== TERRAIN.sea;
    const near: Record<string, number[]> = { west: [], east: [], north: [], south: [] };
    for (let y = 0; y < H; y++) {
      const xs = Array.from({ length: W }, (_, x) => x).filter((x) => land(x, y));
      if (!xs.length) continue;
      near.west.push(xs[0] - box.x);
      near.east.push(box.x + box.w - 1 - xs[xs.length - 1]);
    }
    for (let x = 0; x < W; x++) {
      const ys = Array.from({ length: H }, (_, y) => y).filter((y) => land(x, y));
      if (!ys.length) continue;
      near.north.push(ys[0] - box.y);
      near.south.push(box.y + box.h - 1 - ys[ys.length - 1]);
    }
    for (const [side, gaps] of Object.entries(near)) {
      const share = gaps.filter((g) => g < 3).length / gaps.length;
      expect([side, share <= 0.22]).toEqual([side, true]);
    }
  });

  it("gives out each element's slots in turns across the patches of its ground, so the live teams sit on every place their element lives on", () => {
    // The real team counts on 2026-12-05.
    const LIVE: Record<SectorElement, number> = { aether: 38, water: 32, fire: 22, air: 20, earth: 17 };
    const uneven: string[] = [];
    for (const e of SECTOR_ORDER) {
      // Patches, found here from the map alone: 4-connected tiles of this element's own ground.
      const ground = new Set(ELEMENT_GROUND[e]);
      const patch = new Int32Array(W * H).fill(-1);
      let patches = 0;
      c.kind.forEach((k, i) => {
        if (!ground.has(k) || patch[i] >= 0) return;
        const stack = [i];
        patch[i] = patches;
        while (stack.length) {
          const j = stack.pop()!;
          const x = j % W;
          for (const m of [x > 0 ? j - 1 : -1, x < W - 1 ? j + 1 : -1, j - W, j + W]) {
            if (m < 0 || m >= W * H || patch[m] >= 0 || !ground.has(c.kind[m])) continue;
            patch[m] = patches;
            stack.push(m);
          }
        }
        patches++;
      });
      // Each slot's patch: the one under its tree (the footprint's own rows, above its tag row).
      const own = candidateSlots(e).slice(0, 40);
      const of = own.map((slot) => patch[footprint(c.spots[slot - 1])![5]]);
      expect([e, of.every((p) => p >= 0)]).toEqual([e, true]);
      const used = [...new Set(of)];
      const size = (p: number) => of.filter((q) => q === p).length;
      for (const count of [LIVE[e], 1, 3, 5, 10, 20, 30, 40]) {
        const held = (p: number) => of.slice(0, count).filter((q) => q === p).length;
        // Round robin: the teams fill every patch to the same level (each patch holds floor or ceil of it)
        // until a patch is full, then share the rest the same way.
        let level = 0;
        while (used.reduce((t, p) => t + Math.min(size(p), level), 0) < count) level++;
        for (const p of used) {
          const n = held(p);
          if (n > Math.min(size(p), level) || n < Math.min(size(p), level - 1)) uneven.push(`${e} ${count}: a patch of ${size(p)} holds ${n}, level ${level}`);
        }
        // So with at least as many teams as patches, every patch has one; and none holds more than ceil(count / patches).
        if (count >= used.length) for (const p of used) if (held(p) === 0) uneven.push(`${e} ${count}: a patch of ${size(p)} is empty`);
        for (const p of used) if (held(p) > Math.max(Math.ceil(count / used.length), level)) uneven.push(`${e} ${count}: a patch holds ${held(p)}`);
        if (used.every((p) => size(p) >= Math.ceil(count / used.length))) {
          for (const p of used) if (held(p) > Math.ceil(count / used.length) || held(p) < Math.floor(count / used.length)) uneven.push(`${e} ${count}: a patch holds ${held(p)} of ceil ${Math.ceil(count / used.length)}`);
        }
      }
    }
    expect(uneven).toEqual([]);
  });
  it("sends an element's 41st team (overflow) to a plot on or right by its own element's ground", () => {
    for (const e of SECTOR_ORDER) {
      const d = distanceTo([...ELEMENT_GROUND[e]]);
      const slot = SLOT_POOL.preference[e][40];
      expect([e, sectorOf(slot) === e]).toEqual([e, false]);
      expect([e, Math.min(...footprint(c.spots[slot - 1])!.map((k) => d[k])) <= 1]).toEqual([e, true]);
    }
  });

  it("has long rivers that spring in the mountains and wind to the sea, through lakes", () => {
    // River systems: 4-connected river and lake tiles.
    const seen = new Set<number>();
    const systems: number[][] = [];
    c.kind.forEach((k, i) => {
      if ((k !== TERRAIN.river && k !== TERRAIN.lake) || seen.has(i)) return;
      const comp: number[] = [];
      const stack = [i];
      seen.add(i);
      while (stack.length) {
        const j = stack.pop()!;
        comp.push(j);
        for (const n of [j - 1, j + 1, j - W, j + W]) {
          if ((c.kind[n] !== TERRAIN.river && c.kind[n] !== TERRAIN.lake) || seen.has(n)) continue;
          seen.add(n);
          stack.push(n);
        }
      }
      systems.push(comp);
    });
    const near = (comp: number[], kind: number) => comp.some((i) => [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1].some((d) => c.kind[i + d] === kind));
    const full = systems.filter((s) => s.length >= 30 && near(s, TERRAIN.mountain) && near(s, TERRAIN.sea));
    expect(full.length).toBeGreaterThanOrEqual(3);
    expect(full.filter((s) => s.some((i) => c.kind[i] === TERRAIN.lake)).length).toBeGreaterThanOrEqual(3);
    // Natural widths: every river narrows to 1 tile somewhere and widens to 3 at its mouth.
    const across = (i: number) => {
      const x = i % W;
      const run = (d: number) => {
        let n = 0;
        while (c.kind[i + d * (n + 1)] === TERRAIN.river && Math.abs(((i + d * (n + 1)) % W) - x) <= n + 1) n++;
        return n;
      };
      return Math.min(1 + run(1) + run(-1), 1 + run(W) + run(-W));
    };
    for (const sys of full) {
      const widths = sys.filter((i) => c.kind[i] === TERRAIN.river).map(across);
      expect(Math.min(...widths)).toBe(1);
      expect(Math.max(...widths)).toBeGreaterThanOrEqual(3);
    }
    // Natural courses: bends in diagonal steps 1 to 2 tiles wide, not a staircase of sharp elbows. An elbow is a
    // river tile whose only river neighbours are two at a right angle with dry ground in the corner between them.
    const river = (i: number) => c.kind[i] === TERRAIN.river;
    const tiles = c.kind.reduce<number[]>((all, k, i) => (k === TERRAIN.river ? [...all, i] : all), []);
    const elbows = tiles.filter((i) => {
      const [e, w, s, n] = [river(i + 1), river(i - 1), river(i + W), river(i - W)];
      if (+e + +w + +s + +n !== 2 || e === w) return false;
      return !river(i + (s ? W : -W) + (e ? 1 : -1));
    });
    expect(elbows.length / tiles.length).toBeLessThanOrEqual(0.1);
    expect(tiles.filter((i) => across(i) <= 2).length / tiles.length).toBeGreaterThanOrEqual(0.5);
  });

  it("puts sand only on the sea coast and at river mouths: inland, rivers and lakes meet their own ground", () => {
    const land = elementalLayout("landscape");
    const sea = distanceTo([TERRAIN.sea]);
    const banks: string[] = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const k = y * W + x;
        if (isWet(c.kind[k]) || sea[k] <= 3) continue;
        const tile = tileAt(land, x, y);
        if (/^(shore|sand)/.test(tile)) banks.push(`${x},${y} ${tile}`);
      }
    }
    expect(banks).toEqual([]);
  });

  it("keeps the plaza centre in the middle of the grid, on open ground in the Aether highland", () => {
    expect([COUNTRY_PCX, COUNTRY_PCY]).toEqual([50, 36]);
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
    // Off the grid: the nearest edge tile's element, never undefined.
    expect(sectorOfTile(land, -3, -1)).toBe(sectorOfTile(land, 0, 0));
    expect(sectorOfTile(land, 500, 500)).toBe(sectorOfTile(land, land.cols - 1, land.rows - 1));
  });
});
