import {
  summarizeBeforeStart,
  type BeforeStartAdminMember,
  type BeforeStartAdminReg,
} from "@/lib/hackathon/elemental/before-start-admin";

const ready: BeforeStartAdminMember = {
  name: "ต้น",
  parent: "agreed",
  parentLinkLive: true,
  parentEmailedAt: "2026-12-01T03:00:00Z",
  parentDecidedAt: null,
  answered: true,
};

function reg(id: string, members: BeforeStartAdminMember[], extra: Partial<BeforeStartAdminReg> = {}): BeforeStartAdminReg {
  return {
    id,
    teamId: "t1",
    teamName: "ทีมดินดี",
    paidAt: "2026-11-30T01:00:00Z",
    linkedAt: "2026-11-30T02:00:00Z",
    members,
    ...extra,
  };
}

describe("summarizeBeforeStart", () => {
  it("counts first: ready, each kind of wait, and locked teams", () => {
    const { counts } = summarizeBeforeStart(
      [
        reg("r1", [ready, { ...ready, name: "ปราง", answered: false }]),
        reg("r2", [{ ...ready, name: "ฟ้า", parent: "waiting" }], { teamId: "t2", teamName: "ทีมน้ำใส" }),
        reg("r3", [{ ...ready, name: "บี", parent: "not_needed" }], { teamId: null, teamName: null }),
        reg("r4", [{ ...ready, name: "เอ", parent: "withdrawn", parentDecidedAt: "2026-12-02T00:00:00Z" }], {
          teamId: "t2",
          teamName: "ทีมน้ำใส",
        }),
        reg("r5", [{ ...ready, name: "ซี", parent: "not_sent", answered: false }], {
          teamId: "t3",
          teamName: "ทีมไฟ",
          linkedAt: null,
        }),
      ],
      1,
    );
    expect(counts).toEqual({
      students: 6,
      ready: 2,
      noDiscord: 1,
      needQuestionnaire: 2,
      needParent: 3,
      parentNotSent: 1,
      parentWaiting: 1,
      parentDeclinedOrWithdrawn: 1,
      teams: 4,
      teamsLocked: 3,
      handIns: 1,
    });
  });

  it("lists only students still waiting, with what's pending, oldest first", () => {
    const { rows } = summarizeBeforeStart(
      [
        reg("r1", [ready, { ...ready, name: "ปราง", answered: false }]),
        reg("r2", [{ ...ready, name: "ฟ้า", parent: "waiting", parentLinkLive: false, parentEmailedAt: "2026-11-29T00:00:00Z" }]),
        reg("r3", [{ ...ready, name: "ซี", parent: "not_sent", answered: false }], { linkedAt: null }),
      ],
      0,
    );
    expect(rows.map((r) => [r.name, r.steps, r.sinceLabel])).toEqual([
      ["ฟ้า", ["parent_link_expired"], "parent emailed"],
      ["ซี", ["discord", "questionnaire", "parent_not_sent"], "paid"],
      ["ปราง", ["questionnaire"], "Discord connected"],
    ]);
    expect(rows[0]).toMatchObject({ team: "ทีมดินดี", since: "2026-11-29T00:00:00Z" });
  });

  it("dates a decline or withdrawal from when the parent answered", () => {
    const { rows } = summarizeBeforeStart(
      [reg("r1", [{ ...ready, parent: "declined", parentDecidedAt: "2026-12-03T00:00:00Z" }])],
      0,
    );
    expect(rows[0]).toMatchObject({ steps: ["parent_declined"], since: "2026-12-03T00:00:00Z", sinceLabel: "declined" });
  });

  it("is empty when everyone is ready", () => {
    const { rows, counts } = summarizeBeforeStart([reg("r1", [ready])], 1);
    expect(rows).toEqual([]);
    expect(counts.teamsLocked).toBe(0);
  });
});
