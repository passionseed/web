import { render, screen, within } from "@testing-library/react";

import { RANK_COPY, rankIslandTeams } from "@/lib/hackathon/elemental/island-rank";
import type { ElementalPublicPlot } from "@/lib/supabase/elemental";

import { IslandRanking } from "../ranking/IslandRanking";

/** 35 scored teams (slot i scored 100 - i), plus 2 nobody scored. */
const plots: ElementalPublicPlot[] = Array.from({ length: 37 }, (_, i) => ({
  slot: i + 1,
  element: "fire",
  projectName: `Project ${i + 1}`,
  counted: 0,
  boxes: 0,
  lit: false,
  badges: 0,
}));
const ranking = rankIslandTeams(plots.map((p) => ({ slot: p.slot, counted: 0, scores: p.slot <= 35 ? [100 - p.slot, 100 - p.slot] : [] })));

describe("IslandRanking", () => {
  it("lists ranks 1-20 above the cut, 21-30 as not closed, and only a count below", () => {
    render(<IslandRanking ranking={ranking} plots={plots} />);
    const onsite = screen.getByRole("list", { name: RANK_COPY.onsiteTitle });
    const open = screen.getByRole("list", { name: RANK_COPY.openTitle });
    expect(within(onsite).getAllByRole("listitem")).toHaveLength(20);
    expect(within(open).getAllByRole("listitem")).toHaveLength(10);
    expect(screen.getByRole("separator", { name: RANK_COPY.cutLine })).toBeInTheDocument();
    expect(screen.getByText(RANK_COPY.openBody)).toBeInTheDocument();
    // Teams 31-35 are not named publicly; only counted.
    expect(screen.queryByText("Project 31")).toBeNull();
    expect(screen.getByText(RANK_COPY.rest(5))).toBeInTheDocument();
    expect(screen.getByText(RANK_COPY.unrated(2))).toBeInTheDocument();
    expect(screen.getByText(RANK_COPY.how)).toBeInTheDocument();
  });

  it("never shows a score", () => {
    // Distinctive scores (73, 64) that would only appear if a score leaked into the page.
    const odd = rankIslandTeams([{ slot: 1, scores: [73, 73], counted: 0 }, { slot: 2, scores: [64, 64], counted: 0 }]);
    const { container } = render(<IslandRanking ranking={odd} plots={plots} />);
    expect(container.textContent).not.toMatch(/73|64|%/);
    expect(Object.keys(odd.ranked[0]).sort()).toEqual(["rank", "slot", "zone"]);
  });

  it("tells a student their own rank even below 30, and marks their row", () => {
    const { rerender } = render(<IslandRanking ranking={ranking} plots={plots} mySlot={33} />);
    expect(screen.getByText(RANK_COPY.mineRank(33))).toBeInTheDocument();
    rerender(<IslandRanking ranking={ranking} plots={plots} mySlot={4} />);
    expect(screen.getByText(RANK_COPY.mineRank(4))).toBeInTheDocument();
    expect(screen.getByText(RANK_COPY.mine)).toBeInTheDocument();
    rerender(<IslandRanking ranking={ranking} plots={plots} mySlot={36} />);
    expect(screen.getByText(RANK_COPY.mineUnrated)).toBeInTheDocument();
  });

  it("draws no cut line while every scored team is still above it", () => {
    render(<IslandRanking ranking={rankIslandTeams([{ slot: 1, scores: [50, 50], counted: 0 }])} plots={plots} />);
    expect(screen.queryByRole("separator")).toBeNull();
    expect(screen.getByText(RANK_COPY.prizes)).toBeInTheDocument();
  });

  it("says so when nobody has been scored", () => {
    render(<IslandRanking ranking={{ ranked: [], unrated: [1, 2] }} plots={plots} />);
    expect(screen.getByText(RANK_COPY.none)).toBeInTheDocument();
  });
});
