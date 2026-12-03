/** @jest-environment node */
import { signOwnerLink } from "../owner-link";
import { cleanQaName, parseOwnerQaRecord, qaRangeLabel } from "../owner-qa";
import { findJudgeClash, judgeStartsAt } from "../owner-judge";
import { keyDates, pickable } from "../owner-link-page";
import { parseRolesCode, qaLinkPath, readQaLink, rolesCode, signQaLink } from "../owner-qa-link";

const SECRET = "test-secret";

describe("signed Q&A links", () => {
  it("opens for the org, element and name it was signed for", () => {
    const s = signQaLink("sponsor-co", "earth", "Sponsor Co", ["qa"], SECRET);
    expect(readQaLink({ o: "sponsor-co", el: "earth", n: "Sponsor Co", s }, SECRET)).toEqual({ org: "sponsor-co", element: "earth", name: "Sponsor Co", roles: ["qa"], signature: s });
    const bare = signQaLink("uni-air", null, null, ["qa"], SECRET);
    expect(readQaLink({ o: "uni-air", s: bare }, SECRET)?.org).toBe("uni-air");
  });

  it("never edits another org: a changed org, element or name fails", () => {
    const s = signQaLink("sponsor-co", "earth", "Sponsor Co", ["qa"], SECRET);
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
    const s = signQaLink("sponsor-co", null, null, ["qa"], SECRET);
    expect(readQaLink({ o: "sponsor-co", el: "lava", s }, SECRET)).toBeNull();
    expect(readQaLink({ o: "sponsor-co", n: "<b>", s }, SECRET)).toBeNull();
    expect(() => signQaLink("sponsor-co", null, "<b>", ["qa"], SECRET)).toThrow();
    expect(() => signQaLink("Not A Slug", null, null, ["qa"], SECRET)).toThrow();
  });

  it("builds the page path with only the parts it has", () => {
    expect(qaLinkPath({ org: "sponsor-co", element: "earth", name: "Sponsor Co", roles: ["qa"], signature: "sig" })).toBe("/hackathon/elemental/qa?o=sponsor-co&el=earth&n=Sponsor+Co&s=sig");
    expect(qaLinkPath({ org: "uni-air", element: null, name: null, roles: ["qa", "judge"], signature: "sig" })).toBe("/hackathon/elemental/qa?o=uni-air&r=qj&s=sig");
  });
});

describe("roles on the link", () => {
  it("signs the roles: a link can't give itself the judge role", () => {
    const s = signQaLink("river-judge", "water", null, ["qa"], SECRET);
    expect(readQaLink({ o: "river-judge", el: "water", s }, SECRET)?.roles).toEqual(["qa"]);
    expect(readQaLink({ o: "river-judge", el: "water", r: "qj", s }, SECRET)).toBeNull();
    const both = signQaLink("river-judge", "water", null, ["qa", "judge"], SECRET);
    expect(readQaLink({ o: "river-judge", el: "water", r: "qj", s: both }, SECRET)?.roles).toEqual(["qa", "judge"]);
  });

  it("reads role letters only in order, each once", () => {
    expect(rolesCode(["judge", "owner", "demo"])).toBe("ojd");
    expect(parseRolesCode("oqjd")).toEqual(["owner", "qa", "judge", "demo"]);
    expect(parseRolesCode("jq")).toBeNull();
    expect(parseRolesCode("qq")).toBeNull();
    expect(parseRolesCode("x")).toBeNull();
  });
});

describe("judging slots and the page", () => {
  it("lets one element share an hour, never two elements", () => {
    const earth = { startsAt: judgeStartsAt("14:00"), element: "earth" };
    expect(findJudgeClash({ startsAt: judgeStartsAt("14:00"), element: "earth" }, [earth])).toBeNull();
    expect(findJudgeClash({ startsAt: judgeStartsAt("14:00"), element: "water" }, [earth])).toBe(earth);
    expect(findJudgeClash({ startsAt: judgeStartsAt("15:00"), element: "water" }, [earth])).toBeNull();
  });

  it("picks only times at least a day ahead", () => {
    const now = Date.parse("2026-12-10T16:00:00+07:00");
    expect(pickable(judgeStartsAt("16:00"), now)).toBe(true);
    expect(pickable(judgeStartsAt("15:00"), now)).toBe(false);
  });

  it("shows only the key dates for their roles, Demo Day for all, at most 3", () => {
    expect(keyDates(["qa"]).map((r) => r.when)).toEqual(["6 ถึง 9 ธ.ค.", "ส. 12 ธ.ค."]);
    expect(keyDates(["owner", "qa", "judge", "demo"])).toHaveLength(3);
    expect(keyDates(["judge"])[1].note).toBe("ไม่บังคับ");
    expect(keyDates(["judge", "demo"])[1].note).toBeUndefined();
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
