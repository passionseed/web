import { canSeeTree, cleanEvidence, currentLevels, isMentorRole, isValidLevel, isValidStation } from "../progress";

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
