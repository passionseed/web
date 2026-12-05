/**
 * @jest-environment node
 *
 * The Elemental country map (island/country.ts): every slot number keeps its
 * element, stands inside that element's region on buildable land, and SHIFT
 * High's own island is untouched.
 */
import { createHash } from "node:crypto";

import { buildScene, layoutFor } from "../../../bot/src/quests/island/scene";
import { COUNTRY_PCX, COUNTRY_PCY, REGION_HEARTS, TERRAIN, buildCountry, country, footprint, isBuildable, isWet } from "../island/country";
import { ELEMENTAL_SLOTS, SECTOR_ORDER, SLOT_POOL, sectorOf } from "../island/sectors";
import { ORIENTATIONS, elementalLayout, sectorOfTile, spotFor, terrainAt } from "../island/layout";

const sha = (text: string) => createHash("sha256").update(text).digest("hex");
const ALL_SLOTS = Array.from({ length: ELEMENTAL_SLOTS }, (_, k) => k + 1);

/** sha256 of JSON.stringify(slot-pool.json's sectors) on main before the country map: which element owns each slot number. */
const SECTORS_BEFORE = "5086c082b314cf2c5158ac6982d39565f6ddf1de96750974e13974ef56f4119f";
/** sha256 of SHIFT High's 200-slot tile string (buildScene) on main before the country map. */
const SHIFT_TILES = "c5573baecca242294d78577362cae04e4e64739f6c2f871fadb0e6bcd49758a2";

describe("country map", () => {
  const c = country();

  it("keeps every slot number's element exactly as before (teams keep their plot numbers)", () => {
    expect(sha(JSON.stringify(SLOT_POOL.sectors))).toBe(SECTORS_BEFORE);
    for (const e of SECTOR_ORDER) expect(SLOT_POOL.sectors[e]).toHaveLength(40);
  });

  it("leaves SHIFT High's island byte-identical", () => {
    const tiles = buildScene([{ slot: 200, stage: 0, visitor: false, key: false, helper: false, lantern: false, name: null, mine: false, plain: true }]).tiles;
    expect(sha(tiles)).toBe(SHIFT_TILES);
    expect([layoutFor(200).cols, layoutFor(200).rows]).toEqual([100, 56]);
  });

  it("gives every slot its own spot with a 4 x 4 footprint on buildable land inside its element's region", () => {
    const wrong: string[] = [];
    const seen = new Set<string>();
    // SHIFT's lattice staggers rows 3 apart with a 4-row footprint, so a plot's tag row is the top row of the
    // plot below: where two elements meet, that shared strip belongs to one of them. Every other tile must be its own.
    const owners = new Map<number, Set<string>>();
    for (const slot of ALL_SLOTS) for (const k of footprint(c.spots[slot - 1]) ?? []) owners.set(k, (owners.get(k) ?? new Set()).add(sectorOf(slot)!));
    for (const slot of ALL_SLOTS) {
      const spot = c.spots[slot - 1];
      const key = `${spot.x},${spot.y}`;
      if (seen.has(key)) wrong.push(`${slot} shares a spot`);
      seen.add(key);
      const tiles = footprint(spot);
      if (!tiles) {
        wrong.push(`${slot} off the grid`);
        continue;
      }
      const own = SECTOR_ORDER.indexOf(sectorOf(slot)!);
      for (const k of tiles) {
        if (!isBuildable(c.kind[k])) wrong.push(`${slot} on terrain ${c.kind[k]}`);
        if (c.region[k] !== own && owners.get(k)!.size === 1) wrong.push(`${slot} outside its region`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("puts each element's lowest numbers nearest its region's heart", () => {
    for (const e of SECTOR_ORDER) {
      const h = REGION_HEARTS[e];
      // A spot's squared distance from its heart, in country tiles (spots are offsets from the plaza centre), as country.ts sorts them.
      const d = (s: { x: number; y: number }) => (COUNTRY_PCX + s.x + 1 - h.x) ** 2 + (COUNTRY_PCY + s.y - h.y) ** 2;
      const own = [...SLOT_POOL.sectors[e]].sort((a, b) => a - b).map((slot) => d(c.spots[slot - 1]));
      // Slot order never moves away from the heart and back: each number sits no nearer than the one before.
      for (let k = 1; k < own.length; k++) expect(own[k]).toBeGreaterThanOrEqual(own[k - 1]);
      expect(own[0]).toBeLessThan(own[own.length - 1]);
    }
  });

  it("has room for 40 plots in every region, a volcano, mountains, lakes and rivers", () => {
    for (const e of SECTOR_ORDER) expect(c.stats.capacity[e]).toBeGreaterThanOrEqual(40);
    for (const kind of [TERRAIN.volcano, TERRAIN.mountain, TERRAIN.lake, TERRAIN.river, TERRAIN.lava, TERRAIN.farm, TERRAIN.forest]) {
      expect(c.kind.includes(kind)).toBe(true);
    }
    // Rivers reach the sea: some river tile touches open sea.
    const W = c.cols;
    const mouth = c.kind.some((k, i) => k === TERRAIN.river && [i - 1, i + 1, i - W, i + W].some((n) => c.kind[n] === TERRAIN.sea));
    expect(mouth).toBe(true);
  });

  it("keeps the plaza centre where SHIFT's was, on open ground", () => {
    expect([COUNTRY_PCX, COUNTRY_PCY]).toEqual([50, 28]);
    expect(c.kind[COUNTRY_PCY * c.cols + COUNTRY_PCX]).toBe(TERRAIN.plaza);
    expect(SECTOR_ORDER[c.region[COUNTRY_PCY * c.cols + COUNTRY_PCX]]).toBe("aether");
  });

  it("is deterministic", () => {
    const again = buildCountry();
    expect(Buffer.from(again.kind).equals(Buffer.from(c.kind))).toBe(true);
    expect(Buffer.from(again.region).equals(Buffer.from(c.region))).toBe(true);
    expect(again.spots).toEqual(c.spots);
  });

  it("draws the same regions and terrain in both orientations", () => {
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
