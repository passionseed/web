import { CERT_TEXT, certificateCopy, certificateFilename, eventDates, isCertificateLang, teamLine } from "../certificate";
import { certificateNameEnSchema, saveFeedbackSchema } from "../feedback";

describe("the English certificate", () => {
  it("writes each award's sentence in English", () => {
    expect(certificateCopy("participation", "water", "en").body).toBe("took part and handed in a project in The Next Decade: Elemental Hackathon");
    expect(certificateCopy("first", "air", "en").body).toContain("won 1st place in");
    expect(certificateCopy("element", "fire", "en").body).toContain("won the Fire element prize in");
    expect(certificateCopy("finalist", null, "en").storyBody).toContain("reached Demo Day in");
  });

  it("keeps the Thai certificate as it was", () => {
    expect(certificateCopy("participation", "water").body).toContain("ได้ร่วมแข่งขันและส่งผลงานใน");
    expect(teamLine("น้ำใส")).toBe("ทีม น้ำใส");
    expect(certificateFilename("pdf")).toBe("elemental-certificate.pdf");
    expect(CERT_TEXT.th.signerTitle).toBeNull();
  });

  it("uses English dates, team label and file names", () => {
    expect(eventDates("en")).toMatch(/^\d+ to \d+ December 2026$/);
    expect(teamLine("Primadon", "en")).toBe("Team Primadon");
    expect(teamLine("Team Rocket", "en")).toBe("Team Rocket");
    expect(certificateFilename("story", "en")).toBe("elemental-certificate-story-en.png");
    expect(isCertificateLang("en")).toBe(true);
    expect(isCertificateLang("jp")).toBe(false);
  });

  it("takes an English name in Latin letters only", () => {
    expect(certificateNameEnSchema.parse("  Natnicha   Sample ")).toBe("Natnicha Sample");
    expect(certificateNameEnSchema.safeParse("O'Neil-Smith Jr.").success).toBe(true);
    expect(certificateNameEnSchema.safeParse("ณัฐณิชา").success).toBe(false);
    expect(certificateNameEnSchema.safeParse("N").success).toBe(false);
    expect(certificateNameEnSchema.safeParse("Nat123").success).toBe(false);
  });

  it("accepts the rename_en action", () => {
    expect(saveFeedbackSchema.safeParse({ action: "rename_en", certificateNameEn: "Natnicha Sample" }).success).toBe(true);
    expect(saveFeedbackSchema.safeParse({ action: "rename_en", certificateNameEn: "ณัฐณิชา" }).success).toBe(false);
  });
});
