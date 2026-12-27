import { rankIslandTeams } from "../island-rank";
import { islandRankPayload } from "../island-rank-board";

const NOW = new Date("2026-12-07T05:00:00.000Z");
const ELEMENTS = ["water", "earth", "air", "fire", "aether"] as const;

/** n plots, slot i scored so that slot 1 is best; slots above `scored` have one score only (unrated). */
function island(n: number, scored: number) {
  const plots = Array.from({ length: n }, (_, i) => ({
    slot: i + 1,
    element: ELEMENTS[i % 5],
    projectName: `Project ${i + 1}`,
    counted: 0,
    boxes: 0,
    lit: false,
    badges: 0,
  }));
  const ranking = rankIslandTeams(
    plots.map((p) => ({ slot: p.slot, counted: 0, scores: p.slot <= scored ? [100 - p.slot, 100 - p.slot] : [50] })),
  );
  return { plots, ranking };
}

describe("islandRankPayload", () => {
  it("splits ranks into onsite (1-20) and open (21-30), counts the rest and the unrated", () => {
    const { plots, ranking } = island(40, 35);
    const payload = islandRankPayload({ plots }, ranking, NOW);
    if (payload.state !== "live") throw new Error("expected live");
    expect(payload.updatedAt).toBe(NOW.toISOString());
    expect(payload.onsite.map((r) => r.rank)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(payload.open.map((r) => r.rank)).toEqual(Array.from({ length: 10 }, (_, i) => i + 21));
    expect(payload.rest).toBe(5);
    expect(payload.unrated).toBe(5);
    expect(payload.onsite[0]).toEqual({ rank: 1, slot: 1, projectName: "Project 1", element: "water" });
  });

  it("carries ranks, project names and elements only: no score, count or other plot field", () => {
    const { plots, ranking } = island(3, 3);
    const payload = islandRankPayload({ plots }, ranking, NOW);
    if (payload.state !== "live") throw new Error("expected live");
    for (const row of payload.onsite) expect(Object.keys(row).sort()).toEqual(["element", "projectName", "rank", "slot"]);
    expect(JSON.stringify(payload)).not.toMatch(/score|counted|boxes|badges/);
  });

  it("skips ranked slots that are no longer on the island", () => {
    const { plots, ranking } = island(5, 5);
    const payload = islandRankPayload({ plots: plots.filter((p) => p.slot !== 2) }, ranking, NOW);
    if (payload.state !== "live") throw new Error("expected live");
    expect(payload.onsite.map((r) => r.slot)).toEqual([1, 3, 4, 5]);
  });

  it("is an empty live ranking before any team has a plot", () => {
    expect(islandRankPayload({ plots: [] }, null, NOW)).toEqual({ state: "live", updatedAt: NOW.toISOString(), onsite: [], open: [], rest: 0, unrated: 0 });
  });

  it("is unavailable when the island or the rank read failed", () => {
    const { plots } = island(3, 3);
    expect(islandRankPayload(null, null, NOW).state).toBe("unavailable");
    expect(islandRankPayload({ plots }, null, NOW).state).toBe("unavailable");
  });
});
