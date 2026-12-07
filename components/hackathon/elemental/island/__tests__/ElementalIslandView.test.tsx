import { fireEvent, render, screen, within } from "@testing-library/react";

import { BOARD_COPY } from "@/lib/elemental/board/copy";

import { fullHealth } from "@/lib/elemental/island/healing";
import { RANK_COPY, rankIslandTeams } from "@/lib/hackathon/elemental/island-rank";
import type { ElementalPublicIsland, ElementalPublicPlot } from "@/lib/supabase/elemental";

const mockRefresh = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ refresh: mockRefresh }) }));
// jsdom has no canvas: the live island stays out, the PNG and the plot buttons are what is tested here.
jest.mock("../live/ElementalIslandCanvas", () => ({ __esModule: true, default: () => null }));

import { LEARN_COPY } from "@/components/hackathon/elemental/lessons/copy";
import { lessonSections } from "@/components/hackathon/elemental/lessons/model";
import { LESSON_GROUPS, LESSONS } from "@/lib/elemental/web/lessons";
import { SESSIONS } from "@/lib/elemental/web/sessions";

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

/** Opens the levels or the plot-list sheet from its floating button. */
function openPanel(name: string) {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(name) }));
  return screen.getByRole("dialog");
}

describe("ElementalIslandView", () => {
  it("lists every seeded project with its plot number and element, in slot order", () => {
    render(<ElementalIslandView island={island(SEEDED)} />);
    openPanel(ISLAND_COPY.legendButton);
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
    const legend = openPanel(ISLAND_COPY.legendButton);
    expect(within(legend).getByText(ISLAND_COPY.legendEmpty)).toBeInTheDocument();
    expect(screen.queryByTestId("island-legend")).not.toBeInTheDocument();
    // The level bars share the plot-list sheet: all five, empty.
    const bars = screen.getAllByRole("meter");
    expect(bars).toHaveLength(5);
    for (const bar of bars) expect(bar).toHaveAttribute("aria-valuenow", "0");
  });

  it("draws five level bars in the fixed element order, filled against the highest element", () => {
    render(<ElementalIslandView island={island(SEEDED)} />);
    expect(screen.queryAllByRole("meter")).toHaveLength(0);
    openPanel(ISLAND_COPY.legendButton);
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

  it("screen mode shows the landscape island full screen with the level strip, no controls, and refreshes every 60 s", () => {
    jest.useFakeTimers();
    const { container } = render(<ElementalIslandView island={island(SEEDED)} screen />);
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
    expect(container.querySelector("source")).toBeNull();
    expect(screen.getByRole("img").getAttribute("src")).toContain("layout=landscape");
    expect(screen.getByTestId("island-world")).toHaveAttribute("data-screen", "true");
    expect(screen.getByTestId("island-world")).toHaveAttribute("data-zoom", "whole");
    // The five level bars stay on screen; nothing to press.
    expect(screen.getAllByRole("meter")).toHaveLength(5);
    expect(screen.getByText(ISLAND_COPY.screenNote)).toBeInTheDocument();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryAllByRole("link")).toHaveLength(0);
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

  it("closes the sheet on Escape and hands focus back to the plot, even when the tap did not focus it", () => {
    render(<ElementalIslandView island={island(SEEDED)} />);
    // Safari does not focus a button on a tap: the plot is clicked without focus here.
    fireEvent.click(plotButton(3));
    const sheet = screen.getByRole("dialog");
    expect(document.activeElement).toBe(within(sheet).getByRole("button", { name: ISLAND_COPY.close }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(plotButton(3));
  });

  it("opens the plot sheet over the map: the island and its controls stay in the page", () => {
    render(<ElementalIslandView island={island(SEEDED)} />);
    fireEvent.click(plotButton(12));
    expect(screen.getByTestId("plot-sheet")).toBeInTheDocument();
    expect(screen.getByTestId("island-world")).toBeInTheDocument();
    expect(screen.getByTestId("island-picture")).toBeInTheDocument();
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

  it("puts the title and the explanation in a card that folds away, and folds on the first touch of the island", () => {
    render(<ElementalIslandView island={island(SEEDED)} />);
    expect(screen.getByRole("heading", { level: 1, name: ISLAND_COPY.title })).toBeInTheDocument();
    expect(screen.getByText(ISLAND_COPY.lede)).toBeVisible();
    const fold = screen.getByRole("button", { name: ISLAND_COPY.hideLede });
    expect(fold).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(fold);
    expect(screen.getByText(ISLAND_COPY.lede)).not.toBeVisible();
    // The full picture link folds with it, and comes back.
    expect(screen.queryByRole("link", { name: ISLAND_COPY.openPicture })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.showLede }));
    expect(screen.getByRole("link", { name: ISLAND_COPY.openPicture })).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByTestId("island-world"));
    expect(screen.getByText(ISLAND_COPY.lede)).not.toBeVisible();
    // Reopened, it folds again on the next touch (not only the first).
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.showLede }));
    expect(screen.getByText(ISLAND_COPY.lede)).toBeVisible();
    fireEvent.pointerDown(screen.getByTestId("island-world"));
    expect(screen.getByText(ISLAND_COPY.lede)).not.toBeVisible();
    // A control-bar button folds it too.
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.showLede }));
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.zoomWhole }));
    expect(screen.getByText(ISLAND_COPY.lede)).not.toBeVisible();
  });

  it("starts the explanation folded over the whole island, where it would cover plots", () => {
    const { container } = render(<ElementalIslandView island={island(SEEDED)} />);
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.zoomWhole }));
    expect(container.querySelector("[data-zoom]")).toHaveAttribute("data-zoom", "whole");
    expect(screen.getByText(ISLAND_COPY.lede)).not.toBeVisible();
  });

  it("opens the levels and the plot list in one sheet that closes on Escape, focus back on its button", () => {
    render(<ElementalIslandView island={island(SEEDED)} />);
    const legendButton = screen.getByRole("button", { name: ISLAND_COPY.legendButton });
    legendButton.focus();
    fireEvent.click(legendButton);
    const sheet = screen.getByRole("dialog", { name: ISLAND_COPY.legendHeading });
    expect(within(sheet).getByRole("heading", { name: ISLAND_COPY.levelsHeading })).toBeInTheDocument();
    expect(within(sheet).getAllByRole("meter")).toHaveLength(5);
    expect(within(sheet).getByTestId("island-legend")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(legendButton);
    fireEvent.click(legendButton);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: ISLAND_COPY.close }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the lessons in a sheet, grouped like the learn page, each row linking to its player", () => {
    render(
      <ElementalIslandView
        island={island(SEEDED)}
        learn={{ lessons: LESSONS, groups: LESSON_GROUPS, lessonHref: (id) => `/l/${id}?edition=x`, learnHref: "/hackathon/island/learn?edition=x" }}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.learnButton }));
    const sheet = screen.getByRole("dialog", { name: LEARN_COPY.listTitle });
    expect(within(sheet).getAllByTestId("island-lesson-section")).toHaveLength(lessonSections(LESSONS, LESSON_GROUPS).length);
    const first = LESSONS[0];
    expect(within(sheet).getByRole("link", { name: new RegExp(first.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) })).toHaveAttribute(
      "href",
      `/l/${first.id}?edition=x`
    );
    expect(within(sheet).getByRole("link", { name: LEARN_COPY.backToList })).toHaveAttribute("href", "/hackathon/island/learn?edition=x");
  });

  it("hides the lessons and the board when not given, and on the shared screen", () => {
    const { unmount } = render(<ElementalIslandView island={island(SEEDED)} />);
    expect(screen.queryByRole("button", { name: ISLAND_COPY.learnButton })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: ISLAND_COPY.boardButton })).not.toBeInTheDocument();
    expect(screen.queryByTestId("island-plaza")).not.toBeInTheDocument();
    unmount();
    render(
      <ElementalIslandView
        island={island(SEEDED)}
        screen
        learn={{ lessons: LESSONS, groups: LESSON_GROUPS, lessonHref: (id) => id, learnHref: "/x" }}
        board={{ sessions: [], now: new Date() }}
      />
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("opens the event board from its button and from the plaza, today marked and past days dimmed", () => {
    // 2026-12-07 08:00 in Bangkok (01:00 UTC): จ. 7 ธ.ค. is today.
    const now = new Date("2026-12-07T01:00:00Z");
    render(<ElementalIslandView island={island(SEEDED)} board={{ sessions: [], now }} />);
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.boardButton }));
    const sheet = screen.getByRole("dialog", { name: ISLAND_COPY.boardButton });
    const days = within(within(sheet).getByTestId("island-schedule")).getAllByRole("listitem").filter((li) => li.hasAttribute("data-state"));
    expect(days.map((d) => d.getAttribute("data-state"))).toEqual(["past", "past", "today", "later", "later", "later", "later"]);
    expect(days[2]).toHaveAttribute("aria-current", "date");
    expect(within(days[2]).getByText(ISLAND_COPY.today)).toBeInTheDocument();
    // No sessions: the schedule alone.
    expect(within(sheet).queryByTestId("speaker-sessions")).not.toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    const plaza = screen.getByRole("button", { name: ISLAND_COPY.plazaButton });
    expect(plaza).not.toHaveAttribute("tabindex", "-1");
    fireEvent.click(plaza);
    expect(screen.getByRole("dialog", { name: ISLAND_COPY.boardButton })).toBeInTheDocument();
  });

  it("lists the speaker sessions on the board, their links counted as island opens", () => {
    const sessions = [...SESSIONS.slice(0, 3), { ...SESSIONS[3], fullUrl: "https://www.youtube.com/watch?v=abcdefghijk" }];
    render(<ElementalIslandView island={island(SEEDED)} board={{ sessions, now: new Date("2026-12-07T01:00:00Z") }} />);
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.boardButton }));
    const sheet = screen.getByRole("dialog");
    expect(within(sheet).getAllByTestId("speaker-session")).toHaveLength(sessions.length);
    const links = within(sheet).getAllByRole("link");
    for (const link of links) expect(link.getAttribute("href")).toMatch(/\?src=island$/);
  });

  it("toggles between the close-up and the whole island on a phone", () => {
    const { container } = render(<ElementalIslandView island={island(SEEDED)} />);
    const world = container.querySelector("[data-zoom]")!;
    expect(world).toHaveAttribute("data-zoom", "close");
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.zoomWhole }));
    expect(world).toHaveAttribute("data-zoom", "whole");
    expect(screen.getByRole("button", { name: ISLAND_COPY.zoomClose })).toHaveAttribute("aria-pressed", "true");
  });

  it("names a plot on hover only over the whole island, where the name tags are hidden", () => {
    const { container } = render(<ElementalIslandView island={island(SEEDED)} />);
    const first = () => container.querySelector<HTMLButtonElement>("button[data-slot]")!;
    expect(first()).not.toHaveAttribute("title");
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.zoomWhole }));
    expect(first().getAttribute("title")).toBeTruthy();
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

describe("the ranking on the full-screen island (HAC-118)", () => {
  const ranked = () => {
    const isl = island(SEEDED)!;
    return { isl, ranking: rankIslandTeams(isl.plots.map((p, i) => ({ slot: p.slot, counted: p.counted, scores: [90 - i] }))) };
  };

  it("opens the ranking in a sheet from the control bar, and hides the button without one", () => {
    const { isl, ranking } = ranked();
    const { unmount } = render(<ElementalIslandView island={isl} ranking={ranking} />);
    expect(screen.queryByTestId("island-ranking")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: ISLAND_COPY.rankingButton }));
    const sheet = screen.getByTestId("island-ranking-sheet");
    expect(within(sheet).getByRole("heading", { name: RANK_COPY.heading })).toBeInTheDocument();
    unmount();
    render(<ElementalIslandView island={isl} />);
    expect(screen.queryByRole("button", { name: ISLAND_COPY.rankingButton })).toBeNull();
  });

  it("stands the ranking beside the island on the shared screen, with no buttons", () => {
    const { isl, ranking } = ranked();
    render(<ElementalIslandView island={isl} ranking={ranking} screen />);
    expect(screen.getByTestId("island-ranking")).toBeInTheDocument();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});
