import { codeDigest, codeSubject, maskContactEmail, newAccountCode, normalizeCode } from "../account-code";

const SECRET = "test-secret";
const TOKEN = "a".repeat(32);
const EMAIL = "mew@example.com";

describe("account code", () => {
  it("is six random digits", () => {
    const codes = new Set(Array.from({ length: 50 }, () => newAccountCode()));
    for (const c of codes) expect(c).toMatch(/^\d{6}$/);
    expect(codes.size).toBeGreaterThan(40);
  });

  it("is stored as keyed hashes bound to the scope and the email, never as itself", () => {
    const subject = codeSubject(TOKEN, EMAIL, SECRET);
    expect(codeSubject(TOKEN, " MEW@Example.com ", SECRET)).toBe(subject);
    expect(codeSubject("b".repeat(32), EMAIL, SECRET)).not.toBe(subject);
    expect(codeSubject(TOKEN, "tan@example.com", SECRET)).not.toBe(subject);
    expect(codeSubject(TOKEN, EMAIL, "other-key")).not.toBe(subject);
    expect(subject).not.toContain(TOKEN);
    expect(codeDigest(subject, "123456", SECRET)).not.toBe(codeDigest(subject, "123457", SECRET));
    expect(codeDigest(subject, "123456", SECRET)).not.toContain("123456");
  });

  it("takes pasted codes with spaces or a dash, nothing else", () => {
    expect(normalizeCode("123 456")).toBe("123456");
    expect(normalizeCode("123-456")).toBe("123456");
    expect(normalizeCode("12345")).toBeNull();
    expect(normalizeCode("12345a")).toBeNull();
    expect(normalizeCode(123456)).toBeNull();
  });

  it("masks the email", () => {
    expect(maskContactEmail("bunny@gmail.com")).toBe("bu•••@gmail.com");
    expect(maskContactEmail("ab@x.co")).toBe("a•••@x.co");
    expect(maskContactEmail(null)).toBeNull();
    expect(maskContactEmail("nope")).toBeNull();
  });
});
