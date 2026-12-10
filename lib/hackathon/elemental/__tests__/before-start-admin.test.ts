import {
  summarizeBeforeStart,
  type BeforeStartAdminMember,
  type BeforeStartAdminReg,
} from "@/lib/hackathon/elemental/before-start-admin";

const ready: BeforeStartAdminMember = {
  id: "m-ready",
  name: "ต้น",
  parent: "agreed",
  parentLinkLive: true,
  parentEmailedAt: "2026-12-01T03:00:00Z",
  parentDecidedAt: null,
  answered: true,
  offline: null,
};

function reg(id: string, members: BeforeStartAdminMember[], extra: Partial<BeforeStartAdminReg> = {}): BeforeStartAdminReg {
  return {
    id,
    teamId: "t1",
    teamName: "ทีมดินดี",
    paidAt: "2026-11-30T01:00:00Z",
    linkedAt: "2026-11-30T02:00:00Z",
    // Each test row stands for one-person sign-ups unless it says otherwise.
    solo: true,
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
      parentOffline: 0,
      noCertificate: 3,
      teams: 4,
      // t1 (questionnaire), t2 (a parent withdrew) and t3 (questionnaire). A parent who hasn't answered locks nobody.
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

  it("offers the LINE or paper override only while the parent hasn't answered", () => {
    const { rows } = summarizeBeforeStart(
      [
        reg("r1", [
          { ...ready, id: "m1", name: "ฟ้า", parent: "waiting" },
          { ...ready, id: "m2", name: "ซี", parent: "not_sent" },
          { ...ready, id: "m3", name: "เอ", parent: "declined", parentDecidedAt: "2026-12-03T00:00:00Z" },
          { ...ready, id: "m4", name: "บี", parent: "withdrawn", parentDecidedAt: "2026-12-03T00:00:00Z" },
          { ...ready, id: "m5", name: "ปราง", answered: false },
        ]),
      ],
      0,
    );
    expect(Object.fromEntries(rows.map((r) => [r.memberId, r.canMarkOffline]))).toEqual({
      m1: true,
      m2: true,
      m3: false,
      m4: false,
      m5: false,
    });
  });

  it("counts a LINE or paper sign-off as done and lists it for staff to check", () => {
    const record = { at: "2026-12-02T05:00:00Z", via: "line" as const, note: "แม่ยืนยันในไลน์", by: "Big" };
    const { counts, rows, offline } = summarizeBeforeStart(
      [
        reg("r1", [
          { ...ready, id: "m1", name: "ฟ้า", parent: "agreed_offline", offline: record },
          { ...ready, id: "m2", name: "ซี", parent: "agreed_offline", answered: false, offline: { ...record, at: "2026-12-01T00:00:00Z" } },
        ]),
      ],
      0,
    );
    expect(counts).toMatchObject({ ready: 1, needParent: 0, needQuestionnaire: 1, parentOffline: 2 });
    // Still waiting on the questionnaire, not on the parent.
    expect(rows.map((r) => [r.name, r.steps, r.canMarkOffline])).toEqual([["ซี", ["questionnaire"], false]]);
    expect(offline.map((o) => [o.memberId, o.via, o.note, o.by])).toEqual([
      ["m1", "line", "แม่ยืนยันในไลน์", "Big"],
      ["m2", "line", "แม่ยืนยันในไลน์", "Big"],
    ]);
  });

  it("is empty when everyone is ready", () => {
    const { rows, counts } = summarizeBeforeStart([reg("r1", [ready])], 1);
    expect(rows).toEqual([]);
    expect(counts.teamsLocked).toBe(0);
  });
});

describe("a group sign-up (security review of #451)", () => {
  it("owes no questionnaire: only the parent step holds it up", () => {
    const { counts, rows } = summarizeBeforeStart(
      [
        reg("g1", [
          { ...ready, id: "g-a", name: "มิว", answered: false },
          { ...ready, id: "g-b", name: "ต้น", answered: false, parent: "waiting" },
        ], { solo: false }),
      ],
      0,
    );
    expect(counts.needQuestionnaire).toBe(0);
    expect(counts.ready).toBe(1);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ memberId: "g-b", steps: ["parent_waiting"], canMarkOffline: true });
  });

  it("still asks a one-person sign-up for the questionnaire", () => {
    const { counts, rows } = summarizeBeforeStart([reg("s1", [{ ...ready, answered: false }])], 0);
    expect(counts.needQuestionnaire).toBe(1);
    expect(rows[0].steps).toEqual(["questionnaire"]);
  });

  it("a parent who hasn't answered doesn't lock the team, but marks no certificate (Angpao, 2026-12-10)", () => {
    const { counts, rows } = summarizeBeforeStart(
      [
        reg("r1", [{ ...ready, name: "ฟ้า", parent: "waiting" }, { ...ready, name: "ซี", parent: "not_sent" }]),
        reg("r2", [{ ...ready, name: "เอ", parent: "declined", parentDecidedAt: "2026-12-03T00:00:00Z" }], { teamId: "t2", teamName: "ทีมน้ำใส" }),
      ],
      0,
    );
    expect(counts).toMatchObject({ teams: 2, teamsLocked: 1, noCertificate: 3 });
    expect(Object.fromEntries(rows.map((r) => [r.name, [r.noCertificate, r.blocksHandIn]]))).toEqual({
      ฟ้า: [true, false],
      ซี: [true, false],
      เอ: [true, true],
    });
  });
});
