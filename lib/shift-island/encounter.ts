/**
 * P'Seed's encounter (20261130160000_shift_quest_encounter), shared by the
 * browser, the server and the bot. Pure and client-safe: the database earns,
 * rolls and records; this file holds the odds as code reads them, the prize
 * pool as the catalog has it, and checks the shapes the database answers.
 *
 * Free, earned by time together in voice: every 30 minutes with someone is one
 * encounter, at most 2 a Bangkok day. No currency, nothing to buy, nothing
 * lost for skipping. Each opened encounter gives the TEAM one tree look it
 * does not own yet.
 */
import { TREE_ITEMS, treeItem, type Rarity, type TreeItem } from "./tree-style";

export type { Rarity } from "./tree-style";

/**
 * The fixed odds, in percent (shift_quest__encounter_odds in the migration:
 * the one place they live; lib/shift-island/__tests__/encounter.test.ts reads
 * that line and fails when the two differ). Shown to students as is.
 */
export const ENCOUNTER_ODDS: Readonly<Record<Rarity, number>> = { common: 70, rare: 25, very_rare: 5 };

/** Minutes together in voice that earn one encounter (shift_quest__encounter_block_seconds / 60). */
export const ENCOUNTER_BLOCK_MINUTES = 30;
/** Encounters a student can earn in one Bangkok day (shift_quest__encounter_daily_cap). */
export const ENCOUNTER_DAILY_CAP = 2;

/** Rarities from the most common to the rarest. */
export const RARITIES: readonly Rarity[] = ["common", "rare", "very_rare"];

/**
 * Each rarity's colours, hard pixel tones (never a gradient): ray is the
 * beams' body, core their bright middle and the sparkles, deep the shade.
 * Common green, rare blue, very rare gold.
 */
export const RARITY_COLORS: Readonly<Record<Rarity, { ray: string; core: string; deep: string }>> = {
  common: { ray: "#5DBB63", core: "#C8F2B4", deep: "#2F7A45" },
  rare: { ray: "#3E8EDE", core: "#BFE4FF", deep: "#1F4F8F" },
  very_rare: { ray: "#F2B33D", core: "#FFF1A8", deep: "#A8661A" },
};

/** How many gems a rarity shows under its look: 1, 2 or 3. */
export function rarityGems(rarity: Rarity): number {
  return RARITIES.indexOf(rarity) + 1;
}

/** The encounter's prize pool: every catalog look with a rarity, in catalog order. */
export function encounterPool(): TreeItem[] {
  return TREE_ITEMS.filter((item) => item.rarity !== undefined);
}

export function isRarity(value: unknown): value is Rarity {
  return value === "common" || value === "rare" || value === "very_rare";
}

/** One unopened chest on the team's plot: an encounter gift no one has put on the tree yet. */
export interface EncounterChest {
  /** The tree gift's id (shift_quest_tree_pick takes it). */
  gift: string;
  /** The one look it gives. */
  item: string;
  rarity: Rarity;
}

/** shift_quest_encounters, checked: what the island shows. */
export interface EncounterState {
  odds: Record<Rarity, number>;
  /** The viewer's own encounters waiting to be opened. */
  mine: number;
  /** The team owns every look the encounter gives: a waiting encounter stays with P'Seed. */
  kept: boolean;
  /** The team's chests, oldest first. */
  chests: EncounterChest[];
}

/** shift_quest_encounter_open's answer, checked. */
export type EncounterOpen =
  | { state: "opened"; item: string; rarity: Rarity; gift: { id: string; options: string[] }; left: number }
  | { state: "none" | "noplot" | "kept" | "staff"; left: number };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function record(raw: unknown): Record<string, unknown> | null {
  return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
}

const count = (v: unknown): number => (typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? Math.min(v, 99) : 0);

function oddsFrom(raw: unknown): Record<Rarity, number> {
  const r = record(raw);
  if (!r) return { ...ENCOUNTER_ODDS };
  const out = { ...ENCOUNTER_ODDS };
  for (const rarity of RARITIES) {
    const v = r[rarity];
    if (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100) out[rarity] = v;
  }
  return out;
}

/** shift_quest_encounters, checked; null for anything that is not that shape. Unknown looks are dropped. */
export function encountersFrom(raw: unknown): EncounterState | null {
  const r = record(raw);
  if (!r || !Array.isArray(r.chests) || typeof r.kept !== "boolean") return null;
  const chests: EncounterChest[] = [];
  for (const c of r.chests) {
    const x = record(c);
    if (!x || typeof x.gift !== "string" || !UUID.test(x.gift) || typeof x.item !== "string" || !treeItem(x.item)) continue;
    chests.push({ gift: x.gift, item: x.item, rarity: isRarity(x.rarity) ? x.rarity : "common" });
  }
  return { odds: oddsFrom(r.odds), mine: count(r.mine), kept: r.kept, chests };
}

/** shift_quest_encounter_open, checked; null for anything else (an opened look the catalog does not know included). */
export function encounterOpenFrom(raw: unknown): EncounterOpen | null {
  const r = record(raw);
  if (!r) return null;
  const left = count(r.left);
  if (r.state === "opened") {
    const gift = record(r.gift);
    if (typeof r.item !== "string" || !treeItem(r.item) || !isRarity(r.rarity)) return null;
    if (!gift || typeof gift.id !== "string" || !UUID.test(gift.id)) return null;
    return { state: "opened", item: r.item, rarity: r.rarity, gift: { id: gift.id, options: [r.item] }, left };
  }
  if (r.state === "none" || r.state === "noplot" || r.state === "kept" || r.state === "staff") return { state: r.state, left };
  return null;
}

/** Something to tap on the team's plot: a chest to reveal, or one of the viewer's own encounters to open. */
export function hasChest(state: EncounterState | null | undefined): boolean {
  return !!state && (state.chests.length > 0 || (state.mine > 0 && !state.kept));
}
