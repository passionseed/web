/** @jest-environment node */
import { QA_STAFF_PREFIX, qaStaffKey } from "../owner-qa-key";

describe("qaStaffKey", () => {
  it("is stable for one secret and org", () => {
    expect(qaStaffKey("breathe-bkk", "secret-one")).toBe(qaStaffKey("breathe-bkk", "secret-one"));
  });

  it("can't be worked out from the org without the secret", () => {
    const key = qaStaffKey("breathe-bkk", "secret-one");
    expect(key.startsWith(QA_STAFF_PREFIX)).toBe(true);
    expect(key).not.toContain("breathe");
    expect(key).toMatch(/^elemental-owners\/_qa-staff\/[A-Za-z0-9_-]{32}\.json$/);
    expect(qaStaffKey("breathe-bkk", "secret-two")).not.toBe(key);
    expect(qaStaffKey("living-river", "secret-one")).not.toBe(key);
  });

  it("uses the owner-link secret by default and refuses without one or with a bad org", () => {
    const saved = { link: process.env.ELEMENTAL_OWNER_LINK_SECRET, b2: process.env.B2_APPLICATION_KEY };
    try {
      process.env.ELEMENTAL_OWNER_LINK_SECRET = "env-secret";
      expect(qaStaffKey("breathe-bkk")).toBe(qaStaffKey("breathe-bkk", "env-secret"));
      delete process.env.ELEMENTAL_OWNER_LINK_SECRET;
      delete process.env.B2_APPLICATION_KEY;
      expect(() => qaStaffKey("breathe-bkk")).toThrow();
      expect(() => qaStaffKey("../x", "s")).toThrow();
    } finally {
      if (saved.link === undefined) delete process.env.ELEMENTAL_OWNER_LINK_SECRET;
      else process.env.ELEMENTAL_OWNER_LINK_SECRET = saved.link;
      if (saved.b2 === undefined) delete process.env.B2_APPLICATION_KEY;
      else process.env.B2_APPLICATION_KEY = saved.b2;
    }
  });
});
