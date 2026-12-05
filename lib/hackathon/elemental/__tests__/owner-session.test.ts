import {
  ownerEmailIndexKey,
  readEmailChangeToken,
  readOwnerToken,
  readRegisterToken,
  signEmailChangeToken,
  signOwnerToken,
  signRegisterToken,
} from "../owner-session";

const KEY = "test-secret";
const who = { org: "breathe-bkk", element: "air" as const };
const NOW = 1_800_000_000_000;

describe("owner login tokens", () => {
  it("reads back who a token is for until it expires", () => {
    const token = signOwnerToken("session", who, NOW + 1000, KEY);
    expect(readOwnerToken("session", token, NOW, KEY)).toEqual(who);
    expect(readOwnerToken("session", token, NOW + 1000, KEY)).toBeNull();
  });

  it("works for a link with no element", () => {
    const token = signOwnerToken("login", { org: "mekong-school", element: null }, NOW + 1000, KEY);
    expect(readOwnerToken("login", token, NOW, KEY)).toEqual({ org: "mekong-school", element: null });
  });

  it("rejects a login token used as a session, a changed org, another key, or junk", () => {
    const token = signOwnerToken("login", who, NOW + 1000, KEY);
    expect(readOwnerToken("session", token, NOW, KEY)).toBeNull();
    expect(readOwnerToken("login", token.replace("breathe-bkk", "other-org"), NOW, KEY)).toBeNull();
    expect(readOwnerToken("login", token.replace(/\.\d+\./, `.${NOW + 999_999}.`), NOW, KEY)).toBeNull();
    expect(readOwnerToken("login", token, NOW, "another-key")).toBeNull();
    expect(readOwnerToken("login", "a.b.c", NOW, KEY)).toBeNull();
    expect(readOwnerToken("login", undefined, NOW, KEY)).toBeNull();
  });

  it("keeps the email out of the index key, and the key unguessable without the secret", () => {
    const key = ownerEmailIndexKey("owner@example.org", KEY);
    expect(key).toMatch(/^elemental-owners\/_emails\/[0-9a-f]{32}\.json$/);
    expect(key).not.toContain("example");
    expect(ownerEmailIndexKey("owner@example.org", "another-key")).not.toBe(key);
  });
});

describe("registration tokens", () => {
  const id = "0123456789abcdef0123456789abcdef";
  const now = 1_700_000_000_000;

  it("round-trips the pending id until it expires", () => {
    const token = signRegisterToken(id, now + 1000, "k");
    expect(readRegisterToken(token, now, "k")).toBe(id);
    expect(readRegisterToken(token, now + 1000, "k")).toBeNull();
  });

  it("refuses a wrong key, a tampered id and a login token", () => {
    const token = signRegisterToken(id, now + 1000, "k");
    expect(readRegisterToken(token, now, "other")).toBeNull();
    expect(readRegisterToken(token.replace(/^0/, "1"), now, "k")).toBeNull();
    const login = signOwnerToken("login", { org: "zz-test", element: null }, now + 1000, "k");
    expect(readRegisterToken(login, now, "k")).toBeNull();
    expect(() => signRegisterToken("../x", now, "k")).toThrow();
  });
});

describe("email change tokens", () => {
  const id = "0123456789abcdef0123456789abcdef";
  const now = 1_700_000_000_000;

  it("round-trips the change id until it expires", () => {
    const token = signEmailChangeToken(id, now + 1000, "k");
    expect(readEmailChangeToken(token, now, "k")).toBe(id);
    expect(readEmailChangeToken(token, now + 1000, "k")).toBeNull();
  });

  it("is never a registration link, and a registration link is never one", () => {
    expect(readRegisterToken(signEmailChangeToken(id, now + 1000, "k"), now, "k")).toBeNull();
    expect(readEmailChangeToken(signRegisterToken(id, now + 1000, "k"), now, "k")).toBeNull();
    expect(readEmailChangeToken(signEmailChangeToken(id, now + 1000, "k"), now, "other")).toBeNull();
    expect(() => signEmailChangeToken("../x", now, "k")).toThrow();
  });
});
