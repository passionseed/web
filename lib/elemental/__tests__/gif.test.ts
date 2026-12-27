import { elementalLayout } from "../island/layout";
import { elementalFrames } from "../island/frames";
import { renderElementalGif } from "../island/gif";
import { buildElementalScene } from "../island/scene";
import { Surface } from "../island/surface";

const PLOTS = buildElementalScene([
  { slot: 1, element: "water", counted: 3, lit: true, badges: 1 },
  { slot: 2, element: "fire", counted: 0, lit: false, badges: 0 },
  { slot: 7, element: "aether", counted: 9, lit: true, badges: 2 },
]);

function header(gif: Buffer) {
  return { magic: gif.subarray(0, 6).toString("latin1"), width: gif.readUInt16LE(6), height: gif.readUInt16LE(8) };
}

describe("renderElementalGif", () => {
  it("draws the landscape island as a looping GIF at Discord's size, the same bytes every time", () => {
    const a = renderElementalGif(PLOTS, { layout: "landscape", campfire: 0 });
    expect(header(a.gif)).toEqual({ magic: "GIF89a", width: 1600, height: 1152 });
    expect(a.frames).toBeGreaterThan(1);
    expect(renderElementalGif(PLOTS, { layout: "landscape", campfire: 0 }).gif.equals(a.gif)).toBe(true);
  });

  it("crops the portrait island to its land and puts the panel under it", () => {
    const layout = elementalLayout("portrait");
    const board = new Surface(layout.width, 40);
    const r = renderElementalGif(PLOTS, { layout: "portrait", board, health: { fire: 0.4 } });
    expect(header(r.gif)).toEqual({ magic: "GIF89a", width: layout.width, height: layout.landBoxPx.h + 64 + 40 });
  });

  it("refuses a panel of the wrong width", () => {
    expect(() => renderElementalGif(PLOTS, { layout: "portrait", board: new Surface(10, 10) })).toThrow(RangeError);
  });
});

describe("the live island's decor without name tags (the web's whole-island view)", () => {
  it("leaves out the tags and pips, keeps the flags, and leaves the default (the bot's pictures) unchanged", () => {
    const scene = buildElementalScene(Array.from({ length: 12 }, (_, i) => ({ slot: i + 1, element: "fire" as const, counted: 3, lit: true, badges: 2 })));
    const f = elementalFrames(scene, { layout: "landscape" });
    const paint = (options?: { tags?: boolean }) => {
      const s = new Surface(f.layout.width, f.layout.height);
      f.decor(s, { health: false, ...options });
      return s.px;
    };
    const tagged = paint();
    const bare = paint({ tags: false });
    expect(paint({ tags: true })).toEqual(tagged);
    expect(bare).not.toEqual(tagged);
    // Nothing is drawn without tags that the tagged layer lacks: the flags and lanterns are a subset.
    const inked = (px: Uint32Array) => px.reduce((n, v) => n + (v !== 0 ? 1 : 0), 0);
    expect(inked(bare)).toBeGreaterThan(0);
    expect(inked(bare)).toBeLessThan(inked(tagged));
    // Each plot's tag box is empty without tags.
    for (const p of f.plots) {
      for (let y = p.tag.y; y < p.tag.y + p.tag.h; y++) {
        for (let x = p.tag.x; x < p.tag.x + p.tag.w; x++) {
          const inFlag = x >= p.flag.x && x < p.flag.x + 16 && y >= p.flag.y && y < p.flag.y + 32;
          if (!inFlag) expect(bare[y * f.layout.width + x]).toBe(0);
        }
      }
    }
  });

  it("leaves out only the names with names: false, keeping number tags and pips (the web draws the names as text)", () => {
    const scene = buildElementalScene(Array.from({ length: 6 }, (_, i) => ({ slot: i + 1, element: "water" as const, counted: 2, lit: false, badges: 1 })));
    const f = elementalFrames(scene, { layout: "portrait" });
    const paint = (options: { tags?: boolean; names?: boolean }) => {
      const s = new Surface(f.layout.width, f.layout.height);
      f.decor(s, { health: false, ...options });
      return s.px;
    };
    // No names font: every plot shows its number, so names: false changes nothing.
    expect(f.plots.every((p) => p.name === null)).toBe(true);
    expect(paint({ names: false })).toEqual(paint({}));
    expect(paint({ names: false })).not.toEqual(paint({ tags: false }));
  });
});
