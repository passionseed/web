import { CERT_PRIZES } from "../certificate-awards";
import {
  PRIZE_CLAIM_DEADLINE,
  PRIZE_TEAMS,
  formatBangkokTh,
  prizeClaimsOpen,
  prizeGate,
  prizeTeamFor,
  toArabicDigits,
  validEmail,
  validatePrizeClaim,
} from "../airgradient-prizes";

// Made-up values only: no real student names, phones, emails or addresses.
const DELIVERY = {
  choice: "monitor",
  recipientName: "ผู้รับ ทดสอบ",
  phone: "080-000-0000",
  address: "99 ถนนทดสอบ แขวงทดสอบ\nเขตทดสอบ กรุงเทพฯ",
  postalCode: "10330",
  note: "",
};
const NOW = new Date("2026-12-15T12:00:00+07:00");
const WINNER = PRIZE_TEAMS[0].teamId;

describe("prize claim deadline", () => {
  it("stays open through Mon 21 Dec 2026 23:59 Bangkok and closes after", () => {
    expect(PRIZE_CLAIM_DEADLINE.toISOString()).toBe("2026-12-21T16:59:59.000Z");
    expect(prizeClaimsOpen(new Date("2026-12-21T23:59:00+07:00"))).toBe(true);
    expect(prizeClaimsOpen(new Date("2026-12-22T00:00:00+07:00"))).toBe(false);
  });

  it("formats the deadline in Thai, Bangkok time", () => {
    const text = formatBangkokTh(PRIZE_CLAIM_DEADLINE);
    expect(text).toContain("21");
    expect(text).toContain("ธ.ค.");
    expect(text).toContain("23:59");
  });
});

describe("PRIZE_TEAMS", () => {
  it("has 5 teams, ranks 1 to 5, 4 outdoor and 1 indoor, unique ids", () => {
    expect(PRIZE_TEAMS.map((t) => t.rank)).toEqual([1, 2, 3, 4, 5]);
    expect(PRIZE_TEAMS.filter((t) => t.monitor === "outdoor")).toHaveLength(4);
    expect(PRIZE_TEAMS.filter((t) => t.monitor === "indoor").map((t) => t.rank)).toEqual([3]);
    expect(new Set(PRIZE_TEAMS.map((t) => t.teamId)).size).toBe(5);
    for (const t of PRIZE_TEAMS) expect(t.teamId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  });

  it("agrees with the certificate list on the teams both name", () => {
    expect(CERT_PRIZES[PRIZE_TEAMS[0].teamId]).toBe("first");
    expect(CERT_PRIZES[PRIZE_TEAMS[2].teamId]).toBe("element");
  });

  it("finds a prize team by id, and nothing for others", () => {
    expect(prizeTeamFor(WINNER)?.rank).toBe(1);
    expect(prizeTeamFor("00000000-0000-0000-0000-000000000000")).toBeNull();
    expect(prizeTeamFor(null)).toBeNull();
  });
});

describe("prizeGate", () => {
  const base = { signedIn: true, paid: true, teamId: WINNER, shipped: false, now: NOW };

  it("checks sign-in, then the sign-up, then the prize, then shipping, then the deadline", () => {
    expect(prizeGate({ ...base, signedIn: false }).kind).toBe("signed_out");
    expect(prizeGate({ ...base, paid: false }).kind).toBe("not_found");
    expect(prizeGate({ ...base, teamId: null }).kind).toBe("not_found");
    expect(prizeGate({ ...base, teamId: "00000000-0000-0000-0000-000000000000" }).kind).toBe("not_winner");
    expect(prizeGate({ ...base, shipped: true }).kind).toBe("shipped");
    expect(prizeGate({ ...base, now: new Date("2026-12-22T00:00:00+07:00") }).kind).toBe("closed");
    expect(prizeGate(base).kind).toBe("open");
  });
});

describe("validatePrizeClaim", () => {
  it("needs a choice", () => {
    expect(validatePrizeClaim({})).toEqual({ ok: false, errors: { choice: expect.any(String) } });
    expect(validatePrizeClaim({ choice: "both" }).ok).toBe(false);
  });

  it("accepts a monitor answer and drops any email", () => {
    const result = validatePrizeClaim({ ...DELIVERY, email: "ignored@example.invalid" });
    expect(result).toEqual({
      ok: true,
      claim: {
        choice: "monitor",
        delivery: { recipientName: "ผู้รับ ทดสอบ", phone: "080-000-0000", address: DELIVERY.address, postalCode: "10330", note: null },
      },
    });
  });

  it("flags every missing delivery field", () => {
    const result = validatePrizeClaim({ choice: "monitor" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(Object.keys(result.errors).sort()).toEqual(["address", "phone", "postalCode", "recipientName"]);
  });

  it("checks the postal code and phone, and reads Thai numerals", () => {
    const bad = validatePrizeClaim({ ...DELIVERY, postalCode: "1033", phone: "12" });
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(Object.keys(bad.errors).sort()).toEqual(["phone", "postalCode"]);
    const thai = validatePrizeClaim({ ...DELIVERY, postalCode: "๑๐๓๓๐", phone: "๐๘๐๐๐๐๐๐๐๐" });
    expect(thai.ok && thai.claim.choice === "monitor" && thai.claim.delivery.postalCode).toBe("10330");
    expect(toArabicDigits("๐๑๒๓๔๕๖๗๘๙")).toBe("0123456789");
  });

  it("caps the note", () => {
    const result = validatePrizeClaim({ ...DELIVERY, note: "ก".repeat(301) });
    expect(result.ok).toBe(false);
  });

  it("accepts a credit answer with one email and drops the delivery fields", () => {
    expect(validatePrizeClaim({ ...DELIVERY, choice: "credit", email: " Team@Example.org " })).toEqual({
      ok: true,
      claim: { choice: "credit", email: "team@example.org" },
    });
  });

  it("rejects a bad or missing email", () => {
    expect(validatePrizeClaim({ choice: "credit" }).ok).toBe(false);
    expect(validatePrizeClaim({ choice: "credit", email: "not-an-email" }).ok).toBe(false);
    expect(validEmail("a@b.co")).toBe(true);
    expect(validEmail("a@b")).toBe(false);
    expect(validEmail("a b@c.co")).toBe(false);
  });
});
