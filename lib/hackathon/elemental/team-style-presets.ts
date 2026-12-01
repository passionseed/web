import { DEFAULT_STYLE, lockedChoices, type StylePart, type TeamNameStyle } from "./team-style";

/**
 * A few ready-made name styles for the hackathon home (Big, 2026-12-01: "show
 * a few custom style buttons, with the premium ones locked"). Each is a
 * combination of the existing name_style options (team-style.ts: font,
 * colour, effect, gradient pair), so the server's checkStyleSave() accepts it
 * exactly like a style built in the full editor. Nothing new is stored.
 *
 * The plain one is free. The others start locked: they open when a member's
 * Instagram Story proof is approved by staff (every style at once), or part
 * by part as the team's share links reach the device tiers. Looks only,
 * never a seat. Safe to import in the browser.
 */

export type StylePreset = { id: string; th: string; style: TeamNameStyle };

// copy: placeholder (Thai labels reviewed with the home copy)
export const STYLE_PRESETS = [
  { id: "classic", th: "คลาสสิก", style: DEFAULT_STYLE },
  { id: "wildfire", th: "ไฟป่า", style: { font: "chonburi", color: "flame", effect: "gradient", pair: "fire" } },
  { id: "river", th: "สายน้ำ", style: { font: "trirong-italic", color: "water", effect: "gradient", pair: "river" } },
  { id: "sign", th: "ป้ายร้าน", style: { font: "pattaya", color: "ember", effect: "offset", pair: "fire" } },
  { id: "pixel", th: "พิกเซล", style: { font: "chakra", color: "leaf", effect: "marker", pair: "fire" } },
  { id: "dusk", th: "ฟ้าค่ำ", style: { font: "sriracha", color: "aether", effect: "gradient", pair: "dusk" } },
] as const satisfies readonly StylePreset[];

export type PresetId = (typeof STYLE_PRESETS)[number]["id"];

/** Free for everyone: nothing in it differs from the default style. */
export const isFreePreset = (p: Pick<StylePreset, "style">): boolean => lockedChoices(p.style, 0, false).length === 0;

/** The parts of a preset this team hasn't unlocked yet (empty: it can be saved). */
export function presetLockedParts(p: Pick<StylePreset, "style">, devices: number, storyUnlocked: boolean): StylePart[] {
  return lockedChoices(p.style, devices, storyUnlocked);
}

export const presetOpen = (p: Pick<StylePreset, "style">, devices: number, storyUnlocked: boolean): boolean =>
  presetLockedParts(p, devices, storyUnlocked).length === 0;

const same = (a: TeamNameStyle, b: TeamNameStyle) =>
  a.font === b.font && a.color === b.color && a.effect === b.effect && (a.effect !== "gradient" || a.pair === b.pair);

/** The preset a saved style is, or null when it was built by hand in the full editor. The pair only matters for a gradient. */
export function presetOf(style: TeamNameStyle): PresetId | null {
  return STYLE_PRESETS.find((p) => same(p.style, style))?.id ?? null;
}

export const presetById = (id: string): StylePreset | null => STYLE_PRESETS.find((p) => p.id === id) ?? null;
