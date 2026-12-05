import { gradeFromSignup, orientationAnswersSchema, THAI_PROVINCES } from "../orientation-form";

const valid = {
  teamName: " ทีมน้ำใส ",
  fullName: "ใจดี ตัวอย่าง",
  experience: 10,
  onsite: "yes",
  province: "เชียงใหม่",
  grade: "m1",
  faculty: "วิศวกรรมศาสตร์",
  workshopWish: "  ",
  teamFormed: "self_plus_event",
  discordJoined: "yes",
  lineOpenchatJoined: "no",
};

describe("orientation form", () => {
  it("lists Thailand's 77 provinces once each", () => {
    expect(THAI_PROVINCES).toHaveLength(77);
    expect(new Set(THAI_PROVINCES).size).toBe(77);
  });

  it("trims answers and turns an empty optional wish into null", () => {
    const parsed = orientationAnswersSchema.parse(valid);
    expect(parsed.teamName).toBe("ทีมน้ำใส");
    expect(parsed.workshopWish).toBeNull();
  });

  it("rejects an experience outside 0 to 10, an unknown province or choice, and empty required text", () => {
    expect(orientationAnswersSchema.safeParse({ ...valid, experience: 11 }).success).toBe(false);
    expect(orientationAnswersSchema.safeParse({ ...valid, experience: 2.5 }).success).toBe(false);
    expect(orientationAnswersSchema.safeParse({ ...valid, province: "Bangkok" }).success).toBe(false);
    expect(orientationAnswersSchema.safeParse({ ...valid, teamFormed: "other" }).success).toBe(false);
    expect(orientationAnswersSchema.safeParse({ ...valid, faculty: "   " }).success).toBe(false);
  });

  it("requires the Discord and LINE OpenChat answers, yes or no only", () => {
    const { discordJoined: _d, ...noDiscord } = valid;
    const { lineOpenchatJoined: _l, ...noLine } = valid;
    expect(orientationAnswersSchema.safeParse(noDiscord).success).toBe(false);
    expect(orientationAnswersSchema.safeParse(noLine).success).toBe(false);
    expect(orientationAnswersSchema.safeParse({ ...valid, discordJoined: "maybe" }).success).toBe(false);
    expect(orientationAnswersSchema.parse(valid).lineOpenchatJoined).toBe("no");
  });

  it("fills the grade from a sign-up only when it is ม.1 to ม.6", () => {
    expect(gradeFromSignup("m4")).toBe("m4");
    expect(gradeFromSignup("other")).toBeUndefined();
    expect(gradeFromSignup(null)).toBeUndefined();
  });
});
