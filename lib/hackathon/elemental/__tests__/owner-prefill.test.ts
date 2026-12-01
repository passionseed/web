/** @jest-environment node */
import { loadOwnerUploads } from "../owner-confirm-store";
import { isOwnerUploadKey } from "../owner-upload";
import { checkOwnerPrefill, ownerPrefillKey, ownerPrefillPrefix, parseOwnerPrefill, prefillRolesFromList } from "../owner-prefill";
import { clearOwnerPrefill, loadOwnerPrefill, saveOwnerPrefill } from "../owner-prefill-store";

/** An in-memory bucket: putText/deleteFile write it, fetch(publicUrl) and listObjects read it. */
const mockBucket = new Map<string, string>();

jest.mock("@/lib/backblaze", () => ({
  b2: {
    publicUrl: (key: string) => `https://bucket.test/${key}`,
    putText: jest.fn(async (key: string, body: string) => {
      mockBucket.set(key, body);
    }),
    deleteFile: jest.fn(async (key: string) => {
      mockBucket.delete(key);
    }),
    listObjects: jest.fn(async (prefix: string) =>
      [...mockBucket.keys()].filter((k) => k.startsWith(prefix)).sort().map((key) => ({ key, size: 1, lastModified: null }))
    ),
  },
}));

const ORG = "living-river";
const AT = "2026-12-01T12:00:00.000Z";

describe("checkOwnerPrefill", () => {
  it("keeps the fields staff gave, cleaned the way the confirm form cleans them", () => {
    expect(checkOwnerPrefill({ name: "  Dr.  Test   Owner ", credit: "Living River", title: "" }, AT)).toEqual({
      ok: true,
      value: { name: "Dr. Test Owner", credit: "Living River", at: AT },
    });
  });

  it("refuses text longer than the confirm form takes, and a record with nothing in it", () => {
    expect(checkOwnerPrefill({ name: "a".repeat(121) }, AT)).toMatchObject({ ok: false });
    expect(checkOwnerPrefill({ title: 5 }, AT)).toMatchObject({ ok: false });
    expect(checkOwnerPrefill({ name: "a".repeat(120) }, AT)).toMatchObject({ ok: true });
    expect(checkOwnerPrefill({ name: "   " }, AT)).toEqual({ ok: false, error: "Nothing to prefill: give a name, title, credit or roles." });
  });

  it("follows the form's role rules: demoDay only with judge, at least one role", () => {
    expect(checkOwnerPrefill({ roles: { clip: false, judge: false, demoDay: true, mentor: false } }, AT)).toMatchObject({ ok: false });
    expect(checkOwnerPrefill({ roles: { judge: true, demoDay: true } }, AT)).toEqual({
      ok: true,
      value: { roles: { clip: false, judge: true, demoDay: true, mentor: false }, at: AT },
    });
    expect(checkOwnerPrefill({ roles: "clip" }, AT)).toMatchObject({ ok: false });
  });
});

describe("parseOwnerPrefill", () => {
  it("reads a stored record back and never carries an email or anything else", () => {
    const parsed = parseOwnerPrefill({ name: "Test Owner", email: "owner@example.org", pendingEmail: "x@example.org", extra: 1, at: AT });
    expect(parsed).toEqual({ name: "Test Owner", at: AT });
    expect(JSON.stringify(parsed)).not.toContain("@");
  });

  it("drops a stored demoDay without judge, as the form does", () => {
    expect(parseOwnerPrefill({ roles: { mentor: true, demoDay: true }, at: AT })?.roles).toEqual({ clip: false, judge: false, demoDay: false, mentor: true });
  });

  it("rejects what isn't a record", () => {
    expect(parseOwnerPrefill(null)).toBeNull();
    expect(parseOwnerPrefill({ name: "No date" })).toBeNull();
    expect(parseOwnerPrefill({ at: AT })).toBeNull();
    expect(parseOwnerPrefill({ name: "a".repeat(200), at: AT })).toBeNull();
  });
});

describe("prefillRolesFromList (the script's --roles)", () => {
  it("ticks the roles named and leaves the rest off, any case", () => {
    expect(prefillRolesFromList("clip, JUDGE,demoday")).toEqual({ ok: true, roles: { clip: true, judge: true, demoDay: true, mentor: false } });
    expect(prefillRolesFromList("mentor")).toEqual({ ok: true, roles: { clip: false, judge: false, demoDay: false, mentor: true } });
  });

  it("refuses unknown names, demoDay without judge, and an empty list", () => {
    expect(prefillRolesFromList("clip,email")).toEqual({ ok: false, error: 'Unknown role "email". Use clip, judge, demoDay or mentor.' });
    expect(prefillRolesFromList("demoDay")).toMatchObject({ ok: false });
    expect(prefillRolesFromList(" , ")).toMatchObject({ ok: false });
  });
});

describe("where a prefill lives", () => {
  it("sits under the org's _prefill/ with a random part, never at a guessable name", () => {
    const key = ownerPrefillKey(ORG, "ab12cd", new Date(AT));
    expect(key).toBe(`elemental-owners/${ORG}/_prefill/${new Date(AT).getTime()}_ab12cd.json`);
    expect(() => ownerPrefillPrefix("../other")).toThrow();
  });

  it("is never an upload key, so it can't show as a sent clip", () => {
    expect(isOwnerUploadKey(ORG, ownerPrefillKey(ORG, "ab12cd"))).toBe(false);
    expect(isOwnerUploadKey(ORG, `elemental-owners/${ORG}/_prefill.json`)).toBe(false);
  });
});

describe("the prefill store", () => {
  const originalFetch = global.fetch;

  beforeAll(() => {
    global.fetch = jest.fn(async (url: string | URL | Request) => {
      const body = mockBucket.get(String(url).replace("https://bucket.test/", ""));
      return body === undefined ? new Response(null, { status: 404 }) : new Response(body, { status: 200 });
    }) as unknown as typeof fetch;
  });

  beforeEach(() => mockBucket.clear());

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it("loads nothing when staff haven't set one", async () => {
    expect(await loadOwnerPrefill(ORG)).toBeNull();
  });

  it("saves one record per org: a new save replaces the old one", async () => {
    await saveOwnerPrefill(ORG, { name: "First", at: AT });
    await saveOwnerPrefill(ORG, { name: "Second", credit: "Living River", at: AT });
    expect([...mockBucket.keys()].filter((k) => k.startsWith(ownerPrefillPrefix(ORG)))).toHaveLength(1);
    expect(await loadOwnerPrefill(ORG)).toEqual({ name: "Second", credit: "Living River", at: AT });
    // Another org's folder is its own.
    expect(await loadOwnerPrefill("other-org")).toBeNull();
  });

  it("reads the newest when more than one is there", async () => {
    mockBucket.set(`${ownerPrefillPrefix(ORG)}1700000000000_aa.json`, JSON.stringify({ name: "Old", at: AT }));
    mockBucket.set(`${ownerPrefillPrefix(ORG)}1800000000000_bb.json`, JSON.stringify({ name: "New", at: AT }));
    expect((await loadOwnerPrefill(ORG))?.name).toBe("New");
  });

  it("says so when the bucket can't be read, rather than pretending there's none", async () => {
    mockBucket.set(`${ownerPrefillPrefix(ORG)}1700000000000_aa.json`, "{}");
    (global.fetch as jest.Mock).mockResolvedValueOnce(new Response(null, { status: 503 }));
    await expect(loadOwnerPrefill(ORG)).rejects.toThrow("Prefill read failed: 503");
  });

  it("clears it", async () => {
    await saveOwnerPrefill(ORG, { name: "Gone soon", at: AT });
    expect(await clearOwnerPrefill(ORG)).toBe(1);
    expect(await loadOwnerPrefill(ORG)).toBeNull();
    expect(await clearOwnerPrefill(ORG)).toBe(0);
  });

  it("never shows in the org's uploads (owner kit progress, owner home)", async () => {
    const clip = `elemental-owners/${ORG}/2026-12-01/1764570000000_ab12cd_talk.mov`;
    mockBucket.set(clip, "video");
    await saveOwnerPrefill(ORG, { name: "Test Owner", roles: { clip: true, judge: false, demoDay: false, mentor: false }, at: AT });
    expect((await loadOwnerUploads(ORG)).map((f) => f.key)).toEqual([clip]);
  });
});
