import { type LoopTeam, lookAfter, sendWork, stepBack, writeNote } from "../loop";
import { clockOf, SAMPLE_TEAMS } from "../loopSample";
import { isLate, pingsFor, sendAt } from "../pings";

const teamOf = (id: string) => SAMPLE_TEAMS.find((team) => team.id === id)!;
const pings = (team: LoopTeam, now = clockOf(team)) => pingsFor([team], () => now);
const time = (at: string) => sendAt(at).slice(0, 16);

describe("when a ping goes out", () => {
  it("goes at once in the day, and at 08:00 after a night", () => {
    expect(time("2027-01-20T21:59:00+07:00")).toBe("2027-01-20T21:59");
    expect(time("2027-01-20T22:00:00+07:00")).toBe("2027-01-21T08:00");
    expect(time("2027-01-20T07:59:00+07:00")).toBe("2027-01-20T08:00");
    expect(time("2027-01-20T08:00:00+07:00")).toBe("2027-01-20T08:00");
    // The same moment written in another time zone.
    expect(time("2027-01-20T16:30:00Z")).toBe("2027-01-21T08:00");
  });

  it("waits for the first day after a break", () => {
    expect(time("2026-12-30T12:00:00+07:00")).toBe("2027-01-04T08:00");
    expect(time("2026-12-27T23:00:00+07:00")).toBe("2027-01-04T08:00");
    expect(time("2027-02-01T10:00:00+07:00")).toBe("2027-02-02T08:00");
  });
});

describe("who a ping is for", () => {
  it("tells a team's own mentors when it sends", () => {
    expect(pings(teamOf("e"))).toMatchObject([{ kind: "sent", to: ["พี่สมมติ 2"] }]);
  });

  it("tells every mentor when a team has none", () => {
    expect(pings(teamOf("c"))).toMatchObject([{ kind: "stuck", to: [] }]);
  });

  it("tells every mentor after a day without an answer or a talk", () => {
    const team = teamOf("f"); // sent on the 19th at 21:15
    expect(isLate(team, "2027-01-20T21:14:00+07:00")).toBe(false);
    expect(isLate(team, "2027-01-20T21:16:00+07:00")).toBe(true);
    expect(pings(team).map(({ kind, to }) => [kind, to])).toEqual([["late", []], ["sent", ["พี่สมมติ 1"]]]);
    expect(isLate({ ...team, talk: teamOf("e").talk }, "2027-01-22T10:00:00+07:00")).toBe(false);
  });

  it("goes quiet once a mentor has written back", () => {
    const team = teamOf("e");
    const input = { mentor: "พี่สมมติ 2", saw: "a", unseen: "b", question: "c", oneThing: "d", when: "วันเสาร์", block: null, seen: null, green: false, confirmed: [], verdicts: {} };
    expect(pings(writeNote(team, input, clockOf(team)))).toEqual([]);
    expect(writeNote(teamOf("c"), input, clockOf(teamOf("c"))).mentors).toEqual(["พี่สมมติ 2"]);
  });

  it("rings for a team in its first week without calling it late", () => {
    const work = { work: ["โน้ต"], board: [], changed: "x", plan: null, help: null, answer: null, reaction: "none" as const, happened: null, forWho: "x", done: "yes" as const, proof: null };
    const idea = teamOf("h");
    expect(pings(idea)).toEqual([]);
    expect(pings(sendWork(idea, work, clockOf(idea)))).toMatchObject([{ kind: "sent", to: ["พี่สมมติ 2"] }]);
  });

  it("carries no student's name, no student's words and no place", () => {
    // Everything a team writes, marked, so that no line can match by chance.
    const marked = SAMPLE_TEAMS.map((team): LoopTeam => ({
      ...team,
      goal: "SECRET",
      people: ["SECRET"],
      place: team.place && { ...team.place, name: "SECRET", knownBy: "SECRET" },
      sends: team.sends.map((send) => ({ ...send, work: ["SECRET"], help: "SECRET", happened: "SECRET", changed: "SECRET", forWho: "SECRET" })),
    }));
    const list = pingsFor(marked, clockOf);
    expect(list.length).toBeGreaterThan(4);
    for (const { text, to, button, href } of list) expect([text, ...to, button, href].join(" ")).not.toContain("SECRET");
  });
});

it("never leaves a team without a mentor once it has one", () => {
  const team = lookAfter(teamOf("c"), "พี่สมมติ 2");
  expect(lookAfter(team, "พี่สมมติ 2").mentors).toHaveLength(1);
  expect(stepBack(team, "พี่สมมติ 2").mentors).toEqual(["พี่สมมติ 2"]);
  expect(stepBack(lookAfter(team, "พี่สมมติ 1"), "พี่สมมติ 2").mentors).toEqual(["พี่สมมติ 1"]);
});
