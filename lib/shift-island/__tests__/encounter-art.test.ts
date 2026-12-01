import { RARITIES, encounterPool } from "../encounter";
import { CLIP_SIZE, HOLD_MS, ICON_SIZE, REVEAL_TICKS, TICK_MS, arrivalClip, clipMs, itemIcon, revealClip, type Clip } from "../encounter-art";
import { HOST_GRIDS, HOST_PALETTE } from "../seed-art";
import { TREE_ITEMS } from "../tree-style";

function colours(clip: Clip): Set<number> {
  const out = new Set<number>();
  for (const f of clip.frames) {
    const w = new Uint32Array(f.rgba.buffer, f.rgba.byteOffset, f.rgba.byteLength / 4);
    for (let i = 0; i < w.length; i++) out.add(w[i]);
  }
  return out;
}

/** True when the frame holds P'Seed's frame `name` drawn at (x, y): every opaque cell of the grid in its colour. */
function hostAt(clip: Clip, n: number, name: keyof typeof HOST_GRIDS, x: number, y: number): boolean {
  const f = clip.frames[n].rgba;
  return HOST_GRIDS[name].every((row, j) =>
    [...row].every((ch, i) => {
      const hex = HOST_PALETTE[ch];
      if (!hex) return true;
      const k = ((y + j) * CLIP_SIZE.w + x + i) * 4;
      const v = (f[k] << 16) | (f[k + 1] << 8) | f[k + 2];
      return v === Number.parseInt(hex.slice(1), 16);
    }),
  );
}

describe("itemIcon", () => {
  it("draws every look the encounter gives, at 16 x 16, in its own colours", () => {
    for (const item of encounterPool()) {
      const icon = itemIcon(item.id)!;
      expect(icon).toHaveLength(ICON_SIZE);
      expect(icon.every((row) => row.length === ICON_SIZE)).toBe(true);
      const used = new Set(icon.flat().filter(Boolean));
      expect(used.size).toBeGreaterThanOrEqual(2);
      if (item.colors) for (const c of used) expect(item.colors).toContain(c);
    }
  });

  it("knows every catalog look, and nothing else", () => {
    for (const item of TREE_ITEMS) expect(itemIcon(item.id)).not.toBeNull();
    expect(itemIcon("leaf:nope")).toBeNull();
  });
});

describe("the arrival", () => {
  const clip = arrivalClip();

  it("is a short clip at the native size that holds its last frame", () => {
    expect(clip.width).toBe(CLIP_SIZE.w);
    expect(clip.height).toBe(CLIP_SIZE.h);
    for (const f of clip.frames) expect(f.rgba.length).toBe(CLIP_SIZE.w * CLIP_SIZE.h * 4);
    const motion = clipMs(clip) - HOLD_MS;
    expect(motion).toBeGreaterThanOrEqual(2000);
    expect(motion).toBeLessThanOrEqual(3500);
    expect(clip.frames.at(-1)!.ms).toBe(HOLD_MS);
  });

  it("uses P'Seed's real frames and stays far under a GIF's 255 colours", () => {
    expect(clip.frames.some((_, n) => hostAt(clip, n, "wink", 8, 35))).toBe(true);
    expect(colours(clip).size).toBeLessThan(80);
  });

  it("is deterministic", () => {
    expect(arrivalClip().frames.map((f) => Buffer.from(f.rgba).toString("base64"))).toEqual(clip.frames.map((f) => Buffer.from(f.rgba).toString("base64")));
  });
});

describe("the reveal", () => {
  it("runs about 3 seconds (very rare about 4), and ends held on P'Seed's cheer", () => {
    for (const rarity of RARITIES) {
      const clip = revealClip(rarity, "leaf:jade");
      const motion = clipMs(clip) - HOLD_MS;
      const extra = rarity === "very_rare" ? REVEAL_TICKS.buildup * TICK_MS : 0;
      expect(motion).toBe(
        (REVEAL_TICKS.idle + REVEAL_TICKS.shake + REVEAL_TICKS.burst + REVEAL_TICKS.rise + REVEAL_TICKS.hold - 1) * TICK_MS + extra,
      );
      expect(motion).toBeGreaterThanOrEqual(2500);
      expect(motion).toBeLessThanOrEqual(rarity === "very_rare" ? 4200 : 3200);
      const last = clip.frames.length - 1;
      expect(hostAt(clip, last, "cheer", 4, 35) || hostAt(clip, last, "cheer", 4, 33)).toBe(true);
    }
  });

  it("shows the rarity at a glance: its own beam colour fills much of the final frame", () => {
    const share = (rarity: (typeof RARITIES)[number], hex: string) => {
      const f = revealClip(rarity, "bark:teak").frames.at(-1)!.rgba;
      const want = Number.parseInt(hex.slice(1), 16);
      let n = 0;
      for (let i = 0; i < f.length; i += 4) if (((f[i] << 16) | (f[i + 1] << 8) | f[i + 2]) === want) n++;
      return n / (f.length / 4);
    };
    expect(share("common", "#5DBB63")).toBeGreaterThan(0.05);
    expect(share("rare", "#3E8EDE")).toBeGreaterThan(0.05);
    expect(share("very_rare", "#F2B33D")).toBeGreaterThan(0.05);
    expect(share("common", "#3E8EDE")).toBe(0);
    expect(share("rare", "#F2B33D")).toBe(0);
  });

  it("stays under 255 colours for every look", () => {
    for (const item of encounterPool()) expect(colours(revealClip(item.rarity!, item.id)).size).toBeLessThan(255);
  });

  it("never strobes: the pale flash is one frame", () => {
    for (const rarity of RARITIES) {
      const clip = revealClip(rarity, "bloom:lotus");
      const k = (10 * CLIP_SIZE.w + 10) * 4;
      const pale = clip.frames.filter((f) => f.rgba[k] === 0xff && f.rgba[k + 1] === 0xf1 && f.rgba[k + 2] === 0xd6);
      expect(pale).toHaveLength(1);
    }
  });

  it("refuses a look the catalog does not have", () => {
    expect(() => revealClip("common", "leaf:nope")).toThrow(RangeError);
  });
});
