import { CRITERIA } from "../guidebook";
import {
  JUDGE_TEAM_KEYS,
  JUDGE_WORK_KEYS,
  SCORE_FIELDS,
  checkScoreInput,
  finalistsOnly,
  parseJudgeKey,
  rankByMean,
  scoresCsv,
  summarizeScores,
  teamResult,
  toJudgeTeam,
  weightedTotal,
  type ScoreRow,
} from "../final-score";

const TEAM = "11111111-1111-4111-8111-111111111111";
const all = (n: number) => ({ works: n, evidence: n, problem: n, pitch: n });

describe("the formula", () => {
  it("uses the guidebook's four criteria in order", () => {
    expect(CRITERIA.map((c) => c.points)).toEqual([35, 30, 25, 10]);
    expect(SCORE_FIELDS).toHaveLength(CRITERIA.length);
  });

  it("weights each score out of 10 by its points, out of 100", () => {
    expect(weightedTotal(all(10))).toBe(100);
    expect(weightedTotal(all(1))).toBe(10);
    expect(weightedTotal({ works: 10, evidence: 8, problem: 6, pitch: 4 })).toBe(35 + 24 + 15 + 4);
  });

  it("averages judges and reports count and spread", () => {
    expect(teamResult([78, 62, 70])).toEqual({ count: 3, mean: 70, spread: 16, min: 62, max: 78 });
    expect(teamResult([])).toEqual({ count: 0, mean: null, spread: null, min: null, max: null });
  });

  it("shows equal means as ties, with no tie-break", () => {
    const rows = [
      { label: "B", result: teamResult([80]) },
      { label: "A", result: teamResult([80]) },
      { label: "C", result: teamResult([90]) },
      { label: "D", result: teamResult([]) },
    ];
    const ranked = rankByMean(rows);
    expect(ranked.map((r) => [r.label, r.rank, r.tied])).toEqual([
      ["C", 1, false],
      ["A", 2, true],
      ["B", 2, true],
      ["D", null, false],
    ]);
  });
});

describe("checkScoreInput", () => {
  it("needs all four scores, whole numbers 1 to 10", () => {
    expect(checkScoreInput({ teamId: TEAM, scores: all(3) }).ok).toBe(true);
    expect(checkScoreInput({ teamId: TEAM, scores: { ...all(3), pitch: 10 } }).ok).toBe(true);
    expect(checkScoreInput({ teamId: TEAM, scores: { ...all(3), pitch: 11 } }).ok).toBe(false);
    expect(checkScoreInput({ teamId: TEAM, scores: { ...all(3), pitch: 2.5 } }).ok).toBe(false);
    expect(checkScoreInput({ teamId: TEAM, scores: { works: 3 } }).ok).toBe(false);
    expect(checkScoreInput({ teamId: "nope", scores: all(3) }).ok).toBe(false);
  });

  it("drops extra fields, including a judge the browser tries to set", () => {
    const check = checkScoreInput({ teamId: TEAM, scores: { ...all(4), extra: 9 }, comment: "  ดี  ", judge: "org:someone-else" });
    expect(check).toEqual({ ok: true, value: { teamId: TEAM, scores: all(4), comment: "ดี" } });
  });

  it("accepts only org slugs and staff ids as judges", () => {
    expect(parseJudgeKey("org:green-lab")).toBe("org:green-lab");
    expect(parseJudgeKey("staff:00000000-0000-4000-8000-000000000001")).toBeTruthy();
    expect(parseJudgeKey("Khun Somchai")).toBeNull();
  });
});

describe("judge payload privacy (consent: judges see only the submitted work)", () => {
  // Every member-ish field a careless loader could pass along.
  const MEMBER_FIELDS = {
    members: [{ name: "สมชาย ใจดี", email: "kid@example.com", phone: "0812345678", school: "โรงเรียนตัวอย่าง", age: 16, discordName: "kid#1" }],
    memberNames: ["สมชาย ใจดี"],
    contactEmail: "kid@example.com",
    school: "โรงเรียนตัวอย่าง",
    discordUserId: "800000000000000001",
    staffNote: "STAFF-NOTE-SECRET",
    memo: "MEMO-SECRET",
    voiceMinutes: 321,
    islandRank: 2,
    projectNameIsland: "ISLAND-PROJECT-NAME",
  };

  const source = {
    id: TEAM,
    label: "ทีมปริศนา 7KQ2",
    element: "water" as const,
    handin: { projectName: "Fish Guard", videoUrl: "https://youtu.be/x", description: "แอปช่วยร้านปลา", prototypeUrl: "javascript:alert(1)", ...MEMBER_FIELDS },
    botClipUrl: null,
    ...MEMBER_FIELDS,
  };

  it("holds only the allowed keys", () => {
    const team = toJudgeTeam(source, { scores: all(3), comment: null, updatedAt: "2026-12-11T03:00:00Z" });
    expect(Object.keys(team).sort()).toEqual([...JUDGE_TEAM_KEYS].sort());
    expect(Object.keys(team.work).sort()).toEqual([...JUDGE_WORK_KEYS].sort());
    expect(Object.keys(team.mine!.scores).sort()).toEqual([...SCORE_FIELDS].sort());
  });

  it("contains no member field or value", () => {
    const json = JSON.stringify(toJudgeTeam(source, null));
    for (const key of Object.keys(MEMBER_FIELDS)) expect(json).not.toContain(`"${key}"`);
    for (const value of ["สมชาย", "kid@example.com", "0812345678", "โรงเรียนตัวอย่าง", "800000000000000001", "STAFF-NOTE-SECRET", "MEMO-SECRET", "ISLAND-PROJECT-NAME", "kid#1"]) {
      expect(json).not.toContain(value);
    }
    expect(json).not.toMatch(/"(name|email|phone|school|age|discord\w*|note|memo|voice\w*|rank)"/i);
  });

  it("drops links that are not http(s)", () => {
    expect(toJudgeTeam(source, null).work.prototypeUrl).toBeNull();
    expect(toJudgeTeam({ ...source, handin: null, botClipUrl: "https://drive.google.com/x" }, null).work.clipUrl).toBe("https://drive.google.com/x");
  });
});

describe("finalists only (Big, 2026-12-09)", () => {
  const team = (id: string, finalist: boolean, handedIn: boolean) => ({ id, finalist, handedIn });

  it("keeps only the teams staff marked, with or without a hand-in", () => {
    const out = finalistsOnly([team("a", true, true), team("b", false, true), team("c", true, false), team("d", false, false)]);
    expect(out.map((t) => t.id)).toEqual(["a", "c"]);
  });

  it("gives judges an empty list, not every team, while none is marked", () => {
    expect(finalistsOnly([team("a", false, true), team("b", false, true)])).toEqual([]);
  });

  it("keeps the judge payload to the submitted work for a finalist without a hand-in", () => {
    const source = { id: TEAM, label: "ทีมปริศนา 1111", element: "water" as const, handin: null, botClipUrl: null, finalist: true, handedIn: false, members: ["x"] };
    const out = toJudgeTeam(finalistsOnly([source])[0], null);
    expect(Object.keys(out).sort()).toEqual([...JUDGE_TEAM_KEYS].sort());
    expect(out.work).toEqual({ title: null, clipUrl: null, description: null, prototypeUrl: null });
    expect(JSON.stringify(out)).not.toMatch(/finalist|handedIn|members/);
  });
});

describe("staff summary", () => {
  const row = (teamId: string, judge: string, n: number, enteredBy: string | null = null): ScoreRow => ({ teamId, judge, scores: all(n), comment: null, enteredBy, updatedAt: "2026-12-11T03:00:00Z" });
  const teams = [
    { id: "a", label: "A", title: null, element: "water" as const, handedIn: true, finalist: false },
    { id: "b", label: "B", title: null, element: "water" as const, handedIn: true, finalist: false },
    { id: "c", label: "C", title: null, element: "fire" as const, handedIn: true, finalist: false },
  ];

  it("flags teams with fewer judges than the most in their element, and marks staff entries", () => {
    const out = summarizeScores(teams, [row("a", "org:x", 5), row("a", "org:y", 4, "staff-uid"), row("b", "org:x", 3), row("c", "org:z", 2)]);
    const by = Object.fromEntries(out.map((t) => [t.id, t]));
    expect(by.a.result.count).toBe(2);
    expect(by.a.short).toBe(false);
    expect(by.b.short).toBe(true);
    expect(by.c.short).toBe(false);
    expect(by.a.judges.find((j) => j.judge === "org:y")?.enteredByStaff).toBe(true);
    expect(out.map((t) => t.id)).toEqual(["a", "b", "c"]);
  });

  it("uses the expected count staff set", () => {
    expect(summarizeScores(teams, [row("a", "org:x", 5)], 3).every((t) => t.short)).toBe(true);
  });

  it("exports team, element, mean, judges and defuses spreadsheet formulas", () => {
    const csv = scoresCsv([{ label: "=HYPERLINK(1)", element: "water", result: teamResult([70, 80]) }]);
    expect(csv).toBe("team,element,mean,judges,rank,tied\n'=HYPERLINK(1),water,75,2,,\n");
    expect(scoresCsv([{ label: "A", element: "fire", result: teamResult([80]), rank: 1, tied: true }])).toContain("A,fire,80,1,1,yes");
  });
});
