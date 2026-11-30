import fs from "node:fs";
import path from "node:path";

import {
  ENCOUNTER_BLOCK_MINUTES,
  ENCOUNTER_DAILY_CAP,
  ENCOUNTER_ODDS,
  RARITIES,
  encounterOpenFrom,
  encounterPool,
  encountersFrom,
  hasChest,
  rarityGems,
} from "../encounter";
import { DEFAULT_STYLE, SEEDS, TREE_ITEMS } from "../tree-style";

const MIGRATION = fs.readFileSync(
  path.join(__dirname, "../../../supabase/migrations/20261130160000_shift_quest_encounter.sql"),
  "utf8",
);
const GIFT = "7b0e9d0a-1111-4222-8333-444455556666";

describe("the odds: one constant in SQL, mirrored here", () => {
  it("matches shift_quest__encounter_odds in the migration and adds up to 100", () => {
    const line = MIGRATION.match(/SELECT '(\{"common"[^']+\})'::jsonb;/);
    expect(line).not.toBeNull();
    expect(JSON.parse(line![1])).toEqual(ENCOUNTER_ODDS);
    expect(ENCOUNTER_ODDS.common + ENCOUNTER_ODDS.rare + ENCOUNTER_ODDS.very_rare).toBe(100);
  });

  it("matches the block and the daily cap", () => {
    expect(MIGRATION).toMatch(new RegExp(`shift_quest__encounter_block_seconds\\(\\)[\\s\\S]*?SELECT ${ENCOUNTER_BLOCK_MINUTES * 60};`));
    expect(MIGRATION).toMatch(new RegExp(`shift_quest__encounter_daily_cap\\(\\)[\\s\\S]*?SELECT ${ENCOUNTER_DAILY_CAP};`));
  });
});

describe("the prize pool", () => {
  it("gives every catalog look the migration's rarity", () => {
    const block = MIGRATION.slice(MIGRATION.indexOf("UPDATE public.shift_quest_tree_items i"), MIGRATION.indexOf(") AS r (id, rarity)"));
    const fromSql = Object.fromEntries([...block.matchAll(/\('([a-z]+:[a-z]+)', '([a-z_]+)'\)/g)].map((m) => [m[1], m[2]]));
    const fromCode = Object.fromEntries(encounterPool().map((i) => [i.id, i.rarity]));
    expect(fromCode).toEqual(fromSql);
  });

  it("adds P'Seed's 9 colour looks after the evening guests', as the migration inserts them", () => {
    const pseed = TREE_ITEMS.filter((i) => i.guest === "pseed");
    const rows = [...MIGRATION.matchAll(/\('([a-z]+:[a-z]+)', '([a-z]+)', false, (\d+), 'pseed'\)/g)];
    expect(pseed.map((i) => [i.id, i.slot])).toEqual(rows.map((r) => [r[1], r[2]]));
    expect(rows.map((r) => Number(r[3]))).toEqual([33, 34, 35, 36, 37, 38, 39, 40, 41]);
    expect(TREE_ITEMS.slice(32)).toEqual(pseed);
    for (const rarity of RARITIES) expect(pseed.filter((i) => i.rarity === rarity)).toHaveLength(3);
    for (const i of pseed) {
      expect(i.slot).not.toBe("shape");
      expect(i.colors).toHaveLength(3);
      for (const c of i.colors!) expect(c).toMatch(/^#[0-9A-F]{6}$/);
      for (const s of Object.values(SEEDS)) expect(Object.values(s.style)).not.toContain(i.id);
    }
  });

  it("never holds a default or an evening guest's look; 14 common, 9 rare, 4 very rare", () => {
    const pool = encounterPool();
    expect(pool.some((i) => Object.values(DEFAULT_STYLE).includes(i.id))).toBe(false);
    expect(pool.some((i) => i.guest && i.guest !== "pseed")).toBe(false);
    expect(RARITIES.map((r) => pool.filter((i) => i.rarity === r).length)).toEqual([14, 9, 4]);
  });

  it("shows one, two or three gems", () => {
    expect(RARITIES.map(rarityGems)).toEqual([1, 2, 3]);
  });
});

describe("encountersFrom", () => {
  it("reads the island's state and drops looks the catalog does not know", () => {
    const state = encountersFrom({
      odds: ENCOUNTER_ODDS,
      mine: 2,
      kept: false,
      chests: [
        { gift: GIFT, item: "leaf:jade", rarity: "rare" },
        { gift: GIFT, item: "leaf:nope", rarity: "rare" },
        { gift: "nope", item: "leaf:jade", rarity: "rare" },
      ],
    });
    expect(state).toEqual({ odds: ENCOUNTER_ODDS, mine: 2, kept: false, chests: [{ gift: GIFT, item: "leaf:jade", rarity: "rare" }] });
    expect(hasChest(state)).toBe(true);
  });

  it("refuses other shapes, and falls back to the code's odds", () => {
    expect(encountersFrom(null)).toBeNull();
    expect(encountersFrom({ chests: [] })).toBeNull();
    expect(encountersFrom({ kept: true, chests: [], mine: -1 })).toEqual({ odds: ENCOUNTER_ODDS, mine: 0, kept: true, chests: [] });
  });

  it("has a chest to tap only for a chest, or an own encounter the team can still open", () => {
    expect(hasChest({ odds: ENCOUNTER_ODDS, mine: 1, kept: false, chests: [] })).toBe(true);
    expect(hasChest({ odds: ENCOUNTER_ODDS, mine: 1, kept: true, chests: [] })).toBe(false);
    expect(hasChest({ odds: ENCOUNTER_ODDS, mine: 0, kept: false, chests: [] })).toBe(false);
    expect(hasChest(null)).toBe(false);
  });
});

describe("encounterOpenFrom", () => {
  it("reads an opened encounter as a one-option gift", () => {
    expect(encounterOpenFrom({ state: "opened", item: "bloom:spark", rarity: "very_rare", gift: { id: GIFT, options: ["bloom:spark"] }, left: 1 })).toEqual({
      state: "opened",
      item: "bloom:spark",
      rarity: "very_rare",
      gift: { id: GIFT, options: ["bloom:spark"] },
      left: 1,
    });
  });

  it("reads the other states and refuses anything else", () => {
    for (const state of ["none", "noplot", "kept", "staff"]) expect(encounterOpenFrom({ state, left: 0 })).toEqual({ state, left: 0 });
    expect(encounterOpenFrom({ state: "opened", item: "leaf:nope", rarity: "rare", gift: { id: GIFT } })).toBeNull();
    expect(encounterOpenFrom({ state: "opened", item: "leaf:jade", rarity: "epic", gift: { id: GIFT } })).toBeNull();
    expect(encounterOpenFrom({ state: "won" })).toBeNull();
    expect(encounterOpenFrom("opened")).toBeNull();
  });
});
