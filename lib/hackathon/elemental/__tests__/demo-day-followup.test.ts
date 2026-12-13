import {
  discordProfileUrl,
  filterFollowUps,
  followUpTotals,
  gradeLabel,
  matchMemberByName,
  meanScores,
  safeHttpsUrl,
  type FollowUpStudent,
} from "@/lib/hackathon/elemental/demo-day-followup";

const student = (over: Partial<FollowUpStudent>): FollowUpStudent => ({
  id: "s",
  name: "Demo Student",
  nickname: null,
  matched: true,
  school: null,
  grade: null,
  age: null,
  province: null,
  faculty: null,
  experience: null,
  phone: null,
  discordUsername: null,
  discordUserId: null,
  contact: null,
  wantsMentoring: false,
  wantsContinue: false,
  ratingDay: null,
  ratingHackathon: null,
  nps: null,
  liked: null,
  improve: null,
  other: null,
  votedPopular: null,
  votedTalk: null,
  typedTeam: null,
  team: null,
  ...over,
});

const team = (id: string) => ({
  id,
  name: id,
  element: "air",
  members: 3,
  finalist: false,
  project: null,
  problem: null,
  videoUrl: null,
  prototypeUrl: null,
  inGallery: false,
  scores: null,
});

describe("demo day follow-up", () => {
  const students = [
    student({ id: "a", wantsMentoring: true, wantsContinue: true, team: team("t1") }),
    student({ id: "b", wantsMentoring: true, team: team("t1") }),
    student({ id: "c", wantsMentoring: true, typedTeam: "Typed team" }),
    student({ id: "d", wantsContinue: true, team: team("t2") }),
  ];

  it("filters by tick", () => {
    expect(filterFollowUps(students, "mentoring").map((s) => s.id)).toEqual(["a", "b", "c"]);
    expect(filterFollowUps(students, "continue").map((s) => s.id)).toEqual(["a", "d"]);
    expect(filterFollowUps(students, "all")).toHaveLength(4);
  });

  it("counts students and teams, a typed-in team as its own team", () => {
    expect(followUpTotals(students)).toEqual({ students: 4, mentoring: 3, keepBuilding: 2, both: 1, mentoringTeams: 2 });
  });

  it("means judge scores to one decimal, and none without judges", () => {
    expect(meanScores([])).toBeNull();
    expect(
      meanScores([
        { works: 8, evidence: 7, problem: 8, pitch: 7 },
        { works: 7, evidence: 7, problem: 8, pitch: 8 },
        { works: 8, evidence: 7, problem: 7, pitch: 7 },
      ]),
    ).toEqual({ judges: 3, works: 7.7, evidence: 7, problem: 7.7, pitch: 7.3 });
  });

  it("links only https addresses and numeric Discord ids", () => {
    expect(safeHttpsUrl("https://example.com/a")).toBe("https://example.com/a");
    for (const bad of ["http://example.com", "javascript:alert(1)", "not a url", "", null]) expect(safeHttpsUrl(bad)).toBeNull();
    expect(discordProfileUrl("123456789012345678")).toBe("https://discord.com/users/123456789012345678");
    for (const bad of ["abc", "12/../x", "", null]) expect(discordProfileUrl(bad)).toBeNull();
  });

  it("labels grades", () => {
    expect(gradeLabel("m5")).toBe("ม.5");
    expect(gradeLabel("other")).toBe("other");
    expect(gradeLabel(null)).toBeNull();
  });

  it("matches a typed name to exactly one member", () => {
    const members = [
      { full_name: "Mali Example", nickname: "Mint" },
      { full_name: "Somchai Sample", nickname: null },
      { full_name: "Mali Another", nickname: "Bee" },
    ];
    expect(matchMemberByName("mali example", members)).toBe(members[0]);
    expect(matchMemberByName("Mint", members)).toBe(members[0]);
    expect(matchMemberByName("Somchai", members)).toBe(members[1]);
    // Two members share the first name: no guess.
    expect(matchMemberByName("Mali", members)).toBeNull();
    expect(matchMemberByName("Nobody", members)).toBeNull();
    expect(matchMemberByName("", members)).toBeNull();
  });
});
