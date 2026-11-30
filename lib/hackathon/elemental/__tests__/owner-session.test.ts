import { ownerEmailIndexKey, readOwnerToken, signOwnerToken } from "../owner-session";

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
