import { loadJudgeScores, loadScoringTeams, setTeamFinalist } from "../elemental-final-scores";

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

/** A query builder whose result depends on the selected columns, for the elemental_teams reads. */
function teamsDb(opts: { finalistColumn: boolean; teams: Record<string, unknown>[] }) {
  const calls: [string, ...unknown[]][] = [];
  const make = () => {
    let table = "";
    let columns = "";
    const b: Record<string, unknown> = {};
    const result = () => {
      if (table === "elemental_teams" && columns.includes("finalist_at") && !opts.finalistColumn) {
        return { data: null, error: { code: "42703", message: 'column elemental_teams.finalist_at does not exist' } };
      }
      if (table === "elemental_teams") return { data: opts.teams, error: null };
      return { data: [], error: null };
    };
    for (const m of ["select", "eq", "neq", "in", "order", "update"]) {
      b[m] = (...args: unknown[]) => {
        calls.push([m, ...args]);
        if (m === "select") columns = String(args[0]);
        return b;
      };
    }
    b.range = async () => result();
    b.then = (resolve: (v: unknown) => unknown) => resolve(table === "elemental_teams" && calls.some((c) => c[0] === "update") ? { data: [{ id: "t" }], error: null } : result());
    return (t: string) => {
      table = t;
      calls.push(["from", t]);
      return b;
    };
  };
  return { db: { from: (t: string) => make()(t) } as never, calls };
}

describe("loadScoringTeams finalists", () => {
  const team = { id: "t1", hackathon_team_id: null, element: "water", handin_url: null };

  it("reads finalist_at and marks a finalist without a hand-in", async () => {
    const { db } = teamsDb({ finalistColumn: true, teams: [{ ...team, finalist_at: "2026-12-09T10:00:00Z" }, { ...team, id: "t2", finalist_at: null, handin_url: "https://x.test" }] });
    const out = await loadScoringTeams(["water"], db);
    expect(out.map((t) => [t.id, t.finalist, t.handedIn])).toEqual([
      ["t1", true, false],
      ["t2", false, true],
    ]);
  });

  it("treats every team as not a finalist before the migration, instead of failing", async () => {
    const { db } = teamsDb({ finalistColumn: false, teams: [team] });
    const out = await loadScoringTeams("all", db);
    expect(out).toHaveLength(1);
    expect(out[0].finalist).toBe(false);
  });
});

describe("setTeamFinalist", () => {
  it("only touches a live team of this edition", async () => {
    const { db, calls } = teamsDb({ finalistColumn: true, teams: [] });
    expect(await setTeamFinalist("t", false, db)).toBe(true);
    expect(calls).toContainEqual(["update", { finalist_at: null }]);
    expect(calls).toContainEqual(["eq", "id", "t"]);
    expect(calls).toContainEqual(["eq", "edition", "elemental-2026"]);
    expect(calls).toContainEqual(["neq", "status", "archived"]);
  });
});
