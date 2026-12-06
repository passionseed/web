import { fireEvent, render, screen, within } from "@testing-library/react";

import { BOARD_COPY } from "@/lib/elemental/board/copy";

import { fullHealth } from "@/lib/elemental/island/healing";
import type { ElementalPublicIsland, ElementalPublicPlot } from "@/lib/supabase/elemental";

const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));
// jsdom has no canvas: the live island stays out, the PNG and the plot buttons are what is tested here.
jest.mock("../live/ElementalIslandCanvas", () => ({ __esModule: true, default: () => null }));

import { ISLAND_COPY } from "../copy";
import { ElementalIslandView } from "../ElementalIslandView";
import { elementLevels, pictureVersion, plotLabel } from "../model";

/** Words that would mean a person, an account or a sign-up leaked into the page. */
const FORBIDDEN = /discord|registration|member/i;

const SEEDED: ElementalPublicPlot[] = [
  { slot: 3, element: "water", projectName: "Rain Barrel Tracker", counted: 2, boxes: 3, lit: false, badges: 0 },
  { slot: 12, element: "fire", projectName: "Smoke Alert Map", counted: 6, boxes: 63, lit: true, badges: 1 },
  { slot: 41, element: "fire", projectName: "Ash Sorter", counted: 0, boxes: 0, lit: false, badges: 0 },
  { slot: 120, element: "aether", projectName: "Quiet Hours", counted: 3, boxes: 7, lit: false, badges: 2 },
];

function island(plots: ElementalPublicPlot[], edition: ElementalPublicIsland["edition"] = "elemental-2026"): ElementalPublicIsland {
  return { edition, plots, health: fullHealth() };
}

afterEach(() => {
  jest.useRealTimers();
  mockRefresh.mockReset();
});

describe("ElementalIslandView", () => {
  it("lists every seeded project with its plot number and element, in slot order", () => {
    render(<ElementalIslandView island={island(SEEDED)} />);
    const rows = within(screen.getByTestId("island-legend")).getAllByRole("listitem");
    expect(rows).toHaveLength(4);
    expect(rows.map((r) => r.textContent)).toEqual([
      "03Rain Barrel Trackerน้ำ",
      "12Smoke Alert Mapไฟ",
      "41Ash Sorterไฟ",
      "120Quiet Hoursอีเธอร์",
    ]);
    expect(screen.getByRole("img")).toHaveAttribute("alt", ISLAND_COPY.pictureAlt(4));
  });

  it("renders the plaza for an empty edition", () => {
    render(<ElementalIslandView island={island([])} />);
    const img = screen.getByRole("img");
    expect(img).toHaveAttribute("alt", ISLAND_COPY.plazaAlt);
    expect(img.getAttribute("src")).toMatch(/^\/hackathon\/island\/png\?layout=portrait&v=/);
    expect(screen.getByText(ISLAND_COPY.legendEmpty)).toBeInTheDocument();
    expect(screen.queryByTestId("island-legend")).not.toBeInTheDocument();
    // All five bars, empty.
    const bars = screen.getAllByRole("meter");
    expect(bars).toHaveLength(5);
    for (const bar of bars) expect(bar).toHaveAttribute("aria-valuenow", "0");
  });

  it("draws five level bars in the fixed element order, filled against the highest element", () => {
    render(<ElementalIslandView island={island(SEEDED)} />);
    const bars = screen.getAllByRole("meter");
    expect(bars.map((b) => b.getAttribute("aria-label"))).toEqual(["น้ำ", "ดิน", "ลม", "ไฟ", "อีเธอร์"]);
    expect(bars.map((b) => b.getAttribute("aria-valuenow"))).toEqual(["33", "0", "0", "100", "50"]);
    expect(screen.getByText(ISLAND_COPY.levelLine(6, 2))).toBeInTheDocument();
  });

  it("serves portrait on phones and landscape on wider screens, both tagged with the picture version", () => {
    const { container } = render(<ElementalIslandView island={island(SEEDED)} />);
    const v = pictureVersion(SEEDED, fullHealth());
    expect(container.querySelector("source")).toHaveAttribute("media", "(min-width: 768px)");
    expect(container.querySelector("source")).toHaveAttribute("srcset", `/hackathon/island/png?layout=landscape&v=${v}`);
    expect(screen.getByRole("img")).toHaveAttribute("src", `/hackathon/island/png?layout=portrait&v=${v}`);
    expect(screen.getByRole("link", { name: ISLAND_COPY.openPicture })).toHaveAttribute(
      "href",
      `/hackathon/island/png?layout=landscape&v=${v}`
    );
  });

  it("keeps the dry-run edition on the picture URL", () => {
    render(<ElementalIslandView island={island(SEEDED, "elemental-dryrun")} />);
    expect(screen.getByRole("img").getAttribute("src")).toContain("edition=elemental-dryrun");
  });

  it("never prints a person, an account or a sign-up", () => {
    const { container } = render(<ElementalIslandView island={island(SEEDED)} />);
    expect(container.innerHTML).not.toMatch(FORBIDDEN);
    const empty = render(<ElementalIslandView island={island([])} />);
    expect(empty.container.innerHTML).not.toMatch(FORBIDDEN);
  });

  it("says so in a few words when the island cannot be read", () => {
    render(<ElementalIslandView island={null} />);
    expect(screen.getByRole("status")).toHaveTextContent(ISLAND_COPY.unavailable);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("screen mode shows the landscape picture without the header and refreshes every 60 s", () => {
    jest.useFakeTimers();
    const { container } = render(<ElementalIslandView island={island(SEEDED)} screen />);
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(container.querySelector("source")).toBeNull();
    expect(screen.getByRole("img").getAttribute("src")).toContain("layout=landscape");
    expect(screen.getByTestId("island-legend").querySelectorAll("li")).toHaveLength(4);
    jest.advanceTimersByTime(59_000);
    expect(mockRefresh).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1_000);
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it("does not refresh outside screen mode", () => {
    jest.useFakeTimers();
    render(<ElementalIslandView island={island(SEEDED)} />);
    jest.advanceTimersByTime(120_000);
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});

describe("the live island's plots", () => {
  const plotButtons = () => within(screen.getByRole("group", { name: ISLAND_COPY.plotsGroup })).getAllByRole("button");
  const plotButton = (slot: number) => plotButtons().find((b) => b.getAttribute("data-slot") === String(slot))!;

  it("puts a button over every plot, named by team, element and stage, one tab stop, arrows move", () => {
    render(<ElementalIslandView island={island(SEEDED)} />);
    const buttons = plotButtons();
    expect(buttons.map((b) => b.getAttribute("data-slot"))).toEqual(["3", "12", "41", "120"]);
    expect(buttons[1]).toHaveAccessibleName(ISLAND_COPY.plotButton("Smoke Alert Map", "ไฟ", 6));
    expect(buttons.filter((b) => b.tabIndex === 0)).toHaveLength(1);
    buttons[0].focus();
    fireEvent.keyDown(buttons[0], { key: "ArrowRight" });
    expect(document.activeElement).toBe(buttons[1]);
    fireEvent.keyDown(buttons[1], { key: "End" });
    expect(document.activeElement).toBe(buttons[3]);
  });

  it("opens a public sheet: name, element, stage and the 7 columns, with no board link", () => {
    render(<ElementalIslandView island={island(SEEDED)} />);
    fireEvent.click(plotButton(12));
    const sheet = screen.getByRole("dialog", { name: "Smoke Alert Map" });
    expect(within(sheet).getByText(ISLAND_COPY.sheetStage(6))).toBeInTheDocument();
    expect(within(sheet).getByText(ISLAND_COPY.sheetFilled(6))).toBeInTheDocument();
    const columns = within(sheet).getAllByRole("listitem");
    expect(columns.map((c) => c.getAttribute("data-filled"))).toEqual(["true", "true", "true", "true", "true", "true", "false"]);
    expect(columns[6]).toHaveTextContent(BOARD_COPY.columns.pitch.title + ISLAND_COPY.columnEmpty);
    expect(within(sheet).queryByRole("link")).not.toBeInTheDocument();
    expect(within(sheet).queryByText(ISLAND_COPY.mine)).not.toBeInTheDocument();
    expect(sheet.innerHTML).not.toMatch(FORBIDDEN);
    fireEvent.click(within(sheet).getByRole("button", { name: ISLAND_COPY.close }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("closes the sheet on Escape", () => {
    render(<ElementalIslandView island={island(SEEDED)} />);
    fireEvent.click(plotButton(3));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("frames a signed-in student's own plot; their sheet lists the empty columns and opens their board", () => {
    const viewer = { slot: 3, boardHref: "/whiteboard/board-1?focus=frame-1" };
    render(<ElementalIslandView island={island(SEEDED)} viewer={viewer} />);
    expect(plotButton(3)).toHaveAttribute("data-mine", "true");
    expect(plotButton(12)).not.toHaveAttribute("data-mine");
    expect(plotButton(3)).toHaveAccessibleName(`${ISLAND_COPY.plotButton("Rain Barrel Tracker", "น้ำ", 2)} ${ISLAND_COPY.mine}`);
    // Their own plot holds the tab stop first.
    expect(plotButton(3).tabIndex).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.openMine }));
    const sheet = screen.getByRole("dialog", { name: "Rain Barrel Tracker" });
    const empty = (["interview", "problem", "idea", "test", "pitch"] as const).map((z) => BOARD_COPY.columns[z].title).join(", ");
    expect(within(sheet).getByText(ISLAND_COPY.mineEmpty(empty))).toBeInTheDocument();
    expect(within(sheet).getByRole("link", { name: ISLAND_COPY.openBoard })).toHaveAttribute("href", viewer.boardHref);
  });

  it("shows another team's plot to a signed-in student exactly as the public sees it", () => {
    render(<ElementalIslandView island={island(SEEDED)} viewer={{ slot: 3, boardHref: "/whiteboard/board-1" }} />);
    fireEvent.click(plotButton(120));
    const sheet = screen.getByRole("dialog", { name: "Quiet Hours" });
    expect(within(sheet).queryByRole("link")).not.toBeInTheDocument();
    expect(within(sheet).queryByText(ISLAND_COPY.openBoard)).not.toBeInTheDocument();
  });

  it("points a student whose account has no board link to the home", () => {
    render(<ElementalIslandView island={island(SEEDED)} viewer={{ slot: 12, boardHref: null }} />);
    fireEvent.click(plotButton(12));
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getByText(ISLAND_COPY.mineEmpty(BOARD_COPY.columns.pitch.title))).toBeInTheDocument();
    expect(within(sheet).getByRole("link", { name: ISLAND_COPY.homeLink })).toHaveAttribute("href", "/hackathon/elemental/home");
  });

  it("shows only the stage, never 7 empty columns, when the island came from the older read", () => {
    const older = SEEDED.map((p) => ({ ...p, boxes: 0 }));
    render(<ElementalIslandView island={island(older)} viewer={{ slot: 3, boardHref: "/whiteboard/board-1" }} />);
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.openMine }));
    const sheet = screen.getByRole("dialog", { name: "Rain Barrel Tracker" });
    expect(within(sheet).getByText(ISLAND_COPY.sheetStage(2))).toBeInTheDocument();
    expect(within(sheet).queryByRole("list")).not.toBeInTheDocument();
    expect(within(sheet).queryByText(ISLAND_COPY.columnsHeading)).not.toBeInTheDocument();
    expect(within(sheet).getByRole("link", { name: ISLAND_COPY.openBoard })).toBeInTheDocument();
  });

  it("ignores a viewer whose slot is not on this island", () => {
    render(<ElementalIslandView island={island(SEEDED)} viewer={{ slot: 77, boardHref: "/whiteboard/x" }} />);
    expect(screen.queryByRole("button", { name: ISLAND_COPY.openMine })).not.toBeInTheDocument();
    expect(plotButtons().some((b) => b.hasAttribute("data-mine"))).toBe(false);
  });

  it("screen mode has no plot buttons and nothing personal", () => {
    render(<ElementalIslandView island={island(SEEDED)} screen viewer={{ slot: 3, boardHref: "/whiteboard/x" }} />);
    expect(screen.queryByRole("group", { name: ISLAND_COPY.plotsGroup })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ISLAND_COPY.openMine })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ISLAND_COPY.zoomWhole })).not.toBeInTheDocument();
  });

  it("toggles between the close-up and the whole island on a phone", () => {
    const { container } = render(<ElementalIslandView island={island(SEEDED)} />);
    const world = container.querySelector("[data-zoom]")!;
    expect(world).toHaveAttribute("data-zoom", "close");
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.zoomWhole }));
    expect(world).toHaveAttribute("data-zoom", "whole");
    expect(screen.getByRole("button", { name: ISLAND_COPY.zoomClose })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("island model", () => {
  it("pads plot numbers like the island tags and the Discord legend", () => {
    expect([plotLabel(3), plotLabel(12), plotLabel(120)]).toEqual(["03", "12", "120"]);
  });

  it("changes the picture version whenever the picture would change", () => {
    const base = pictureVersion(SEEDED, fullHealth());
    expect(pictureVersion(SEEDED, fullHealth())).toBe(base);
    expect(pictureVersion([{ ...SEEDED[0], counted: 3 }, ...SEEDED.slice(1)], fullHealth())).not.toBe(base);
    expect(pictureVersion(SEEDED.slice(1), fullHealth())).not.toBe(base);
    expect(pictureVersion(SEEDED, { ...fullHealth(), fire: 0.4 })).not.toBe(base);
    // A project rename does not redraw the picture (names are not in it).
    expect(pictureVersion([{ ...SEEDED[0], projectName: "Renamed" }, ...SEEDED.slice(1)], fullHealth())).toBe(base);
  });

  it("levels are zero with no teams", () => {
    expect(elementLevels([]).every((l) => l.level === 0 && l.fill === 0 && l.teams === 0)).toBe(true);
  });
});
