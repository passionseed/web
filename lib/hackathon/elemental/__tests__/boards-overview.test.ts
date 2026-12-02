import {
  activityFor,
  BOARD_ACTIVE_MS,
  BOARD_STALE_MS,
  boardOpenHref,
  filterCounts,
  filterTeamBoards,
  HAS_BOX_STATE,
  opportunitySummary,
  type TeamBoardRow,
} from "../boards-overview";

const NOW = Date.UTC(2026, 11, 7, 12, 0, 0);
const HOUR = 60 * 60 * 1000;

function makeRow(overrides: Partial<TeamBoardRow> = {}): TeamBoardRow {
  return {
    teamId: "t1",
    element: "water",
    slot: 1,
    plot: "water-01",
    boardId: "b1",
    frameId: "f1",
    notesByKind: { interview: 2, test: 1, mentor: 0, pitch: 0 },
    countedTesters: 1,
    topPainInterviews: 2,
    painkillers: 1,
    vitamins: 0,
    lastEdited: NOW - 2 * HOUR,
    editorsLast24h: 2,
    ...overrides,
  };
}

describe("boards-overview", () => {
  it("keeps HAS_BOX_STATE false until box state exists", () => {
    expect(HAS_BOX_STATE).toBe(false);
  });

  it("classifies board activity into green (<6h), amber (6-24h), and red (24h+ or none)", () => {
    expect(activityFor(NOW - 30_000, NOW)).toEqual({ tone: "green", label: "just now", stuck: false });
    expect(activityFor(NOW - 45 * 60_000, NOW)).toEqual({ tone: "green", label: "45m ago", stuck: false });
    expect(activityFor(NOW - (BOARD_ACTIVE_MS - 1000), NOW).tone).toBe("green");

    expect(activityFor(NOW - BOARD_ACTIVE_MS, NOW)).toEqual({ tone: "amber", label: "6h ago", stuck: false });
    expect(activityFor(NOW - 23 * HOUR, NOW)).toEqual({ tone: "amber", label: "23h ago", stuck: false });

    expect(activityFor(NOW - BOARD_STALE_MS, NOW)).toEqual({ tone: "red", label: "24h ago", stuck: true });
    expect(activityFor(NOW - 72 * HOUR, NOW)).toEqual({ tone: "red", label: "3d ago", stuck: true });
    expect(activityFor(null, NOW)).toEqual({ tone: "red", label: "No edits yet", stuck: true });
  });

  it("formats opportunity summary without em dashes", () => {
    expect(opportunitySummary({ topPainInterviews: 0, painkillers: 0, vitamins: 0 })).toBe(
      "top pain: 0 interviews · features: 0 painkiller / 0 vitamin",
    );
    expect(opportunitySummary({ topPainInterviews: 1, painkillers: 2, vitamins: 1 })).toBe(
      "top pain: 1 interview · features: 2 painkiller / 1 vitamin",
    );
    expect(opportunitySummary({ topPainInterviews: 4, painkillers: 3, vitamins: 2 })).toBe(
      "top pain: 4 interviews · features: 3 painkiller / 2 vitamin",
    );
  });

  it("builds Open board hrefs with optional focus frame", () => {
    expect(boardOpenHref("board-1", "frame-1")).toBe("/whiteboard/board-1?focus=frame-1");
    expect(boardOpenHref("board-1", null)).toBe("/whiteboard/board-1");
    expect(boardOpenHref(null, "frame-1")).toBeNull();
  });

  it("filters rows and tallies counts by All, Stuck 24h+, and element", () => {
    const rows: TeamBoardRow[] = [
      makeRow({ teamId: "t1", element: "water", slot: 1, plot: "water-01", lastEdited: NOW - 2 * HOUR }),
      makeRow({ teamId: "t2", element: "water", slot: 2, plot: "water-02", lastEdited: NOW - 30 * HOUR }),
      makeRow({ teamId: "t3", element: "fire", slot: 3, plot: "fire-03", lastEdited: null }),
    ];

    expect(filterTeamBoards(rows, "all", NOW).map((r) => r.plot)).toEqual(["water-01", "water-02", "fire-03"]);
    expect(filterTeamBoards(rows, "stuck", NOW).map((r) => r.plot)).toEqual(["water-02", "fire-03"]);
    expect(filterTeamBoards(rows, "water", NOW).map((r) => r.plot)).toEqual(["water-01", "water-02"]);
    expect(filterTeamBoards(rows, "earth", NOW)).toEqual([]);

    expect(filterCounts(rows, NOW)).toEqual({
      all: 3,
      stuck: 2,
      byElement: { water: 2, earth: 0, air: 0, fire: 1, aether: 0 },
    });
  });
});
