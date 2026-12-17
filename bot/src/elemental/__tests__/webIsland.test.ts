import { renderElementalGif } from "../../../../lib/elemental/island/gif";
import { elementalLayout } from "../../../../lib/elemental/island/layout";
import { buildElementalScene } from "../../../../lib/elemental/island/scene";
import { BOARD_HEIGHT, drawBoard } from "../board";
import { SCHEDULE } from "../copy/schedule";
import { IslandFx } from "../../../../lib/shift-island/live/fx";
import { renderWebIslandGif } from "../webIsland";

const PLOTS = buildElementalScene([
  { slot: 1, element: "water", counted: 3, lit: true, badges: 1 },
  { slot: 2, element: "fire", counted: 0, lit: false, badges: 0 },
  { slot: 9, element: "aether", counted: 9, lit: true, badges: 2 },
]);

const header = (gif: Buffer) => ({ magic: gif.subarray(0, 6).toString("latin1"), width: gif.readUInt16LE(6), height: gif.readUInt16LE(8) });

describe("renderWebIslandGif", () => {
  it("draws the landscape island in the web's look: a looping GIF of the same size, richer than the plain tiles", () => {
    const web = renderWebIslandGif(PLOTS, { layout: "landscape", campfire: 2, visitors: 3 });
    expect(header(web.gif)).toEqual({ magic: "GIF89a", width: 1600, height: 1152 });
    expect(web.frames).toBeGreaterThan(1);
    const plain = renderElementalGif(PLOTS, { layout: "landscape", campfire: 2, visitors: 3 });
    expect(web.gif.equals(plain.gif)).toBe(false);
  });

  it("puts the leaderboard under the cropped portrait island, at dusk too", () => {
    const layout = elementalLayout("portrait");
    const board = drawBoard(
      { labels: SCHEDULE.board, helped: 12, helpedToday: 3, checkedIn: 2, teamsTotal: 3, levels: { water: 3, aether: 9 }, teams: { water: 1, fire: 1, aether: 1 }, plots: [] },
      layout.width
    );
    const r = renderWebIslandGif(PLOTS, { layout: "portrait", board, phase: "dusk" });
    expect(header(r.gif)).toEqual({ magic: "GIF89a", width: layout.width, height: layout.landBoxPx.h + 64 + BOARD_HEIGHT });
  });

  it("lays the country as the ground: no SHIFT terrain, so no gust of SHIFT grass over the volcano, and the trees keep their shadows", () => {
    const proto = IslandFx.prototype as unknown as Record<string, (...args: unknown[]) => unknown>;
    const terrain = jest.spyOn(proto, "terrainOf");
    const sway = jest.spyOn(proto, "bakeSway");
    const shadows = jest.spyOn(proto, "bakeShadows");
    try {
      renderWebIslandGif(PLOTS, { layout: "landscape" });
      expect(terrain).not.toHaveBeenCalled();
      expect(sway).not.toHaveBeenCalled();
      expect(shadows).toHaveBeenCalledTimes(1);
    } finally {
      terrain.mockRestore();
      sway.mockRestore();
      shadows.mockRestore();
    }
  });

  it("draws each team's name on its plot, and the plot number where a team has no name", () => {
    const named = buildElementalScene([
      { slot: 1, element: "water", counted: 3, lit: true, badges: 1, name: "ทีมน้ำใสใจจริง" },
      { slot: 2, element: "fire", counted: 0, lit: false, badges: 0, name: "" },
      { slot: 9, element: "aether", counted: 9, lit: true, badges: 2 },
    ]);
    const a = renderWebIslandGif(named, { layout: "landscape" }).gif;
    const b = renderWebIslandGif(PLOTS, { layout: "landscape" }).gif;
    expect(a.equals(b)).toBe(false);
  });
});
