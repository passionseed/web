import { elementalLayout } from "../island/layout";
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
