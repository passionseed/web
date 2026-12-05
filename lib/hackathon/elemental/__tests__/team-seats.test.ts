/** @jest-environment node */
import {
  claimTeamSeats,
  planSeats,
  releasableSeats,
  teamSpotsLeft,
  UNPAID_SEAT_HOLD_HOURS,
  type TeamSeatRow,
  type TeamSeatStore,
} from "../team-seats";

const NOW = new Date("2026-12-02T12:00:00+07:00");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();
const row = (id: string, status: TeamSeatRow["status"], joinedHoursAgo: number, memberCount = 1): TeamSeatRow => ({
  id,
  status,
  memberCount,
  joinedAt: hoursAgo(joinedHoursAgo),
});

describe("who holds a seat", () => {
  it("lets an unpaid sign-up keep its seat for the hold, then gives it up", () => {
    const fresh = [row("starter", "paid", 30), row("a", "pending", UNPAID_SEAT_HOLD_HOURS - 1)];
    expect(releasableSeats(fresh, NOW)).toEqual([]);
    const stale = [row("starter", "paid", 30), row("a", "pending", UNPAID_SEAT_HOLD_HOURS + 1)];
    expect(releasableSeats(stale, NOW).map((r) => r.id)).toEqual(["a"]);
  });

  it("never gives up a paid seat, a slip waiting for a check, or the starter's seat", () => {
    const rows = [row("starter", "pending", 48), row("p", "paid", 40), row("r", "review", 40)];
    expect(releasableSeats(rows, NOW)).toEqual([]);
  });

  it("gives up the newest expired seat first", () => {
    const rows = [row("starter", "paid", 48), row("old", "pending", 30), row("newer", "pending", 10)];
    expect(releasableSeats(rows, NOW).map((r) => r.id)).toEqual(["newer", "old"]);
  });

  it("keeps a seat whose join time can't be read", () => {
    expect(releasableSeats([row("starter", "paid", 30), { ...row("x", "pending", 30), joinedAt: "" }], NOW)).toEqual([]);
  });

  it("counts expired unpaid seats as open on the invite page", () => {
    const rows = [
      row("starter", "paid", 30),
      row("a", "pending", 1),
      row("b", "pending", 20),
      row("c", "pending", 20),
      row("d", "cancelled", 1),
    ];
    // 5 seats: starter and a hold theirs, b and c ran out, d is cancelled.
    expect(teamSpotsLeft(rows, 5, NOW)).toBe(3);
  });
});

describe("planSeats", () => {
  it("joins without touching anyone while there is room", () => {
    expect(planSeats([row("starter", "paid", 5), row("a", "pending", 20)], 1, 5, NOW)).toEqual({ ok: true, release: [] });
  });

  it("gives up as few expired seats as it takes", () => {
    const rows = [
      row("starter", "paid", 30),
      row("a", "paid", 25),
      row("b", "pending", 20),
      row("c", "pending", 15),
      row("d", "pending", 1),
    ];
    expect(planSeats(rows, 1, 5, NOW)).toEqual({ ok: true, release: ["c"] });
    expect(planSeats(rows, 2, 5, NOW)).toEqual({ ok: true, release: ["c", "b"] });
  });

  it("is full when only fresh, paid and checking seats are left", () => {
    const rows = [row("starter", "pending", 30), row("a", "paid", 25), row("b", "review", 20), row("c", "pending", 1), row("d", "pending", 2)];
    expect(planSeats(rows, 1, 5, NOW)).toEqual({ ok: false });
  });

  it("frees a group sign-up's seats together", () => {
    const rows = [row("starter", "paid", 30), row("group", "pending", 20, 3)];
    expect(planSeats(rows, 2, 5, NOW)).toEqual({ ok: true, release: ["group"] });
  });
});

/**
 * A team table in memory. Every call waits a few ticks first, so joins run
 * through Promise.all really interleave, the way two requests hit the database.
 */
function memoryTeam(maxDelayTicks = 0, seed = 1) {
  const rows: (TeamSeatRow & { teamId: string | null })[] = [];
  let state = seed;
  const random = () => {
    state = (state * 1103515245 + 12345) % 2 ** 31;
    return state / 2 ** 31;
  };
  const tick = async () => {
    const n = Math.floor(random() * (maxDelayTicks + 1));
    for (let i = 0; i < n + 1; i++) await new Promise((r) => setImmediate(r));
  };
  const store: TeamSeatStore = {
    async rows(teamId) {
      await tick();
      return rows.filter((r) => r.teamId === teamId && r.status !== "cancelled").map((r) => ({ ...r }));
    },
    async release(teamId, ids) {
      await tick();
      for (const r of rows) if (ids.includes(r.id) && r.teamId === teamId && r.status === "pending") r.teamId = null;
    },
    async taken(teamId) {
      await tick();
      return rows.filter((r) => r.teamId === teamId && r.status !== "cancelled").reduce((n, r) => n + r.memberCount, 0);
    },
  };
  const join = (id: string, teamId: string) => async () => {
    await tick();
    rows.push({ id, teamId, status: "pending", memberCount: 1, joinedAt: NOW.toISOString() });
    return id;
  };
  const undo = async (id: string) => {
    await tick();
    rows.splice(rows.findIndex((r) => r.id === id), 1);
  };
  const size = (teamId: string) => rows.filter((r) => r.teamId === teamId).reduce((n, r) => n + r.memberCount, 0);
  return { rows, store, join, undo, size };
}

describe("claimTeamSeats", () => {
  const claim = (t: ReturnType<typeof memoryTeam>, id: string) =>
    claimTeamSeats(t.store, { teamId: "team", seats: 1, maxSize: 5, now: NOW, join: t.join(id, "team"), undo: t.undo });

  it("lets a student in while the team has room", async () => {
    const t = memoryTeam();
    t.rows.push({ ...row("starter", "paid", 2), teamId: "team" });
    expect(await claim(t, "new")).toEqual({ ok: true, value: "new" });
    expect(t.size("team")).toBe(2);
  });

  it("gives an expired unpaid seat to a new student, and keeps what that sign-up owes", async () => {
    const t = memoryTeam();
    t.rows.push(
      { ...row("starter", "paid", 30), teamId: "team" },
      { ...row("a", "paid", 25), teamId: "team" },
      { ...row("b", "paid", 25), teamId: "team" },
      { ...row("c", "paid", 25), teamId: "team" },
      { ...row("fake", "pending", 20), teamId: "team" },
    );
    expect((await claim(t, "real")).ok).toBe(true);
    expect(t.rows.find((r) => r.id === "fake")!.teamId).toBeNull();
    expect(t.size("team")).toBe(5);
  });

  it("turns a student away from a team full of fresh and paid seats, touching nothing", async () => {
    const t = memoryTeam();
    t.rows.push({ ...row("starter", "paid", 30), teamId: "team" });
    for (const id of ["a", "b", "c", "d"]) t.rows.push({ ...row(id, "pending", 1), teamId: "team" });
    expect(await claim(t, "late")).toEqual({ ok: false });
    expect(t.rows.map((r) => r.id)).not.toContain("late");
  });

  it("never lets two students take the last seat when they join at the same moment", async () => {
    const t = memoryTeam();
    t.rows.push({ ...row("starter", "paid", 30), teamId: "team" });
    for (const id of ["a", "b", "c"]) t.rows.push({ ...row(id, "paid", 2), teamId: "team" });
    const results = await Promise.all([claim(t, "x"), claim(t, "y")]);
    expect(results.filter((r) => r.ok).length).toBeLessThanOrEqual(1);
    expect(t.size("team")).toBeLessThanOrEqual(5);
    // Whoever was turned away isn't left in the team.
    for (const id of ["x", "y"]) {
      const ok = results[id === "x" ? 0 : 1].ok;
      expect(t.rows.some((r) => r.id === id && r.teamId === "team")).toBe(ok);
    }
  });

  it("lets the second of two joins a moment apart find the team full", async () => {
    const t = memoryTeam();
    t.rows.push({ ...row("starter", "paid", 30), teamId: "team" });
    for (const id of ["a", "b", "c"]) t.rows.push({ ...row(id, "paid", 2), teamId: "team" });
    expect((await claim(t, "x")).ok).toBe(true);
    expect(await claim(t, "y")).toEqual({ ok: false });
    expect(t.size("team")).toBe(5);
  });

  it("holds the limit with many joins at once, in any order", async () => {
    for (let seed = 1; seed <= 40; seed++) {
      const t = memoryTeam(3, seed);
      t.rows.push({ ...row("starter", "paid", 30), teamId: "team" }, { ...row("stale", "pending", 20), teamId: "team" });
      const ids = Array.from({ length: 8 }, (_, i) => `j${i}`);
      const results = await Promise.all(ids.map((id) => claim(t, id)));
      expect(t.size("team")).toBeLessThanOrEqual(5);
      // Exactly the students told "joined" are in the team.
      const joined = ids.filter((_, i) => results[i].ok);
      expect(t.rows.filter((r) => r.id.startsWith("j")).map((r) => r.id).sort()).toEqual(joined.sort());
    }
  });
});
