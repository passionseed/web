/**
 * The island rank formula (HAC-118): average staff score, then filled board
 * columns, ties share a rank; zones 1-20 onsite, 21-30 open, rest; teams
 * nobody scored are unrated.
 */
import { ONSITE_CUT, OPEN_UNTIL, rankIslandTeams, RANK_COPY, zoneFor } from "../island-rank";

describe("rankIslandTeams", () => {
  it("ranks by the average staff score, best first", () => {
    const { ranked } = rankIslandTeams([
      { slot: 1, scores: [50, 50], counted: 7 },
      { slot: 2, scores: [90, 70], counted: 0 },
      { slot: 3, scores: [70, 70], counted: 3 },
    ]);
    expect(ranked.map((t) => [t.slot, t.rank])).toEqual([
      [2, 1],
      [3, 2],
      [1, 3],
    ]);
  });

  it("breaks a tied average with more filled board columns", () => {
    const { ranked } = rankIslandTeams([
      { slot: 1, scores: [70, 70], counted: 2 },
      { slot: 2, scores: [70, 70], counted: 5 },
    ]);
    expect(ranked.map((t) => t.slot)).toEqual([2, 1]);
    expect(ranked.map((t) => t.rank)).toEqual([1, 2]);
  });

  it("gives fully tied teams the same rank and skips the next (1, 2, 2, 4), listed by plot", () => {
    const { ranked } = rankIslandTeams([
      { slot: 9, scores: [50, 50], counted: 1 },
      { slot: 4, scores: [70, 70], counted: 3 },
      { slot: 3, scores: [70, 70], counted: 3 },
      { slot: 1, scores: [90, 90], counted: 0 },
    ]);
    expect(ranked.map((t) => [t.slot, t.rank])).toEqual([
      [1, 1],
      [3, 2],
      [4, 2],
      [9, 4],
    ]);
  });

  it("never lets rounding flip two close averages", () => {
    // 1121/14 = 80.0714... and 1201/15 = 80.0667...: both 80.07 when rounded.
    const fourteen = [...Array(13).fill(80), 81];
    const fifteen = [...Array(14).fill(80), 81];
    const { ranked } = rankIslandTeams([
      { slot: 1, scores: fifteen, counted: 7 },
      { slot: 2, scores: fourteen, counted: 0 },
    ]);
    expect(ranked.map((t) => [t.slot, t.rank])).toEqual([
      [2, 1],
      [1, 2],
    ]);
  });

  it("does not let float noise split a tie", () => {
    const { ranked } = rankIslandTeams([
      { slot: 1, scores: [10, 30, 50], counted: 0 },
      { slot: 2, scores: [30, 30], counted: 0 },
    ]);
    expect(ranked.map((t) => t.rank)).toEqual([1, 1]);
  });

  it("leaves teams fewer than two people scored unranked, and ignores bad scores", () => {
    const out = rankIslandTeams([
      { slot: 5, scores: [], counted: 7 },
      { slot: 2, scores: [Number.NaN, 120, -1, 50.5], counted: 7 },
      { slot: 3, scores: [10, 10], counted: 0 },
      // One score alone gives no rank (Big, 2026-12-07: "2 staff"), however high.
      { slot: 7, scores: [100], counted: 7 },
      { slot: 8, scores: [80, 120], counted: 7 },
    ]);
    expect(out.ranked.map((t) => t.slot)).toEqual([3]);
    expect(out.unrated).toEqual([2, 5, 7, 8]);
  });

  it("puts 1-20 onsite, 21-30 open and the rest below", () => {
    const inputs = Array.from({ length: 35 }, (_, i) => ({ slot: i + 1, scores: [100 - i, 100 - i], counted: 0 }));
    const { ranked } = rankIslandTeams(inputs);
    expect(ranked.filter((t) => t.zone === "onsite")).toHaveLength(ONSITE_CUT);
    expect(ranked.filter((t) => t.zone === "open")).toHaveLength(OPEN_UNTIL - ONSITE_CUT);
    expect(ranked.filter((t) => t.zone === "rest")).toHaveLength(5);
  });

  it("keeps a tie at the cut together inside the zone", () => {
    const inputs = Array.from({ length: 22 }, (_, i) => ({ slot: i + 1, scores: [i < 19 ? 100 - i : 50, i < 19 ? 100 - i : 50], counted: 0 }));
    const { ranked } = rankIslandTeams(inputs);
    expect(ranked.filter((t) => t.rank === 20).map((t) => t.zone)).toEqual(["onsite", "onsite", "onsite"]);
  });
});

describe("zoneFor", () => {
  it("draws the lines at 20 and 30", () => {
    expect([1, 20, 21, 30, 31].map(zoneFor)).toEqual(["onsite", "onsite", "open", "open", "rest"]);
  });
});

describe("copy", () => {
  it("has no em dashes and says it is not final", () => {
    for (const v of Object.values(RANK_COPY)) {
      const text = typeof v === "function" ? (v as (n: number) => string)(3) : v;
      expect(text).not.toMatch(/—/);
    }
    expect(RANK_COPY.how).toContain("ยังไม่ใช่ผลตัดสิน");
  });
});
