/**
 * @jest-environment node
 */
import { parentLinkToken } from "../parent-link";
import { plausibleParentToken } from "../parent-session";

const KEY = "test-key";

describe("parentLinkToken: a permalink (Big, 2026-12-06)", () => {
  it("is the same for the same member and address, whatever the case or spaces", () => {
    expect(parentLinkToken("m1", "parent@example.com", KEY)).toBe(parentLinkToken("m1", " Parent@Example.COM", KEY));
  });

  it("differs for another member, another address or another key", () => {
    const base = parentLinkToken("m1", "parent@example.com", KEY);
    expect(parentLinkToken("m2", "parent@example.com", KEY)).not.toBe(base);
    expect(parentLinkToken("m1", "other@example.com", KEY)).not.toBe(base);
    expect(parentLinkToken("m1", "parent@example.com", "another-key")).not.toBe(base);
  });

  it("has the shape the link route accepts", () => {
    expect(plausibleParentToken(parentLinkToken("m1", "parent@example.com", KEY))).toBe(true);
  });

  it("refuses to make a link without a key, member or address", () => {
    expect(() => parentLinkToken("m1", "parent@example.com", "")).toThrow();
    expect(() => parentLinkToken("", "parent@example.com", KEY)).toThrow();
    expect(() => parentLinkToken("m1", "", KEY)).toThrow();
  });
});
