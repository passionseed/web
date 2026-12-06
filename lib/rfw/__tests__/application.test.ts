import { needsParent, rfwApplicationSchema, toRfwErrors } from "../application";
import { buildRfwPayload } from "../notify";

const VALID = {
  contestName: "  Young Makers Contest 2026 ",
  award: "ชนะเลิศ",
  winYear: "2569",
  teamSize: "3",
  proofUrl: "",
  project: "เครื่องวัดฝุ่นราคาถูกสำหรับห้องเรียน",
  business: "ขายให้โรงเรียนในจังหวัดเป็นรายเดือน",
  fullName: "Test Student",
  nickname: "",
  stage: "university",
  school: "Test University",
  email: " Student@Example.COM ",
  phone: "",
  parentName: "",
  parentPhone: "",
  parentAware: false,
  consent: true,
  source: "home",
  website: "",
};

describe("Request for Winners application", () => {
  it("accepts a complete application and cleans it", () => {
    const parsed = rfwApplicationSchema.parse(VALID);
    expect(parsed.email).toBe("student@example.com");
    expect(parsed.contestName).toBe("Young Makers Contest 2026");
    expect(parsed.teamSize).toBe(3);
    expect(parsed.proofUrl).toBeNull();
    expect(parsed.nickname).toBeNull();
    expect(parsed.phone).toBeNull();
  });

  it("asks a school student for a parent who knows", () => {
    const result = rfwApplicationSchema.safeParse({ ...VALID, stage: "m5" });
    expect(result.success).toBe(false);
    if (result.success) return;
    const errors = toRfwErrors(result.error);
    expect(errors.parentName).toBeTruthy();
    expect(errors.parentPhone).toBeTruthy();
    expect(errors.parentAware).toBeTruthy();

    const withParent = rfwApplicationSchema.safeParse({
      ...VALID,
      stage: "m5",
      parentName: "Parent",
      parentPhone: "081-234-5678",
      parentAware: true,
    });
    expect(withParent.success).toBe(true);
  });

  it("only school stages need a parent", () => {
    expect(needsParent("m1-3")).toBe(true);
    expect(needsParent("m6")).toBe(true);
    expect(needsParent("university")).toBe(false);
    expect(needsParent("")).toBe(false);
  });

  it("rejects missing consent, a bad email, a bad link and an unknown year", () => {
    const result = rfwApplicationSchema.safeParse({
      ...VALID,
      consent: false,
      email: "not-an-email",
      proofUrl: "javascript:alert(1)",
      winYear: "2500",
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    const errors = toRfwErrors(result.error);
    expect(Object.keys(errors).sort()).toEqual(["consent", "email", "proofUrl", "winYear"]);
  });

  it("keeps names and contact details out of the Discord notice", () => {
    const app = rfwApplicationSchema.parse({ ...VALID, phone: "0812345678" });
    const json = JSON.stringify(buildRfwPayload(app, false));
    expect(json).toContain("Young Makers Contest 2026");
    expect(json).not.toContain("Test Student");
    expect(json).not.toContain("student@example.com");
    expect(json).not.toContain("0812345678");
    expect(json).not.toContain("Test University");
    expect(buildRfwPayload(app, false).allowed_mentions.parse).toEqual([]);
  });
});
