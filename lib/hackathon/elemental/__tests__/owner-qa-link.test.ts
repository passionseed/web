/** @jest-environment node */
import { signOwnerLink } from "../owner-link";
import { cleanQaName, parseOwnerQaRecord, qaRangeLabel } from "../owner-qa";
import { qaLinkPath, readQaLink, signQaLink } from "../owner-qa-link";

const SECRET = "test-secret";

describe("signed Q&A links", () => {
  it("opens for the org, element and name it was signed for", () => {
    const s = signQaLink("sponsor-co", "earth", "Sponsor Co", SECRET);
    expect(readQaLink({ o: "sponsor-co", el: "earth", n: "Sponsor Co", s }, SECRET)).toEqual({ org: "sponsor-co", element: "earth", name: "Sponsor Co", signature: s });
    const bare = signQaLink("uni-air", null, null, SECRET);
    expect(readQaLink({ o: "uni-air", s: bare }, SECRET)?.org).toBe("uni-air");
  });

  it("never edits another org: a changed org, element or name fails", () => {
    const s = signQaLink("sponsor-co", "earth", "Sponsor Co", SECRET);
    expect(readQaLink({ o: "other-org", el: "earth", n: "Sponsor Co", s }, SECRET)).toBeNull();
    expect(readQaLink({ o: "sponsor-co", el: "air", n: "Sponsor Co", s }, SECRET)).toBeNull();
    expect(readQaLink({ o: "sponsor-co", el: "earth", n: "Someone else", s }, SECRET)).toBeNull();
    expect(readQaLink({ o: "sponsor-co", el: "earth", s }, SECRET)).toBeNull();
    expect(readQaLink({ o: "sponsor-co", el: "earth", n: "Sponsor Co", s: `${s.slice(0, -1)}x` }, SECRET)).toBeNull();
    expect(readQaLink({ o: "sponsor-co", el: "earth", n: "Sponsor Co", s }, "another-secret")).toBeNull();
  });

  it("doesn't accept an owner-kit signature (its own purpose string)", () => {
    const kit = signOwnerLink("sponsor-co", "earth", SECRET);
    expect(readQaLink({ o: "sponsor-co", el: "earth", s: kit }, SECRET)).toBeNull();
  });

  it("refuses a malformed element or name instead of dropping it", () => {
    const s = signQaLink("sponsor-co", null, null, SECRET);
    expect(readQaLink({ o: "sponsor-co", el: "lava", s }, SECRET)).toBeNull();
    expect(readQaLink({ o: "sponsor-co", n: "<b>", s }, SECRET)).toBeNull();
    expect(() => signQaLink("sponsor-co", null, "<b>", SECRET)).toThrow();
    expect(() => signQaLink("Not A Slug", null, null, SECRET)).toThrow();
  });

  it("builds the page path with only the parts it has", () => {
    expect(qaLinkPath({ org: "sponsor-co", element: "earth", name: "Sponsor Co", signature: "sig" })).toBe("/hackathon/elemental/qa?o=sponsor-co&el=earth&n=Sponsor+Co&s=sig");
    expect(qaLinkPath({ org: "uni-air", element: null, name: null, signature: "sig" })).toBe("/hackathon/elemental/qa?o=uni-air&s=sig");
  });
});

describe("Q&A record extras", () => {
  const base = { v: 1, org: "sponsor-co", element: "earth", startsAt: "2026-12-06T13:00:00+07:00", minutes: 60, savedAt: "2026-12-03T00:00:00.000Z" };

  it("keeps via and name, and drops ones that aren't valid", () => {
    expect(parseOwnerQaRecord({ ...base, via: "link", name: "Sponsor Co" })).toEqual({ ...base, via: "link", name: "Sponsor Co" });
    expect(parseOwnerQaRecord({ ...base, via: "owner", name: "<script>" })).toEqual(base);
  });

  it("cleans names and labels a start with its end", () => {
    expect(cleanQaName("  Sponsor   Co  Ltd ")).toBe("Sponsor Co Ltd");
    expect(cleanQaName("x".repeat(61))).toBeNull();
    expect(qaRangeLabel("17:00", 60)).toBe("17:00 ถึง 18:00");
    expect(qaRangeLabel("20:30", 30)).toBe("20:30 ถึง 21:00");
  });
});
