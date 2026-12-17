import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  boardsRowHref,
  boardsRowId,
  buildHistoryRows,
  DB_LIMITS,
  dbState,
  filterByElement,
  incidentBuckets,
  parseDbHealth,
  parseUsage,
  plotName,
  sinceLabel,
  sortQuietFirst,
  sparkBars,
  teamTone,
  toneCounts,
  USAGE_INCIDENTS,
  type UsageTeam,
} from "../board-usage";

function team(over: Partial<UsageTeam>): UsageTeam {
  return {
    teamId: `t-${over.slot ?? 1}`,
    slot: 1,
    element: "water",
    teamSize: 4,
    editsToday: 0,
    edits24h: 0,
    editors24h: 0,
    lastEditAt: null,
    days7: [0, 0, 0, 0, 0, 0, 0],
    ...over,
  };
}

describe("sortQuietFirst", () => {
  it("puts fewest edits today first, then 24h, then longest since the last edit, then plot", () => {
    const teams = [
      team({ slot: 1, editsToday: 30 }),
      team({ slot: 2, editsToday: 0, edits24h: 5, lastEditAt: "2026-12-05T01:00:00Z" }),
      team({ slot: 3, editsToday: 0, edits24h: 0, lastEditAt: "2026-12-03T01:00:00Z" }),
      team({ slot: 4, editsToday: 0, edits24h: 0, lastEditAt: null }),
      team({ slot: 5, editsToday: 0, edits24h: 0, lastEditAt: null }),
      team({ slot: 6, editsToday: 3 }),
    ];
    expect(sortQuietFirst(teams).map((t) => t.slot)).toEqual([4, 5, 3, 2, 6, 1]);
  });

  it("does not change the input", () => {
    const teams = [team({ slot: 2, editsToday: 5 }), team({ slot: 1 })];
    sortQuietFirst(teams);
    expect(teams.map((t) => t.slot)).toEqual([2, 1]);
  });
});

describe("tones and filters", () => {
  it("cuts at 0, 1 to 20 and over 20", () => {
    expect([0, 1, 20, 21].map(teamTone)).toEqual(["zero", "light", "light", "active"]);
    expect(toneCounts([team({ editsToday: 0 }), team({ editsToday: 7 }), team({ editsToday: 99 }), team({})])).toEqual({
      zero: 2,
      light: 1,
      active: 1,
    });
  });

  it("filters by element", () => {
    const teams = [team({ slot: 1, element: "fire" }), team({ slot: 2, element: "water" })];
    expect(filterByElement(teams, "fire").map((t) => t.slot)).toEqual([1]);
    expect(filterByElement(teams, "all")).toHaveLength(2);
  });
});

describe("labels and links", () => {
  it("names plots and links to the boards row", () => {
    expect(plotName(3)).toBe("แปลง 03");
    expect(plotName(112)).toBe("แปลง 112");
    expect(boardsRowId("water", 3)).toBe("plot-water-03");
    expect(boardsRowHref("fire", 12)).toBe("/admin/hackathon/elemental/boards#plot-fire-12");
  });

  it("says how long since the last edit", () => {
    const now = Date.parse("2026-12-05T14:00:00Z");
    expect(sinceLabel(null, now)).toBe("never");
    expect(sinceLabel("2026-12-05T13:59:30Z", now)).toBe("now");
    expect(sinceLabel("2026-12-05T13:48:00Z", now)).toBe("12 min ago");
    expect(sinceLabel("2026-12-05T11:00:00Z", now)).toBe("3 h ago");
    expect(sinceLabel("2026-12-04T13:00:00Z", now)).toBe("1 day ago");
    expect(sinceLabel("2026-12-02T13:00:00Z", now)).toBe("3 days ago");
  });
});

describe("sparkBars", () => {
  it("scales to the largest day and keeps one edit visible", () => {
    expect(sparkBars([0, 1, 50, 100, 0, 0, 25], 16)).toEqual([0, 1, 8, 16, 0, 0, 4]);
  });
  it("is flat for a quiet week", () => {
    expect(sparkBars([0, 0, 0, 0, 0, 0, 0], 16)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});

describe("buildHistoryRows", () => {
  const history = [
    { day: "2026-12-04", edits: 900, activeTeams: 80, editors: 200, liveTeams: 129 },
    { day: "2026-12-05", edits: 1200, activeTeams: 113, editors: 260, liveTeams: 129 },
  ];

  it("runs 4 to 12 Dec, numbers up to today, empty after, zero teams from live minus active", () => {
    const rows = buildHistoryRows(history, "2026-12-05", []);
    expect(rows.map((r) => r.day)).toEqual([
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
    ]);
    expect(rows[0]).toMatchObject({ status: "past", edits: 900, activeTeams: 80, zeroTeams: 49 });
    expect(rows[1]).toMatchObject({ status: "today", zeroTeams: 16 });
    expect(rows[2]).toMatchObject({ status: "upcoming", edits: null, zeroTeams: null });
  });

  it("marks incidents on their day", () => {
    const rows = buildHistoryRows(history, "2026-12-05");
    expect(rows[1].incidents).toEqual([{ day: "2026-12-05", from: "13:17", to: "13:35", label: "Outage" }]);
    expect(rows[0].incidents.map((i) => i.label)).toEqual(["Database stalled"]);
    expect(rows[3].incidents).toEqual([]);
  });

  it("leaves a past day the database did not return empty", () => {
    expect(buildHistoryRows([], "2026-12-05", [])[0]).toMatchObject({ status: "past", edits: null });
  });
});

describe("incidentBuckets", () => {
  it("maps 13:17 to 13:35 to buckets 79 to 81", () => {
    expect(incidentBuckets(USAGE_INCIDENTS, "2026-12-05")).toEqual([{ from: 79, to: 81, label: "Outage 13:17 to 13:35" }]);
    expect(incidentBuckets(USAGE_INCIDENTS, "2026-12-06")).toEqual([]);
  });
});

describe("parseUsage", () => {
  it("reads the function's jsonb, numbers from strings too, and drops rows that are not teams", () => {
    const s = parseUsage({
      today: "2026-12-05",
      live: { editors_10m: "3", teams_10m: 2, buckets_today: [0, 1, "2"] },
      teams: [
        { team_id: "a", slot: 3, element: "water", team_size: 4, edits_today: 5, edits_24h: 9, editors_24h: 2, last_edit_at: "2026-12-05T13:00:00Z", days_7: [0, 0, 0, 0, 0, 4, 5] },
        { team_id: "b", slot: 4, element: "plasma" },
        { team_id: "c", slot: 5, element: "fire", days_7: [1, 2] },
      ],
      history: [{ day: "2026-12-05", edits: 5, active_teams: 1, editors: 2, live_teams: 2 }],
    });
    expect(s?.live).toEqual({ editors10m: 3, teams10m: 2, bucketsToday: [0, 1, 2] });
    expect(s?.teams.map((t) => t.teamId)).toEqual(["a", "c"]);
    expect(s?.teams[1]).toMatchObject({ editsToday: 0, lastEditAt: null, days7: [0, 0, 0, 0, 0, 1, 2] });
    expect(s?.history[0]).toEqual({ day: "2026-12-05", edits: 5, activeTeams: 1, editors: 2, liveTeams: 2 });
  });

  it("is null for anything else", () => {
    expect(parseUsage(null)).toBeNull();
    expect(parseUsage({ today: "2026-12-05", teams: [], history: [] })).toBeNull();
  });
});

describe("database state", () => {
  const base = { connections: 40, max_connections: 100, active: 3, stuck: 0, lock_waits: 0, started_at: "x" };

  it("is OK under the watchdog's limits", () => {
    const h = parseDbHealth(base, 120)!;
    expect(h).toMatchObject({ connections: 40, maxConnections: 100, readMs: 120 });
    expect(dbState(h)).toEqual({ tone: "ok", problems: [] });
  });

  it("warns on a slow read, nearly full connections and stuck queries", () => {
    const h = parseDbHealth({ ...base, connections: "85", stuck: 3 }, 3_200)!;
    expect(dbState(h).tone).toBe("warn");
    expect(dbState(h).problems).toEqual([
      "slow: the read took 3.2s",
      "connections nearly full: 85 of 100",
      "3 queries running over 30s",
    ]);
  });

  it("is null without connection numbers", () => {
    expect(parseDbHealth({ connections: 1 }, 5)).toBeNull();
  });

  it("uses the bot watchdog's limits", () => {
    const bot = readFileSync(join(process.cwd(), "bot/src/elemental/dbWatch.ts"), "utf8");
    const limit = (key: string) => Number(new RegExp(`\\b${key}: ([\\d_.]+),`).exec(bot)?.[1].replace(/_/g, ""));
    expect(limit("slowMs")).toBe(DB_LIMITS.slowMs);
    expect(limit("connectionsShare")).toBe(DB_LIMITS.connectionsShare);
    expect(limit("stuck")).toBe(DB_LIMITS.stuck);
  });
});
