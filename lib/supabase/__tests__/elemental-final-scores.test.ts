import { loadJudgeScores } from "../elemental-final-scores";

jest.mock("@/utils/supabase/admin", () => ({ createAdminClient: jest.fn() }));

/** A chainable stand-in for the Supabase query builder that records every filter. */
function fakeDb(rows: unknown[]) {
  const calls: [string, ...unknown[]][] = [];
  const builder: Record<string, unknown> = {};
  for (const m of ["from", "select", "eq", "neq", "in", "order"]) {
    builder[m] = (...args: unknown[]) => {
      calls.push([m, ...args]);
      return builder;
    };
  }
  builder.range = async () => ({ data: rows, error: null });
  return { db: builder as never, calls };
}

describe("loadJudgeScores", () => {
  it("only ever asks for the given judge's rows", async () => {
    const { db, calls } = fakeDb([{ team_id: "t", judge: "org:a", works: 5, evidence: 4, problem: 3, pitch: 2, comment: null, entered_by: null, updated_at: "x" }]);
    const rows = await loadJudgeScores("org:a", db);
    expect(calls).toContainEqual(["eq", "judge", "org:a"]);
    expect(calls).toContainEqual(["from", "elemental_final_scores"]);
    expect(rows).toEqual([{ teamId: "t", judge: "org:a", scores: { works: 5, evidence: 4, problem: 3, pitch: 2 }, comment: null, enteredBy: null, updatedAt: "x" }]);
  });
});
