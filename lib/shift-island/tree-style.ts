/** SHIFT Island tree styles: the item catalog shared by the web, the bot and
 * the video renderer. Pure data and functions: no DOM, Node or Discord imports.
 */
export type TreeSlot = "shape" | "leaf" | "bark" | "bloom";
export type SeedId = "oak" | "sakura" | "pine" | "maple";
/** How rare a look is in P'Seed's encounter (lib/shift-island/encounter.ts holds the odds). */
export type Rarity = "common" | "rare" | "very_rare";

/** Full item ids, one per slot. */
export interface TreeStyle {
  shape: string;
  leaf: string;
  bark: string;
  bloom: string;
}

export interface TreeItem {
  id: string;
  slot: TreeSlot;
  name: string;
  /** Leaf and bark: dark to light. Bloom: [highlight, centre, petal]. */
  colors?: [string, string, string];
  /** Shape only: the leaf stamp rows, "#" is leaf. The canopy's outline per shape lives in tree-closeup.ts (inCanopy). */
  stamp?: string[];
  /**
   * The evening guest who brings this look (shift_quest_tree_items.guest):
   * only that guest's drop at the campfire gives it, never a round or quest
   * gift. "mentor": a staff night, when the founder or a mentor sat at the
   * fire during the guest's rest and was the guest. "pseed": P'Seed's own
   * looks, which only P'Seed's encounter gives (20261130160000), never a
   * round, quest or campfire gift. Undefined for the common catalog.
   */
  guest?: "boat" | "gull" | "fireflies" | "turtle" | "mentor" | "pseed";
  /**
   * Its rarity in P'Seed's encounter (shift_quest_tree_items.rarity,
   * 20261130160000); undefined: the encounter never gives it (the defaults and
   * the evening guests' looks).
   */
  rarity?: Rarity;
}

export const TREE_ITEMS: readonly TreeItem[] = [
  { id: "shape:round", slot: "shape", name: "กลม", stamp: [".##.", "####", "####", ".##."] },
  { id: "shape:maple", slot: "shape", name: "เมเปิล", stamp: ["..#..", "#.#.#", "#####", ".###.", "..#.."], rarity: "rare" },
  { id: "shape:heart", slot: "shape", name: "หัวใจ", stamp: ["##.##", "#####", ".###.", "..#.."], rarity: "rare" },
  { id: "shape:pine", slot: "shape", name: "สน", stamp: ["#...#", ".#.#.", "..#.."], rarity: "rare" },
  { id: "shape:willow", slot: "shape", name: "หลิว", stamp: ["#", "#", "#"], rarity: "rare" },
  { id: "shape:star", slot: "shape", name: "ดาว", stamp: [".#.", "###", ".#."], rarity: "very_rare" },

  { id: "leaf:forest", slot: "leaf", name: "ป่าเขียว", colors: ["#3B6A48", "#55894F", "#8AB65E"] },
  { id: "leaf:autumn", slot: "leaf", name: "ใบไม้แดง", colors: ["#8E3B2E", "#C9603A", "#EFA052"], rarity: "common" },
  { id: "leaf:mint", slot: "leaf", name: "มิ้นต์", colors: ["#2F6F73", "#3F9C96", "#86D1C0"], rarity: "common" },
  { id: "leaf:gold", slot: "leaf", name: "ทอง", colors: ["#9C7A22", "#C9A23A", "#F0D36A"], rarity: "rare" },
  { id: "leaf:dusk", slot: "leaf", name: "ม่วงค่ำ", colors: ["#4A3F73", "#6E5FA6", "#A596D9"], rarity: "rare" },
  { id: "leaf:sky", slot: "leaf", name: "ฟ้า", colors: ["#2F5E8C", "#4A86C0", "#8EC2EA"], rarity: "common" },

  { id: "bark:oak", slot: "bark", name: "โอ๊ก", colors: ["#79583F", "#A97950", "#C89561"] },
  { id: "bark:birch", slot: "bark", name: "เบิร์ช", colors: ["#5E5A52", "#CFC8B8", "#F2EEE3"], rarity: "common" },
  { id: "bark:ebony", slot: "bark", name: "ไม้ดำ", colors: ["#2B211C", "#4A3A32", "#6E5747"], rarity: "common" },
  { id: "bark:cedar", slot: "bark", name: "ซีดาร์แดง", colors: ["#6A2E22", "#9A4A32", "#C26A48"], rarity: "common" },
  { id: "bark:ash", slot: "bark", name: "เทา", colors: ["#55595C", "#80878A", "#AEB5B7"], rarity: "common" },

  { id: "bloom:cream", slot: "bloom", name: "ครีม", colors: ["#FFF1D6", "#F4C56A", "#ECA6B2"] },
  { id: "bloom:sakura", slot: "bloom", name: "ซากุระ", colors: ["#FFF0F4", "#F7D27A", "#F48FB1"], rarity: "common" },
  { id: "bloom:lantern", slot: "bloom", name: "โคมไฟ", colors: ["#FFF4C4", "#E9782F", "#F4C56A"], rarity: "common" },
  { id: "bloom:frost", slot: "bloom", name: "น้ำแข็ง", colors: ["#FFFFFF", "#7FB7E8", "#CFE8FF"], rarity: "common" },
  { id: "bloom:peach", slot: "bloom", name: "พีช", colors: ["#FFE3D0", "#F5A35C", "#F7B98E"], rarity: "common" },

  // The evening guests' looks (20261118150000_shift_quest_campfire_call, sort 23 to 32): colours only,
  // two per guest, given only by that guest's drop at the campfire; the last two only on a night the
  // founder or a mentor sat at the fire and was the guest. Names Thai reviewed (Gemini, Codex, Claude),
  // 2026-11-18. The migration's catalog rows carry ids only, so the names live here alone.
  { id: "leaf:seaglass", slot: "leaf", name: "แก้วทะเล", colors: ["#2E6B66", "#4FA39A", "#A8E0D2"], guest: "boat" },
  { id: "bark:driftwood", slot: "bark", name: "ไม้ลอยน้ำ", colors: ["#6B6258", "#A39A8C", "#D9D1C3"], guest: "boat" },
  { id: "bloom:shell", slot: "bloom", name: "เปลือกหอย", colors: ["#FFF6EE", "#F2C9A0", "#F6D5DA"], guest: "gull" },
  { id: "leaf:seafoam", slot: "leaf", name: "ฟองคลื่น", colors: ["#3E7C86", "#76B8BF", "#D3F1EF"], guest: "gull" },
  { id: "bloom:firefly", slot: "bloom", name: "แสงหิ่งห้อย", colors: ["#FFFBD6", "#C9E04A", "#F3F08A"], guest: "fireflies" },
  { id: "bark:moonlit", slot: "bark", name: "แสงจันทร์", colors: ["#2E3550", "#59618A", "#9CA6CF"], guest: "fireflies" },
  { id: "bloom:pearl", slot: "bloom", name: "ไข่มุก", colors: ["#FFFFFF", "#E6DCEB", "#F4EEF2"], guest: "turtle" },
  { id: "leaf:kelp", slot: "leaf", name: "สาหร่ายทะเล", colors: ["#3A4A22", "#5C7330", "#8FA552"], guest: "turtle" },
  { id: "leaf:ember", slot: "leaf", name: "ถ่านไฟแดง", colors: ["#4A2620", "#A8452C", "#F2A14A"], guest: "mentor" },
  { id: "bloom:starlit", slot: "bloom", name: "แสงดาว", colors: ["#FFFFFF", "#F6D86B", "#BFD3F2"], guest: "mentor" },

  // P'Seed's own looks (20261130160000_shift_quest_encounter, sort 33 to 41): colours only, three per rarity
  // tier, given only by P'Seed's encounter. Names DRAFT until the three-model Thai review (root AGENTS.md).
  { id: "leaf:sprout", slot: "leaf", name: "ยอดอ่อน", colors: ["#4E7A2A", "#7DAF3A", "#C2DE6A"], guest: "pseed", rarity: "common" },
  { id: "bark:teak", slot: "bark", name: "ไม้สัก", colors: ["#6B4220", "#9C6A35", "#C9975A"], guest: "pseed", rarity: "common" },
  { id: "bloom:marigold", slot: "bloom", name: "ดาวเรือง", colors: ["#FFF0B8", "#E07A1F", "#F5A623"], guest: "pseed", rarity: "common" },
  { id: "leaf:jade", slot: "leaf", name: "หยก", colors: ["#1F5E4A", "#3C8F6E", "#7FC9A4"], guest: "pseed", rarity: "rare" },
  { id: "bark:rosewood", slot: "bark", name: "ไม้พะยูง", colors: ["#4A1E1A", "#7A3328", "#A85A45"], guest: "pseed", rarity: "rare" },
  { id: "bloom:lotus", slot: "bloom", name: "บัวหลวง", colors: ["#FFF5F8", "#F2C14E", "#E88AAE"], guest: "pseed", rarity: "rare" },
  { id: "leaf:flame", slot: "leaf", name: "เปลวไฟ P'Seed", colors: ["#B5520F", "#FF8F19", "#FFC33E"], guest: "pseed", rarity: "very_rare" },
  { id: "bark:gilded", slot: "bark", name: "เปลือกทอง", colors: ["#7A5418", "#C9922A", "#F2C45A"], guest: "pseed", rarity: "very_rare" },
  { id: "bloom:spark", slot: "bloom", name: "ประกายไฟ", colors: ["#FFFFFF", "#FFE31E", "#FF8F19"], guest: "pseed", rarity: "very_rare" },
];

export const DEFAULT_STYLE: TreeStyle = {
  shape: "shape:round",
  leaf: "leaf:forest",
  bark: "bark:oak",
  bloom: "bloom:cream",
};

export const SEEDS: Record<SeedId, { name: string; style: TreeStyle }> = {
  oak: { name: "ต้นโอ๊ก", style: { ...DEFAULT_STYLE } },
  sakura: {
    name: "ซากุระ",
    style: { shape: "shape:heart", leaf: "leaf:forest", bark: "bark:cedar", bloom: "bloom:sakura" },
  },
  pine: {
    name: "สน",
    style: { shape: "shape:pine", leaf: "leaf:mint", bark: "bark:ebony", bloom: "bloom:frost" },
  },
  maple: {
    name: "เมเปิล",
    style: { shape: "shape:maple", leaf: "leaf:autumn", bark: "bark:birch", bloom: "bloom:lantern" },
  },
};

const BY_ID = new Map(TREE_ITEMS.map((i) => [i.id, i]));
const SLOTS: TreeSlot[] = ["shape", "leaf", "bark", "bloom"];

export function treeItem(id: string): TreeItem | null {
  return BY_ID.get(id) ?? null;
}

/** One option a gift can still give: the item, and its index in the gift as stored (the bot's pick buttons carry it). */
export interface OpenOption {
  index: number;
  item: TreeItem;
}

/**
 * A gift's options the team can still take, in the gift's order: catalog
 * items the team does not own. The database keeps a gift's options as they
 * were when it was made, so an item the team came to own since (a teammate
 * took it from another gift) is left out here; defaults are always owned.
 */
export function openOptions(owned: readonly string[], options: readonly string[]): OpenOption[] {
  const have = new Set(owned);
  return options.flatMap((id, index) => {
    const item = BY_ID.get(id);
    return item && DEFAULT_STYLE[item.slot] !== id && !have.has(id) ? [{ index, item }] : [];
  });
}

/** The waiting gifts that still offer something, oldest first: a gift whose every option the team owns is skipped. */
export function openGifts<G extends { options: readonly string[] }>(owned: readonly string[], gifts: readonly G[]): G[] {
  return gifts.filter((gift) => openOptions(owned, gift.options).length > 0);
}

/** Coerce stored or user data into a valid style: unknown or missing slots get the default. */
export function resolveStyle(raw: unknown): TreeStyle {
  const src = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out = { ...DEFAULT_STYLE };
  for (const slot of SLOTS) {
    const v = src[slot];
    if (typeof v === "string" && BY_ID.get(v)?.slot === slot) out[slot] = v;
  }
  return out;
}

const LEAF_KEYS: Record<string, number> = { l: 0, m: 1, n: 2 };
const BLOOM_KEYS: Record<string, number> = { f: 0, y: 1, p: 2 };
const BARK_KEYS: Record<string, number> = { b: 0, c: 1, e: 2 };
/** Tree sprites are 32x40; rows 30+ are soil and keep their palette colours. */
const SOIL_ROW = 30;

/** Override hex for a tree sprite pixel, or null to use the sprite PALETTE. */
export function mapTreeColor(style: TreeStyle, ch: string, row: number): string | null {
  if (ch in LEAF_KEYS) return treeItem(style.leaf)?.colors?.[LEAF_KEYS[ch]] ?? null;
  if (ch in BLOOM_KEYS) return treeItem(style.bloom)?.colors?.[BLOOM_KEYS[ch]] ?? null;
  if (ch in BARK_KEYS && row < SOIL_ROW) return treeItem(style.bark)?.colors?.[BARK_KEYS[ch]] ?? null;
  return null;
}
