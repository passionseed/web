/**
 * Team notes page rules (HAC-116): who sees which view, the onsite average,
 * and input checks.
 */
import {
  cleanNoteBody,
  decideTeamNotesRole,
  isTeamId,
  isTeamVisible,
  NOTE_MAX,
  onsiteSummary,
  parseNoteKind,
  parseOnsiteScore,
  QUICK_SCALE,
  stepForScore,
  unreadCount,
  staffDisplayName,
  TEAM_NOTES_COPY,
} from "../team-notes";

describe("decideTeamNotesRole", () => {
  const base = { signedIn: true, teamExists: true, staff: false, member: false };

  it("gives staff the staff view", () => {
    expect(decideTeamNotesRole({ ...base, staff: true })).toBe("staff");
  });

  it("gives a student on this team the read-only team view", () => {
    expect(decideTeamNotesRole({ ...base, member: true })).toBe("team");
  });

  it("refuses a student of another team", () => {
    expect(decideTeamNotesRole(base)).toBeNull();
  });

  it("refuses anyone signed out, even staff or a member", () => {
    expect(decideTeamNotesRole({ ...base, signedIn: false, staff: true, member: true })).toBeNull();
  });

  it("refuses everyone when the team doesn't exist", () => {
    expect(decideTeamNotesRole({ ...base, teamExists: false, staff: true })).toBeNull();
  });

  it("prefers the staff view when both are true", () => {
    expect(decideTeamNotesRole({ ...base, staff: true, member: true })).toBe("staff");
  });
});

describe("onsiteSummary", () => {
  it("has no average when nobody set one", () => {
    expect(onsiteSummary([])).toEqual({ average: null, count: 0 });
  });

  it("averages every staff member's value and rounds to a whole percent", () => {
    expect(onsiteSummary([80, 50, 65])).toEqual({ average: 65, count: 3 });
    expect(onsiteSummary([33, 34])).toEqual({ average: 34, count: 2 });
    expect(onsiteSummary([0, 100, 100])).toEqual({ average: 67, count: 3 });
  });

  it("ignores values outside 0 to 100", () => {
    expect(onsiteSummary([50, 120, -5, Number.NaN])).toEqual({ average: 50, count: 1 });
  });
});

describe("parseOnsiteScore", () => {
  it("takes whole numbers from 0 to 100", () => {
    expect(parseOnsiteScore("0")).toBe(0);
    expect(parseOnsiteScore(" 75 ")).toBe(75);
    expect(parseOnsiteScore("100")).toBe(100);
    expect(parseOnsiteScore(40)).toBe(40);
  });

  it("refuses anything else", () => {
    for (const bad of ["101", "-1", "50.5", "", "abc", null, undefined, {}]) {
      expect(parseOnsiteScore(bad)).toBeNull();
    }
  });
});

describe("cleanNoteBody", () => {
  it("trims and keeps line breaks", () => {
    expect(cleanNoteBody("  ดีมาก\r\nลองต่อ  ")).toBe("ดีมาก\nลองต่อ");
  });

  it("refuses empty, too long or non-text", () => {
    expect(cleanNoteBody("   ")).toBeNull();
    expect(cleanNoteBody("ก".repeat(NOTE_MAX + 1))).toBeNull();
    expect(cleanNoteBody(null)).toBeNull();
    expect(cleanNoteBody("ก".repeat(NOTE_MAX))).toHaveLength(NOTE_MAX);
  });
});

describe("staffDisplayName", () => {
  it("uses the Discord global name first, never the email", () => {
    expect(staffDisplayName({ user_metadata: { custom_claims: { global_name: "พี่บิ๊ก" }, full_name: "Big F", email: "x@y.z" } })).toBe("พี่บิ๊ก");
    expect(staffDisplayName({ user_metadata: { full_name: "Big F" } })).toBe("Big F");
  });

  it("falls back to a generic name", () => {
    expect(staffDisplayName({ user_metadata: {} })).toBe(TEAM_NOTES_COPY.staffFallbackName);
  });
});

describe("isTeamId", () => {
  it("accepts a uuid only", () => {
    expect(isTeamId("6f1c2a9e-0b8d-4f5e-9a7c-1d2e3f4a5b6c")).toBe(true);
    expect(isTeamId("not-a-team")).toBe(false);
    expect(isTeamId("6f1c2a9e-0b8d-4f5e-9a7c-1d2e3f4a5b6c,id.neq.x")).toBe(false);
  });
});

describe("copy", () => {
  it("has no em dashes in user-facing text", () => {
    const text = Object.values(TEAM_NOTES_COPY)
      .map((v) => (typeof v === "function" ? (v as (...a: number[]) => string)(1, 2) : v))
      .join("\n");
    expect(text).not.toMatch(/—/);
  });
});

describe("note kinds (HAC-118)", () => {
  it("accepts exactly memo or team, nothing else", () => {
    expect(parseNoteKind("memo")).toBe("memo");
    expect(parseNoteKind("team")).toBe("team");
    for (const bad of [null, undefined, "", "Team", "public", 1, ["team"]]) expect(parseNoteKind(bad)).toBeNull();
  });

  it("only a note whose kind is exactly team is team-visible", () => {
    expect(isTeamVisible({ kind: "team" })).toBe(true);
    for (const kind of ["memo", "TEAM", "", null, undefined]) expect(isTeamVisible({ kind })).toBe(false);
    expect(isTeamVisible({})).toBe(false);
  });
});

describe("quick scale", () => {
  it("has five steps stored as 0-100 scores", () => {
    expect(QUICK_SCALE.map((s) => s.score)).toEqual([10, 30, 50, 70, 90]);
    for (const s of QUICK_SCALE) expect(parseOnsiteScore(s.score)).toBe(s.score);
  });

  it("each step's score maps back to the same step", () => {
    for (const s of QUICK_SCALE) expect(stepForScore(s.score)).toBe(s.step);
  });

  it("puts any v1 score in a band", () => {
    expect(stepForScore(0)).toBe(1);
    expect(stepForScore(20)).toBe(1);
    expect(stepForScore(21)).toBe(2);
    expect(stepForScore(65)).toBe(4);
    expect(stepForScore(100)).toBe(5);
    expect(stepForScore(null)).toBeNull();
    expect(stepForScore(101)).toBeNull();
  });
});

describe("unreadCount", () => {
  const times = ["2026-12-07T10:00:00Z", "2026-12-07T09:00:00Z"];
  it("counts notes newer than the last read", () => {
    expect(unreadCount(times, "2026-12-07T09:30:00Z")).toBe(1);
    expect(unreadCount(times, "2026-12-07T11:00:00Z")).toBe(0);
  });
  it("counts everything for someone who never opened the page", () => {
    expect(unreadCount(times, null)).toBe(2);
  });
});
