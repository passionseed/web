import { canSeeTree, cleanEvidence, currentLevels, isMentorRole, isValidLevel, isValidStation, newestUnseen, parseSeen } from "../progress";

describe("SHIFT High progress helpers", () => {
  it("keeps the highest level per skill", () => {
    const levels = currentLevels([
      { skillId: "mom-test", level: 1 },
      { skillId: "mom-test", level: 3 },
      { skillId: "mom-test", level: 2 },
      { skillId: "root-cause", level: 1 },
    ]);
    expect(levels.get("mom-test")).toBe(3);
    expect(levels.get("root-cause")).toBe(1);
    expect(levels.has("pricing")).toBe(false);
  });

  it("checks levels against the skill's depth", () => {
    expect(isValidLevel(3, 1)).toBe(true);
    expect(isValidLevel(3, 3)).toBe(true);
    expect(isValidLevel(3, 4)).toBe(false);
    expect(isValidLevel(3, 0)).toBe(false);
    expect(isValidLevel(3, 1.5)).toBe(false);
  });

  it("cleans evidence notes", () => {
    expect(cleanEvidence("  quotes from  5 people ")).toBe("quotes from 5 people");
    expect(cleanEvidence("   ")).toBeNull();
    expect(cleanEvidence(42)).toBeNull();
    expect(cleanEvidence("x".repeat(501))).toBeNull();
  });

  it("knows mentor roles and stations", () => {
    expect(isMentorRole("admin")).toBe(true);
    expect(isMentorRole("TA")).toBe(true);
    expect(isMentorRole("student")).toBe(false);
    expect(isValidStation(1)).toBe(true);
    expect(isValidStation(12)).toBe(true);
    expect(isValidStation(13)).toBe(false);
  });

  it("lets only the owner and mentors see a private tree", () => {
    const stranger = { isOwner: false, isMentor: false };
    expect(canSeeTree("mentors", stranger)).toBe(false);
    expect(canSeeTree("mentors", { isOwner: true, isMentor: false })).toBe(true);
    expect(canSeeTree("mentors", { isOwner: false, isMentor: true })).toBe(true);
    expect(canSeeTree("link", stranger)).toBe(true);
  });
});

describe("the grant moment", () => {
  const grants = [
    { id: "a", createdAt: "2026-12-01T10:00:00Z" },
    { id: "b", createdAt: "2026-12-10T10:00:00Z" },
    { id: "c", createdAt: "2026-12-05T10:00:00Z" },
  ];

  it("shows the newest grant this device has not shown yet", () => {
    expect(newestUnseen(grants, new Set())?.id).toBe("b");
    expect(newestUnseen(grants, new Set(["b"]))?.id).toBe("c");
  });

  it("shows nothing once every grant has been seen", () => {
    expect(newestUnseen(grants, new Set(["a", "b", "c"]))).toBeNull();
    expect(newestUnseen([], new Set())).toBeNull();
  });

  it("reads the seen list safely", () => {
    expect([...parseSeen('["a","b"]')]).toEqual(["a", "b"]);
    expect([...parseSeen(null)]).toEqual([]);
    expect([...parseSeen("not json")]).toEqual([]);
    expect([...parseSeen('{"a":1}')]).toEqual([]);
    expect([...parseSeen('["a",3]')]).toEqual(["a"]);
  });
});
