import { CODE_WINDOW_MS, checkAccountCode, makeAccountCode, maskContactEmail, normalizeCode } from "../account-code";

const SECRET = "test-secret";
const TOKEN = "a".repeat(32);
const OTHER = "b".repeat(32);
const EMAIL = "mew@example.com";
const NOW = Date.UTC(2026, 10, 30, 12, 0, 0);

const code = (at = NOW, token = TOKEN, email = EMAIL) => makeAccountCode(token, email, at, SECRET);

describe("account code", () => {
  it("is six digits and the same for the same token, email and window", () => {
    expect(code()).toMatch(/^\d{6}$/);
    expect(code(NOW + 1000)).toBe(code());
    expect(makeAccountCode(TOKEN, " MEW@Example.com ", NOW, SECRET)).toBe(code());
  });

  it("works in its window and the next, then is expired, then wrong", () => {
    const c = code();
    expect(checkAccountCode(TOKEN, EMAIL, c, NOW, SECRET)).toBe("ok");
    expect(checkAccountCode(TOKEN, EMAIL, c, NOW + CODE_WINDOW_MS, SECRET)).toBe("ok");
    expect(checkAccountCode(TOKEN, EMAIL, c, NOW + 2 * CODE_WINDOW_MS, SECRET)).toBe("expired");
    expect(checkAccountCode(TOKEN, EMAIL, c, NOW + 30 * CODE_WINDOW_MS, SECRET)).toBe("wrong");
  });

  it("refuses a code made for another sign-up, another email, or another key", () => {
    expect(checkAccountCode(TOKEN, EMAIL, code(NOW, OTHER), NOW, SECRET)).toBe("wrong");
    expect(checkAccountCode(TOKEN, EMAIL, code(NOW, TOKEN, "tan@example.com"), NOW, SECRET)).toBe("wrong");
    expect(checkAccountCode(TOKEN, EMAIL, makeAccountCode(TOKEN, EMAIL, NOW, "other-key"), NOW, SECRET)).toBe("wrong");
  });

  it("says wrong for a near miss and never passes without a key", () => {
    const c = code();
    const miss = `${c.slice(0, 5)}${(Number(c[5]) + 1) % 10}`;
    expect(checkAccountCode(TOKEN, EMAIL, miss, NOW, SECRET)).toBe("wrong");
    expect(checkAccountCode(TOKEN, EMAIL, c, NOW, null)).toBe("wrong");
    expect(() => makeAccountCode(TOKEN, EMAIL, NOW, null)).toThrow();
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
