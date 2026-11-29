import {
  AB_COOKIE,
  AB_FALLBACK,
  AB_PAGE_PATH,
  abVariantToShow,
  isAbPreview,
  parseAbCookie,
  pickAbCookie,
  tagVariant,
} from "../ab";
import { cleanFunnelEvent } from "../funnel";

const SID = "123e4567-e89b-42d3-a456-426614174000";

// The cases below pass the on/off switch explicitly, so they keep passing after the test ends.
describe("the test's settings", () => {
  it("runs on the Elemental page with the el_ab cookie", () => {
    expect(AB_COOKIE).toBe("el_ab");
    expect(AB_PAGE_PATH).toBe("/hackathon/elemental");
  });
});

describe("parseAbCookie", () => {
  it("counts real assignments", () => {
    expect(parseAbCookie("a")).toEqual({ variant: "a", counted: true });
    expect(parseAbCookie("b")).toEqual({ variant: "b", counted: true });
  });

  it("shows previews without counting them", () => {
    expect(parseAbCookie("qa-a")).toEqual({ variant: "a", counted: false });
    expect(parseAbCookie("qa-b")).toEqual({ variant: "b", counted: false });
  });

  it("rejects anything else", () => {
    for (const value of [undefined, "", "c", "A", "B", " a", "a ", "qa-c", "qa-", "qa-A", "ab"]) {
      expect(parseAbCookie(value)).toBeNull();
    }
  });
});

describe("pickAbCookie", () => {
  it("splits new visitors 50/50 on rand", () => {
    expect(pickAbCookie(undefined, null, 0)).toBe("a");
    expect(pickAbCookie(undefined, null, 0.4999)).toBe("a");
    expect(pickAbCookie(undefined, null, 0.5)).toBe("b");
    expect(pickAbCookie(undefined, null, 0.9999)).toBe("b");
  });

  it("keeps a visitor's variant", () => {
    expect(pickAbCookie("a", null, 0.9)).toBeNull();
    expect(pickAbCookie("b", null, 0.1)).toBeNull();
  });

  it("keeps a preview cookie, so a previewing browser is never counted later", () => {
    expect(pickAbCookie("qa-a", null, 0.9)).toBeNull();
    expect(pickAbCookie("qa-b", null, 0.1)).toBeNull();
  });

  it("forces a preview with ?ab=a or ?ab=b, over any cookie", () => {
    expect(pickAbCookie(undefined, "a", 0.9)).toBe("qa-a");
    expect(pickAbCookie(undefined, "b", 0.1)).toBe("qa-b");
    expect(pickAbCookie("b", "a", 0.9)).toBe("qa-a");
    expect(pickAbCookie("a", "b", 0.1)).toBe("qa-b");
    expect(pickAbCookie("qa-a", "b", 0.1)).toBe("qa-b");
  });

  it("ignores an unknown ?ab value", () => {
    expect(pickAbCookie(undefined, "c", 0.2)).toBe("a");
    expect(pickAbCookie(undefined, "", 0.7)).toBe("b");
    expect(pickAbCookie("a", "qa-b", 0.7)).toBeNull();
  });

  it("replaces an invalid cookie with a fresh assignment", () => {
    expect(pickAbCookie("junk", null, 0.2)).toBe("a");
    expect(pickAbCookie("", null, 0.8)).toBe("b");
    expect(pickAbCookie("qa-c", null, 0.8)).toBe("b");
  });
});

describe("isAbPreview", () => {
  it("is true only for a ?ab= preview cookie", () => {
    expect(isAbPreview("qa-a")).toBe(true);
    expect(isAbPreview("qa-b")).toBe(true);
    for (const value of ["a", "b", undefined, "", "junk", "qa-c"]) expect(isAbPreview(value)).toBe(false);
  });
});

describe("abVariantToShow", () => {
  it("shows the cookie's variant, real or preview", () => {
    expect(abVariantToShow("a", true)).toBe("a");
    expect(abVariantToShow("b", true)).toBe("b");
    expect(abVariantToShow("qa-a", true)).toBe("a");
    expect(abVariantToShow("qa-b", true)).toBe("b");
  });

  it("falls back when the cookie is missing or invalid", () => {
    expect(abVariantToShow(undefined, true)).toBe(AB_FALLBACK);
    expect(abVariantToShow("junk", true)).toBe(AB_FALLBACK);
  });

  it("shows everyone the fallback once the test is off", () => {
    expect(abVariantToShow("a", false)).toBe(AB_FALLBACK);
    expect(abVariantToShow("qa-a", false)).toBe(AB_FALLBACK);
  });
});

describe("tagVariant", () => {
  const clean = cleanFunnelEvent({ sid: SID, step: "landing" }, "passionseed.org")!;

  it("tags an event with a real assignment", () => {
    expect(tagVariant(clean, "a", true)).toEqual({ ...clean, variant: "a" });
    expect(tagVariant(clean, "b", true)).toEqual({ ...clean, variant: "b" });
  });

  it("leaves missing and invalid cookies untagged", () => {
    for (const cookie of [undefined, "junk"]) {
      expect(tagVariant(clean, cookie, true)).toEqual(clean);
    }
  });

  it("marks a preview as a preview, never with a variant", () => {
    for (const cookie of ["qa-a", "qa-b"]) {
      expect(tagVariant(clean, cookie, true)).toEqual({ ...clean, preview: true });
      expect(tagVariant(clean, cookie, true)).not.toHaveProperty("variant");
    }
  });

  it("tags nothing once the test is off", () => {
    expect(tagVariant(clean, "a", false)).not.toHaveProperty("variant");
    expect(tagVariant(clean, "qa-a", false)).toEqual(clean);
  });

  it("never keeps a preview mark the browser sent", () => {
    const fromBrowser = cleanFunnelEvent({ sid: SID, step: "landing", preview: true }, "passionseed.org");
    expect(fromBrowser).not.toHaveProperty("preview");
    expect(tagVariant({ ...clean, preview: true }, "a", true)).toEqual({ ...clean, variant: "a" });
    expect(tagVariant({ ...clean, preview: true }, undefined, true)).toEqual(clean);
  });

  it("never keeps a variant the browser sent", () => {
    const fromBrowser = cleanFunnelEvent({ sid: SID, step: "join", variant: "a" }, "passionseed.org");
    expect(fromBrowser).not.toBeNull();
    expect(fromBrowser).not.toHaveProperty("variant");
    expect(tagVariant(fromBrowser!, undefined, true)).not.toHaveProperty("variant");
    expect(tagVariant(fromBrowser!, "b", true)).toEqual({ ...fromBrowser, variant: "b" });
  });

  it("replaces a variant already on the event with the cookie's", () => {
    expect(tagVariant({ ...clean, variant: "a" }, "b", true)).toEqual({ ...clean, variant: "b" });
    expect(tagVariant({ ...clean, variant: "a" }, "qa-a", true)).toEqual({ ...clean, preview: true });
  });

  it("does not change the event it was given", () => {
    const event = { ...clean, variant: "a" as const };
    tagVariant(event, undefined, true);
    expect(event.variant).toBe("a");
  });
});
