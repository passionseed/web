import {
  analyzeParticipants,
  heardGroup,
  keyFindings,
  linkGroup,
  median,
  readChannels,
  schoolKey,
  wilson,
  type ParticipantRow,
  type RateRow,
} from "../participants";

const NOW = new Date("2026-11-30T05:00:00Z"); // 12:00 Bangkok, Mon 30 Nov

const row = (patch: Partial<ParticipantRow> = {}): ParticipantRow => ({
  status: "paid",
  source: null,
  heardFrom: null,
  createdAt: "2026-11-29T05:00:00Z",
  paidAt: "2026-11-29T05:02:00Z",
  teamId: null,
  wantsTeamMatching: false,
  buddyPass: false,
  returning: false,
  members: [{ age: 16, grade: "m5", school: "โรงเรียนสตรีวิทยา" }],
  ...patch,
});

const run = (rows: ParticipantRow[]) => analyzeParticipants(rows, { now: NOW, closesOn: "2026-12-04" });

describe("wilson", () => {
  it("matches the textbook interval for 7 of 10", () => {
    const w = wilson(7, 10);
    expect(w.rate).toBeCloseTo(0.7);
    expect(w.lo).toBeCloseTo(0.3968, 3);
    expect(w.hi).toBeCloseTo(0.8922, 3);
  });

  it("stays inside 0 to 1 at the edges and handles no data", () => {
    expect(wilson(0, 5).lo).toBe(0);
    expect(wilson(5, 5).hi).toBeLessThanOrEqual(1);
    expect(wilson(0, 0)).toEqual({ rate: 0, lo: 0, hi: 0 });
  });
});

describe("median", () => {
  it("handles odd, even and empty lists", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe("grouping", () => {
  it("folds poster variants and Instagram links, and names the untracked group", () => {
    expect(linkGroup("poster-8")).toBe("Poster");
    expect(linkGroup(" Poster ")).toBe("Poster");
    expect(linkGroup("igbio")).toBe("Instagram");
    expect(linkGroup("team")).toBe("Team invite link");
    expect(linkGroup(null)).toBe("No tracked link");
    expect(linkGroup("school-abc")).toBe("school-abc");
  });

  it("labels heard-from answers and the people asked before the question existed", () => {
    expect(heardGroup("camp_hub")).toBe("Camp Hub");
    expect(heardGroup(null)).toBe("Not asked yet");
    expect(heardGroup("something_new")).toBe("Other");
  });

  it("treats common spellings of one school as the same school", () => {
    const k = schoolKey("โรงเรียนสตรีวิทยา");
    expect(schoolKey("รร.สตรีวิทยา")).toBe(k);
    expect(schoolKey(" สตรี วิทยา ")).toBe(k);
    expect(schoolKey("Triam Udom")).toBe(schoolKey("triamudom"));
  });
});

describe("readChannels", () => {
  const r = (label: string, paid: number, n: number): RateRow => ({ label, n, paid, ...wilson(paid, n), small: n < 10 });

  it("says nothing with fewer than two channels big enough to compare", () => {
    expect(readChannels([r("A", 5, 20), r("B", 1, 3)])).toBeNull();
  });

  it("calls a gap real only when the 95% ranges don't overlap", () => {
    expect(readChannels([r("Team", 45, 50), r("Poster", 10, 50)])).toMatch(/bigger than chance/);
    expect(readChannels([r("Team", 37, 49), r("Poster", 18, 38)])).toMatch(/could still be chance/);
  });
});

describe("analyzeParticipants", () => {
  it("leaves cancelled sign-ups out of every count", () => {
    const a = run([row(), row({ status: "cancelled" })]);
    expect(a.signups).toBe(1);
    expect(a.people).toBe(1);
    expect(a.links.reduce((n, l) => n + l.n, 0)).toBe(1);
  });

  it("counts people and paid people, and the paid rate per sign-up", () => {
    const two = [
      { age: 16, grade: "m5", school: "A" },
      { age: 17, grade: "m6", school: "A" },
    ];
    const a = run([row({ members: two }), row({ status: "pending", paidAt: null })]);
    expect(a.people).toBe(3);
    expect(a.paidPeople).toBe(2);
    expect(a.paidRate.rate).toBeCloseTo(0.5);
  });

  it("puts sign-ups on the Bangkok day and 3-hour block they happened", () => {
    // 2026-11-29T17:30Z is Mon 30 Nov 00:30 in Bangkok.
    const a = run([row({ createdAt: "2026-11-29T17:30:00Z", paidAt: null, status: "pending" })]);
    expect(a.daily.at(-1)).toEqual({ date: "2026-11-30", paid: 0, unpaid: 1 });
    expect(a.heat[0][0]).toBe(1);
    expect(a.busiest).toEqual({ weekday: "Mon", block: "00–03", n: 1 });
  });

  it("fills days with no sign-ups so the daily chart has no gaps", () => {
    const a = run([row({ createdAt: "2026-11-27T05:00:00Z" })]);
    expect(a.daily.map((d) => d.date)).toEqual(["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30"]);
  });

  it("buckets time to pay and how long unpaid sign-ups have waited", () => {
    const a = run([
      row({ paidAt: "2026-11-29T05:01:00Z" }),
      row({ paidAt: "2026-11-29T07:00:00Z" }),
      row({ status: "pending", paidAt: null, createdAt: "2026-11-26T05:00:00Z" }),
    ]);
    expect(a.timeToPay.find((b) => b.label === "Under 5 min")?.n).toBe(1);
    expect(a.timeToPay.find((b) => b.label === "1–6 hours")?.n).toBe(1);
    expect(a.unpaidAge.find((b) => b.label === "Over 3 days")?.n).toBe(1);
    expect(a.medianMinutesToPay).toBeCloseTo(60.5);
    expect(a.paidWithinHourShare).toBeCloseTo(0.5);
  });

  it("merges school spellings and keeps the spelling most people used", () => {
    const a = run([
      row({ members: [{ age: 16, grade: "m5", school: "โรงเรียนสตรีวิทยา" }] }),
      row({ members: [{ age: 16, grade: "m5", school: "โรงเรียนสตรีวิทยา" }] }),
      row({ members: [{ age: 16, grade: "m5", school: "รร.สตรีวิทยา" }] }),
      row({ members: [{ age: 16, grade: "m5", school: "Other School" }] }),
    ]);
    expect(a.schools).toBe(2);
    expect(a.topSchools[0]).toMatchObject({ name: "โรงเรียนสตรีวิทยา", people: 3, signups: 3 });
    expect(a.clusterSchools).toBe(1);
    expect(a.singlePersonSchools).toBe(1);
  });

  it("measures team sizes in people and counts people with no team", () => {
    const a = run([row({ teamId: "t1" }), row({ teamId: "t1" }), row({ teamId: "t2" }), row()]);
    expect(a.teams).toBe(2);
    expect(a.teamSizes.find((t) => t.label === "2")?.n).toBe(1);
    expect(a.teamSizes.find((t) => t.label === "1")?.n).toBe(1);
    expect(a.soloNoTeam).toBe(1);
  });

  it("projects paid people from the last 7 days to the day sign-up closes", () => {
    // 7 paid in the last week: 1 a day. Today (30 Nov) to 4 Dec is 5 days left.
    const rows = Array.from({ length: 7 }, () => row());
    const a = run(rows);
    expect(a.runRate).toEqual({ perDay: 1, daysLeft: 5, projectedPaid: 12 });
  });

  it("counts returning people from The Next Decade", () => {
    expect(run([row({ returning: true }), row()]).returningPeople).toBe(1);
  });
});

describe("keyFindings", () => {
  it("leads with the pace against the target, and names lone-person teams", () => {
    const rows = [row({ teamId: "t1" }), row({ teamId: "t2" }), row({ teamId: "t2" })];
    const f = keyFindings(run(rows), 350);
    expect(f[0]).toMatch(/of 350 paid/);
    expect(f.some((s) => /1 of 2 teams have just one person/.test(s))).toBe(true);
  });

  it("says the target is passed when the pace beats it", () => {
    const f = keyFindings(run([row()]), 1);
    expect(f[0]).toMatch(/we pass 1 paid/);
  });
});
