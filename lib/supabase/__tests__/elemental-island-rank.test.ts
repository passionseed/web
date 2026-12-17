/**
 * getElementalIslandRanking (HAC-118): reads every score page, ignores a slot
 * now held by another project, and returns slots and ranks only.
 */
jest.mock("server-only", () => ({}));
jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

import { createAdminClient } from "@/utils/supabase/admin";
import { fullHealth } from "@/lib/elemental/island/healing";
import type { ElementalPublicIsland } from "@/lib/supabase/elemental";

import { getElementalIslandRanking } from "../elemental-island-rank";

const TEAM_A = "6f1c2a9e-0b8d-4f5e-9a7c-1d2e3f4a5b6c";
const TEAM_B = "7a2d3b0f-1c9e-4a6f-8b8d-2e3f4a5b6c7d";

const island: ElementalPublicIsland = {
  edition: "elemental-2026",
  health: fullHealth(),
  plots: [
    { slot: 1, element: "fire", projectName: "Alpha", counted: 0, boxes: 0, lit: false, badges: 0 },
    { slot: 2, element: "water", projectName: "Beta", counted: 0, boxes: 0, lit: false, badges: 0 },
  ],
};

function mockDb(teams: unknown[], scoreRows: { hackathon_team_id: string; score: number }[]) {
  const ranges: [number, number][] = [];
  (createAdminClient as jest.Mock).mockReturnValue({
    from: (table: string) => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "in", "order"]) q[m] = () => q;
      if (table === "elemental_teams") {
        q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: teams, error: null }).then(ok);
      } else {
        q.range = (from: number, to: number) => {
          ranges.push([from, to]);
          return Promise.resolve({ data: scoreRows.slice(from, to + 1), error: null });
        };
      }
      return q;
    },
  });
  return ranges;
}

beforeEach(() => jest.spyOn(console, "error").mockImplementation(() => undefined));
afterEach(() => jest.restoreAllMocks());

it("reads past the first 1,000 scores", async () => {
  // 1,000 low scores for A, then one very high score for B on the second page.
  const rows = [...Array.from({ length: 1000 }, () => ({ hackathon_team_id: TEAM_A, score: 10 })), { hackathon_team_id: TEAM_B, score: 90 }, { hackathon_team_id: TEAM_B, score: 90 }];
  const ranges = mockDb(
    [
      { slot: 1, hackathon_team_id: TEAM_A, project_name: "Alpha" },
      { slot: 2, hackathon_team_id: TEAM_B, project_name: "Beta" },
    ],
    rows,
  );
  const ranking = await getElementalIslandRanking(island);
  expect(ranges).toEqual([
    [0, 999],
    [1000, 1999],
  ]);
  expect(ranking?.ranked.map((t) => t.slot)).toEqual([2, 1]);
});

it("does not give a slot's new project the old team's scores", async () => {
  mockDb([{ slot: 1, hackathon_team_id: TEAM_A, project_name: "Someone Else" }], [{ hackathon_team_id: TEAM_A, score: 90 }, { hackathon_team_id: TEAM_A, score: 90 }]);
  const ranking = await getElementalIslandRanking(island);
  expect(ranking).toEqual({ ranked: [], unrated: [1, 2] });
});

it("returns slots, ranks and zones only", async () => {
  mockDb([{ slot: 1, hackathon_team_id: TEAM_A, project_name: "Alpha" }], [{ hackathon_team_id: TEAM_A, score: 73 }, { hackathon_team_id: TEAM_A, score: 73 }]);
  const ranking = await getElementalIslandRanking(island);
  expect(JSON.stringify(ranking)).not.toMatch(/73|6f1c2a9e/);
});

it("returns null on a database error, so the island still shows", async () => {
  (createAdminClient as jest.Mock).mockReturnValue({
    from: () => {
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "in"]) q[m] = () => q;
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: null, error: { code: "57014" } }).then(ok);
      return q;
    },
  });
  expect(await getElementalIslandRanking(island)).toBeNull();
});
