import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { toast } from "sonner";

import { placePiece, undoPiece } from "@/app/shift/island/build-actions";
import type { BuildState } from "@/lib/shift-island/builds";
import type { IslandHotspot } from "@/lib/shift-island/picture";
import type { MyTree } from "@/lib/supabase/shift-quests/types";

import { BuildEntry } from "../build/BuildEntry";
import { BuildSheet } from "../build/BuildSheet";
import { BUILD } from "../build/copy";
import { PlotSheet } from "../PlotSheet";
import { TreeSheet } from "../tree/TreeSheet";

jest.mock("@/app/shift/island/build-actions", () => ({ placePiece: jest.fn(), undoPiece: jest.fn() }));
jest.mock("@/app/shift/island/tree-actions", () => ({ plantSeed: jest.fn(), pickGift: jest.fn(), equipItem: jest.fn() }));
jest.mock("@/app/shift/island/evidence-actions", () => ({ setTeamProblem: jest.fn() }));
jest.mock("@/app/shift/island/news-actions", () => ({ hideTeamNews: jest.fn() }));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

jest.mock("../IslandSheet", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    IslandSheet: ({ open, title, description, children }: { open: boolean; title: string; description?: string; children: unknown }) =>
      open ? createElement("div", { role: "dialog", "aria-label": title }, createElement("p", null, description), children as never) : null,
  };
});

// The close-up canvas: what it was asked to draw (jsdom has no 2D canvas).
jest.mock("../tree/TreeCanvas", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    TreeCanvas: ({ pieces }: { pieces?: unknown }) => createElement("div", { "data-testid": "tree-canvas", "data-pieces": JSON.stringify(pieces ?? []) }),
  };
});

const place = placePiece as jest.MockedFunction<typeof placePiece>;
const undo = undoPiece as jest.MockedFunction<typeof undoPiece>;

const TREE: MyTree = {
  seed: "oak",
  equipped: { shape: "shape:round", leaf: "leaf:forest", bark: "bark:oak", bloom: "bloom:cream" },
  owned: [],
  gifts: [],
  roots: { count: 2, recent: 0 },
  stage: 3,
};

function builds(over: Partial<BuildState> = {}): BuildState {
  return { open: true, project: true, earned: 2, placed: 0, pieces: [], undo: null, island: [], ...over };
}

const tile = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });
/** The pieces the close-up was asked to draw (the first canvas: wardrobe tiles come after it). */
const drawn = () => JSON.parse(screen.getAllByTestId("tree-canvas")[0].getAttribute("data-pieces") ?? "[]");

beforeEach(() => {
  place.mockReset();
  undo.mockReset();
  (toast.success as jest.Mock).mockReset();
  (toast.error as jest.Mock).mockReset();
});

describe("BuildSheet", () => {
  it("says how many pieces wait and how they are earned, and lists the whole catalog", () => {
    render(<BuildSheet open onClose={() => {}} builds={builds()} closeup={null} />);
    expect(screen.getByRole("status")).toHaveTextContent(BUILD.left(2));
    expect(screen.getByText(BUILD.earn)).toBeInTheDocument();
    for (const name of Object.values(BUILD.pieces)) expect(tile(name)).toBeEnabled();
    expect(within(tile(BUILD.pieces.flowers)).getByText(BUILD.fresh)).toBeInTheDocument();
  });

  it("places a piece with one tap and shows the plot as the database answers", async () => {
    place.mockResolvedValue({ ok: true, data: { builds: builds({ placed: 1, pieces: [{ piece: "hut", level: 1, spot: 1 }], undo: { piece: "hut", level: 1 } }) } });
    render(<BuildSheet open onClose={() => {}} builds={builds()} closeup={{ style: TREE.equipped, stage: 3, seeded: true, roots: TREE.roots }} />);
    await act(async () => {
      fireEvent.click(tile(BUILD.pieces.hut));
    });
    expect(place).toHaveBeenCalledWith("hut");
    expect(toast.success).toHaveBeenCalledWith(BUILD.placed(BUILD.pieces.hut));
    expect(screen.getByRole("status")).toHaveTextContent(BUILD.left(1));
    expect(drawn()).toEqual([{ piece: "hut", level: 1, spot: 1 }]);
    expect(within(tile(BUILD.pieces.hut)).getByText(BUILD.grow(2))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: BUILD.undo(BUILD.pieces.hut) })).toBeInTheDocument();
  });

  it("takes back the last piece with one tap", async () => {
    undo.mockResolvedValue({ ok: true, data: { builds: builds() } });
    render(<BuildSheet open onClose={() => {}} builds={builds({ placed: 1, pieces: [{ piece: "hut", level: 1, spot: 1 }], undo: { piece: "hut", level: 1 } })} closeup={null} />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: BUILD.undo(BUILD.pieces.hut) }));
    });
    expect(undo).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith(BUILD.undone);
    expect(screen.queryByRole("button", { name: BUILD.undo(BUILD.pieces.hut) })).not.toBeInTheDocument();
  });

  it("shows a refusal in Thai and keeps the plot", async () => {
    place.mockResolvedValue({ ok: false, code: "no_pieces", error: "ยังไม่มีชิ้นส่วนรอวาง" });
    render(<BuildSheet open onClose={() => {}} builds={builds()} closeup={null} />);
    await act(async () => {
      fireEvent.click(tile(BUILD.pieces.flowers));
    });
    expect(toast.error).toHaveBeenCalledWith("ยังไม่มีชิ้นส่วนรอวาง");
    expect(screen.getByRole("status")).toHaveTextContent(BUILD.left(2));
  });

  it("disables every tile when nothing waits, with a nudge and no guilt", () => {
    render(<BuildSheet open onClose={() => {}} builds={builds({ earned: 1, placed: 1, pieces: [{ piece: "well", level: 1, spot: 1 }] })} closeup={null} />);
    expect(screen.getByText(BUILD.none)).toBeInTheDocument();
    for (const name of Object.values(BUILD.pieces)) expect(tile(name)).toBeDisabled();
    expect(within(tile(BUILD.pieces.well)).getByText(BUILD.maxed)).toBeInTheDocument();
  });

  it("after the season: closed, every piece kept, nothing to tap", () => {
    render(<BuildSheet open onClose={() => {}} builds={builds({ open: false, pieces: [{ piece: "flowers", level: 2, spot: 1 }] })} closeup={null} />);
    expect(screen.getByRole("status")).toHaveTextContent(BUILD.closed);
    for (const name of Object.values(BUILD.pieces)) expect(tile(name)).toBeDisabled();
  });
});

describe("BuildEntry", () => {
  it("is nothing for a player without a plot (a hackathon player) or before the migration", () => {
    const { container, rerender } = render(<BuildEntry builds={builds({ project: false, open: false })} tree={null} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<BuildEntry builds={null} tree={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("opens the sheet, showing the pieces waiting on the button", () => {
    render(<BuildEntry builds={builds({ earned: 3, placed: 1 })} tree={TREE} />);
    const open = screen.getByRole("button", { name: `${BUILD.open} ${BUILD.badge(2)}` });
    fireEvent.click(open);
    expect(screen.getByRole("dialog", { name: BUILD.title })).toBeInTheDocument();
  });
});

describe("the close-ups draw the pieces", () => {
  it("on the team's own tree sheet", () => {
    const pieces = [{ piece: "bench" as const, level: 2, spot: 3 }];
    render(<TreeSheet open onClose={() => {}} tree={TREE} pieces={pieces} build={<span>build here</span>} />);
    expect(drawn()).toEqual(pieces);
    expect(screen.getByText("build here")).toBeInTheDocument();
  });

  it("on another team's shown plot", () => {
    const hotspot: IslandHotspot = {
      slot: 3,
      mine: false,
      plain: false,
      stage: 4,
      builds: [{ piece: "lamp", level: 1, spot: 2 }],
      name: null,
      x: 0,
      y: 0,
      w: 10,
      h: 10,
    };
    render(<PlotSheet hotspot={hotspot} onClose={() => {}} />);
    expect(drawn()).toEqual([{ piece: "lamp", level: 1, spot: 2 }]);
  });
});
