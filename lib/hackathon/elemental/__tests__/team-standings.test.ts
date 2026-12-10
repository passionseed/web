import { buildStandings, byElement, lagReasons, talkStatus, QUIET_MS, quietFor, switcherTeams, type StandingInput } from "@/lib/hackathon/elemental/team-standings";

const NOW = Date.parse("2026-12-07T12:00:00Z");

function team(slot: number, over: Partial<StandingInput> = {}): StandingInput {
  return {
    slot,
    element: "water",
    plot: `water-${String(slot).padStart(2, "0")}`,
    label: `Team ${slot}`,
    teamId: `00000000-0000-4000-8000-0000000000${String(slot).padStart(2, "0")}`,
    counted: 3,
    scores: [],
    lastEdited: NOW - 60_000,
    boardHref: null,
    contacts: [],
    scoredByViewer: false,
    talks: [],
    demoDay: false,
    ...over,
  };
}

describe("buildStandings", () => {
  it("puts ranked teams first in island order, then unrated by evidence and activity", () => {
    const rows = buildStandings(
      [
        team(1, { scores: [50, 60] }),
        team(2, { scores: [90, 80] }),
        team(3, { scores: [100], counted: 5 }),
        team(4, { scores: [], counted: 6 }),
        team(5, { scores: [], counted: 6, lastEdited: NOW - 10 }),
      ],
      NOW,
    );
    expect(rows.map((r) => r.slot)).toEqual([2, 1, 5, 4, 3]);
    expect(rows[0]).toMatchObject({ rank: 1, zone: "onsite", average: 85, scorers: 2 });
    expect(rows[4]).toMatchObject({ rank: null, zone: null, average: null, scorers: 1 });
  });

  it("flags quiet and thin teams", () => {
    expect(lagReasons({ counted: 4, lastEdited: NOW - 60_000 }, NOW)).toEqual([]);
    expect(lagReasons({ counted: 4, lastEdited: NOW - QUIET_MS }, NOW)).toEqual(["quiet"]);
    expect(lagReasons({ counted: 1, lastEdited: null }, NOW)).toEqual(["quiet", "thin"]);
  });

  it("switcher skips teams without a notes page", () => {
    const rows = buildStandings([team(1), team(2, { teamId: null })], NOW);
    expect(switcherTeams(rows).map((t) => t.plot)).toEqual(["water-01"]);
  });
});

describe("Demo Day", () => {
  it("keeps the invitation mark whatever the island rank", () => {
    const rows = buildStandings([team(1, { scores: [90, 80] }), team(2, { demoDay: true }), team(3, { scores: [40, 50], demoDay: true })], NOW);
    expect(rows.map((r) => [r.slot, r.demoDay])).toEqual([
      [1, false],
      [3, true],
      [2, true],
    ]);
  });

  it("splits teams by element in the island's element order, keeping standings order", () => {
    const rows = buildStandings([team(1, { element: "fire" }), team(2, { element: "water" }), team(3, { element: "fire", scores: [70, 80] })], NOW);
    expect(byElement(rows).map((g) => [g.element, g.rows.map((r) => r.slot)])).toEqual([
      ["water", [2]],
      ["fire", [3, 1]],
    ]);
  });
});

describe("talked but not graded", () => {
  const talk = { name: "Ajarn A", kind: "talk" as const, at: NOW - 1000, mine: false };
  const mine = { name: "Big", kind: "note" as const, at: NOW - 500, mine: true };

  it("flags a team someone talked to until it has enough scores", () => {
    const [a] = buildStandings([team(1, { contacts: [talk], scores: [70] })], NOW);
    expect(a.talkedUngraded).toBe(true);
    const [b] = buildStandings([team(1, { contacts: [talk], scores: [70, 80] })], NOW);
    expect(b.talkedUngraded).toBe(false);
    const [c] = buildStandings([team(1, { contacts: [], scores: [] })], NOW);
    expect(c.talkedUngraded).toBe(false);
  });

  it("a memo is shown but never owes a score", () => {
    const memo = { name: "Big", kind: "memo" as const, at: NOW, mine: true };
    const [row] = buildStandings([team(1, { contacts: [memo] })], NOW);
    expect(row).toMatchObject({ talkedUngraded: false, youOwe: false });
  });

  it("flags the viewer's own unscored contacts only", () => {
    expect(buildStandings([team(1, { contacts: [talk] })], NOW)[0].youOwe).toBe(false);
    expect(buildStandings([team(1, { contacts: [mine] })], NOW)[0].youOwe).toBe(true);
    expect(buildStandings([team(1, { contacts: [mine], scoredByViewer: true, scores: [60] })], NOW)[0].youOwe).toBe(false);
  });
});

describe("talkStatus", () => {
  const slot = (at: number, status: "pending" | "confirmed" = "confirmed") => ({ mentor: "A", at, minutes: 30, status, mine: false });
  it("finds the talk on now and the next one", () => {
    const now = slot(NOW - 10 * 60_000);
    const next = slot(NOW + 60 * 60_000, "pending");
    expect(talkStatus([next, now], NOW)).toEqual({ talkingNow: now, nextTalk: next });
  });
  it("a pending talk past its start is not on now", () => {
    expect(talkStatus([slot(NOW - 60_000, "pending")], NOW)).toEqual({ talkingNow: null, nextTalk: null });
  });
});

describe("quietFor", () => {
  it("reads in Thai", () => {
    expect(quietFor(null, NOW)).toBe("ยังไม่เริ่ม");
    expect(quietFor(NOW - 5 * 60_000, NOW)).toBe("5 นาทีก่อน");
    expect(quietFor(NOW - 3 * 3_600_000, NOW)).toBe("3 ชม.ก่อน");
  });
});
