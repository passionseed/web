/**
 * @jest-environment node
 */
// The nightly card's fallbacks (features/schedule.ts cardFiles), with the
// drawing modules stubbed so each one can fail on demand.
import { SECTOR_ORDER, candidateSlots } from "../../../../lib/elemental/island/sectors";
import type { ElementalSettings } from "../context";
import { SCHEDULE } from "../copy/schedule";
import { MAX_IMAGE_BYTES, cardFiles, normalizeTotals, type CardIsland } from "../features/schedule";

const mockDrawBoard = jest.fn();
jest.mock("../board", () => {
  const actual = jest.requireActual("../board");
  return { ...actual, drawBoard: (...args: unknown[]) => mockDrawBoard(...args) };
});
const mockWebGif = jest.fn();
jest.mock("../webIsland", () => ({ renderWebIslandGif: (...args: unknown[]) => mockWebGif(...args) }));
const mockCardPng = jest.fn();
jest.mock("../../../../lib/elemental/island/card", () => {
  const actual = jest.requireActual("../../../../lib/elemental/island/card");
  return { ...actual, cardPng: (...args: unknown[]) => mockCardPng(...args) };
});

const mockRenderIsland = jest.fn();
jest.mock("../../../../lib/elemental/island/render", () => {
  const actual = jest.requireActual("../../../../lib/elemental/island/render");
  return { ...actual, renderIsland: (...args: unknown[]) => mockRenderIsland(...args) };
});

const render = jest.requireActual("../../../../lib/elemental/island/render") as typeof import("../../../../lib/elemental/island/render");
const board = jest.requireActual("../board") as typeof import("../board");
const pixel = jest.requireActual("../../../../lib/elemental/island/card") as typeof import("../../../../lib/elemental/island/card");

const SETTINGS = { healingEnabled: false, healPerTeam: 0, healSteps: 0 } as unknown as ElementalSettings;
const TOTALS = normalizeTotals({
  helped: 40,
  helped_today: 6,
  checked_in: 3,
  teams_total: 5,
  top_element: "fire",
  levels: { water: 4, earth: 2, air: 1, fire: 9, aether: 0 },
  teams: { water: 1, earth: 1, air: 1, fire: 1, aether: 1 },
});
const GIF = Buffer.concat([Buffer.from("GIF89a"), Buffer.alloc(16)]);

/** A small island; `seed` changes the counts so the GIF memo never serves an earlier test's GIF. */
function island(seed: number): CardIsland {
  const taken: number[] = [];
  const plots = SECTOR_ORDER.map((element, k) => {
    const slot = candidateSlots(element, taken)[0];
    taken.push(slot);
    return { slot, element, counted: seed + k, lit: k % 2 === 0, badges: 0 };
  });
  return { plots, legend: plots.map((p, k) => ({ slot: p.slot, element: p.element, projectName: `Team ${k + 1}` })) };
}

const names = (files: { name: string }[]) => files.map((f) => f.name);

let errorSpy: jest.SpyInstance;
beforeEach(() => {
  errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
  mockDrawBoard.mockImplementation(board.drawBoard);
  mockWebGif.mockReturnValue({ gif: GIF });
  mockCardPng.mockImplementation(pixel.cardPng);
  mockRenderIsland.mockImplementation(render.renderIsland);
});
afterEach(() => {
  errorSpy.mockRestore();
  jest.clearAllMocks();
});

describe("cardFiles", () => {
  test("both draw: the map GIF then the board PNG, the board naming the top teams", () => {
    const files = cardFiles(island(1), TOTALS, SETTINGS);
    expect(names(files)).toEqual(["card-map.gif", "card-board.png"]);
    const plots = mockDrawBoard.mock.calls[0][0].plots as { slot: number; name: string }[];
    expect(plots.map((p) => p.name)).toEqual(["Team 1", "Team 2", "Team 3", "Team 4", "Team 5"]);
  });

  test("a plot missing from the legend reaches the board with an empty name (it shows its plot number)", () => {
    const isl = island(2);
    cardFiles({ ...isl, legend: isl.legend!.slice(1) }, TOTALS, SETTINGS);
    expect(mockDrawBoard.mock.calls[0][0].plots[0].name).toBe("");
  });

  test("the board fails: the one still pixel card, not the map alone", () => {
    mockDrawBoard.mockImplementation(() => {
      throw new Error("canvas");
    });
    const files = cardFiles(island(3), TOTALS, SETTINGS);
    expect(names(files)).toEqual(["card.png"]);
    expect(files[0].description).toBe(SCHEDULE.cardAlt);
    expect(mockCardPng).toHaveBeenCalledTimes(1);
  });

  test("an oversized map GIF: the still map PNG (card-map.png) next to the board", () => {
    mockWebGif.mockReturnValue({ gif: Buffer.alloc(MAX_IMAGE_BYTES + 1) });
    const files = cardFiles(island(4), TOTALS, SETTINGS);
    expect(names(files)).toEqual(["card-map.png", "card-board.png"]);
    expect(files[0].contentType).toBe("image/png");
    expect(files[0].description).toBe(SCHEDULE.cardMapAlt);
    for (const f of files) expect(f.data.length).toBeLessThanOrEqual(MAX_IMAGE_BYTES);
  });

  test("board and pixel card both fail: the map alone, never the board alone", () => {
    mockDrawBoard.mockImplementation(() => {
      throw new Error("canvas");
    });
    mockCardPng.mockImplementation(() => {
      throw new Error("canvas");
    });
    expect(names(cardFiles(island(5), TOTALS, SETTINGS))).toEqual(["card-map.gif"]);
  });

  test("nothing but the board draws: no picture at all (the caption carries the numbers)", () => {
    // The map GIF is too big to send, its still PNG and the pixel card cannot be drawn.
    mockWebGif.mockReturnValue({ gif: Buffer.alloc(MAX_IMAGE_BYTES + 1) });
    mockRenderIsland.mockImplementation(() => {
      throw new Error("canvas");
    });
    mockCardPng.mockImplementation(() => {
      throw new Error("canvas");
    });
    expect(cardFiles(island(6), TOTALS, SETTINGS)).toEqual([]);
    expect(mockDrawBoard).toHaveBeenCalled();
  });
});
