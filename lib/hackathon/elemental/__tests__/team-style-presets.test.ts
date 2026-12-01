import { checkStyleSave, DEFAULT_STYLE, parseStyle, TEAM_STYLE_TIERS } from "../team-style";
import { isFreePreset, presetById, presetLockedParts, presetOf, presetOpen, STYLE_PRESETS } from "../team-style-presets";

describe("STYLE_PRESETS: a few ready-made styles from the existing options", () => {
  it("is made only of options the server accepts", () => {
    for (const p of STYLE_PRESETS) expect(parseStyle(p.style)).toEqual(p.style);
  });

  it("has distinct ids and looks", () => {
    expect(new Set(STYLE_PRESETS.map((p) => p.id)).size).toBe(STYLE_PRESETS.length);
    for (const p of STYLE_PRESETS) expect(presetOf(p.style)).toBe(p.id);
  });

  it("has exactly one free style, the plain default; the rest are premium", () => {
    expect(STYLE_PRESETS.filter(isFreePreset).map((p) => p.id)).toEqual(["classic"]);
    expect(presetById("classic")!.style).toEqual(DEFAULT_STYLE);
  });
});

describe("premium styles start locked and open with an approved Story proof", () => {
  const premium = STYLE_PRESETS.filter((p) => !isFreePreset(p));

  it("locks every premium style for a team with no devices and no approved proof", () => {
    for (const p of premium) {
      expect(presetOpen(p, 0, false)).toBe(false);
      expect(presetLockedParts(p, 0, false).length).toBeGreaterThan(0);
      // The server refuses the save too.
      expect(checkStyleSave(p.style, 0, false)).toEqual(expect.objectContaining({ ok: false, error: "locked" }));
    }
    expect(presetOpen(presetById("classic")!, 0, false)).toBe(true);
  });

  it("opens every style once a member's Story proof is approved, and the server takes it", () => {
    for (const p of STYLE_PRESETS) {
      expect(presetOpen(p, 0, true)).toBe(true);
      expect(checkStyleSave(p.style, 0, true)).toEqual({ ok: true, style: p.style });
    }
  });

  it("also opens part by part with the team's share-link devices, as the full editor does", () => {
    for (const p of premium) expect(presetOpen(p, TEAM_STYLE_TIERS.effect, false)).toBe(true);
    // At 10 devices only colours open; every premium style also changes the font or the effect.
    expect(premium.every((p) => !presetOpen(p, TEAM_STYLE_TIERS.color, false))).toBe(true);
  });
});

describe("presetOf", () => {
  it("is null for a style built by hand in the full editor", () => {
    expect(presetOf({ font: "chakra", color: "rose", effect: "solid", pair: "fire" })).toBeNull();
  });

  it("ignores the gradient pair when the effect isn't a gradient", () => {
    expect(presetOf({ ...DEFAULT_STYLE, pair: "dusk" })).toBe("classic");
  });
});
