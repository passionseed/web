import { fireEvent, render, screen } from "@testing-library/react";

import { EVIDENCE_BOXES } from "@/lib/elemental/board/contract";
import type { TeamBoardRow } from "@/lib/hackathon/elemental/boards-overview";

import { BoardsSection } from "../BoardsSection";

const NOW = Date.UTC(2026, 11, 7, 12, 0, 0);
const HOUR = 60 * 60 * 1000;

const ROWS: TeamBoardRow[] = [
  {
    teamId: "t1",
    element: "water",
    slot: 3,
    plot: "water-03",
    teamName: "Rainmakers",
    boardId: "board-1",
    frameId: "frame-1",
    columns: { map: 0, target: 1, interview: 4, problem: 1, idea: 2, test: 2, pitch: 0 },
    countedTesters: 2,
    prototypeWritten: true,
    changeWritten: false,
    mapArrows: 0,
    lastEdited: NOW - 2 * HOUR,
    editorsLast24h: 3,
  },
  {
    teamId: "t2",
    element: "fire",
    slot: 7,
    plot: "fire-07",
    teamName: null,
    boardId: "board-2",
    frameId: "frame-2",
    columns: { map: 0, target: 0, interview: 1, problem: 0, idea: 0, test: 0, pitch: 0 },
    countedTesters: 0,
    prototypeWritten: false,
    changeWritten: false,
    mapArrows: 0,
    lastEdited: NOW - 30 * HOUR,
    editorsLast24h: 0,
  },
];

describe("BoardsSection", () => {
  it("renders team names with element emoji, seven empty evidence boxes, column counts, the test column summary, activity, and board links", () => {
    render(<BoardsSection rows={ROWS} nowMs={NOW} boardsMigrationPending={false} />);

    // The team name, with the plot label on hover.
    expect(screen.getByText("Rainmakers")).toBeInTheDocument();
    expect(screen.getByText("Rainmakers").closest("td")).toHaveAttribute("title", "water-03");
    expect(screen.queryByText("water-03")).toBeNull();
    // A blank name falls back to the plot label.
    expect(screen.getByText("fire-07")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Water" })).toHaveTextContent("💧");
    expect(screen.getByRole("img", { name: "Fire" })).toHaveTextContent("🔥");
    expect(screen.getByRole("button", { name: /💧 Water/ })).toBeInTheDocument();

    for (const box of EVIDENCE_BOXES) {
      expect(screen.getAllByText(box)).toHaveLength(ROWS.length);
    }

    expect(screen.getByText("prototype: yes · before → after: not yet")).toBeInTheDocument();
    expect(screen.getByText("prototype: not yet · before → after: not yet")).toBeInTheDocument();
    expect(screen.getAllByText("talks")).toHaveLength(ROWS.length);

    expect(screen.getByText("2h ago")).toBeInTheDocument();
    expect(screen.getByText("3 editors (24h)")).toBeInTheDocument();
    expect(screen.getByText("30h ago")).toBeInTheDocument();

    const links = screen.getAllByRole("link", { name: "Open board ↗" });
    expect(links[0]).toHaveAttribute("href", "/whiteboard/board-1?focus=frame-1");
    expect(links[1]).toHaveAttribute("href", "/whiteboard/board-2?focus=frame-2");

    // Box late chip stays hidden until box state exists
    expect(screen.queryByRole("button", { name: /Box late/i })).toBeNull();
  });

  it("filters rows by Stuck 24h+ and element chips", () => {
    render(<BoardsSection rows={ROWS} nowMs={NOW} boardsMigrationPending={false} />);

    fireEvent.click(screen.getByRole("button", { name: /Stuck 24h\+/i }));
    expect(screen.queryByText("Rainmakers")).toBeNull();
    expect(screen.getByText("fire-07")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Water/i }));
    expect(screen.getByText("Rainmakers")).toBeInTheDocument();
    expect(screen.queryByText("fire-07")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Earth/i }));
    expect(screen.getByText(/No teams match this filter/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Show all teams/i }));
    expect(screen.getByText("Rainmakers")).toBeInTheDocument();
    expect(screen.getByText("fire-07")).toBeInTheDocument();
  });

  it("shows a migration pending notice when elemental_boards.team_id is missing", () => {
    render(<BoardsSection rows={ROWS} nowMs={NOW} boardsMigrationPending={true} />);
    expect(screen.getByText(/elemental_boards\.team_id migration/i)).toBeInTheDocument();
  });
});
