/** @jest-environment node */

import {
  DD_PARENT_COOKIE,
  DD_PARENT_PAGE_PATH,
  ddParentCookieOptions,
  ddParentFormId,
  ddParentFormMatches,
  ddParentTokenFrom,
} from "../demo-day-parent-session";

const A = "a".repeat(43);
const B = "b".repeat(43);

describe("Demo Day parent session", () => {
  it("keeps its own cookie, scoped to its own page, separate from the hackathon consent link", () => {
    expect(DD_PARENT_COOKIE).not.toBe("el_parent");
    expect(ddParentCookieOptions().path).toBe(DD_PARENT_PAGE_PATH);
    expect(ddParentCookieOptions().httpOnly).toBe(true);
  });

  it("reads only a plausible token from the cookie", () => {
    expect(ddParentTokenFrom([{ name: DD_PARENT_COOKIE, value: A }])).toBe(A);
    expect(ddParentTokenFrom([{ name: DD_PARENT_COOKIE, value: "short" }])).toBeNull();
    expect(ddParentTokenFrom([{ name: "el_parent", value: A }])).toBeNull();
  });

  it("refuses a page opened from child A's link once child B's link is in the cookie (Review Focus 5)", () => {
    const pageForA = ddParentFormId(A);
    expect(ddParentFormMatches(A, pageForA)).toBe(true);
    expect(ddParentFormMatches(B, pageForA)).toBe(false);
    expect(ddParentFormMatches(B, undefined)).toBe(false);
  });
});
