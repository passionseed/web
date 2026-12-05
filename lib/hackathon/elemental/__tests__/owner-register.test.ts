import {
  NO_PROBLEM,
  checkOwnerRegistration,
  orgSlugBase,
  ownerRegisteredMessage,
  ownerUploadsOpen,
  parsePendingRegistration,
  pickFreeOrgSlug,
  selfOrgSlug,
} from "../owner-register";
import { isValidOrg } from "../owner-link";

const base = {
  orgName: "Living River Siam",
  element: "water",
  name: "สมหญิง ใจดี",
  title: "ผู้ประสานงาน",
  credit: "",
  email: " Owner@Example.ORG ",
  roles: { clip: true, judge: true, demoDay: true },
  agree: true,
};

describe("checkOwnerRegistration", () => {
  it("accepts an owner with a problem, reusing the confirmation rules", () => {
    const r = checkOwnerRegistration(base);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.orgName).toBe("Living River Siam");
    expect(r.value.element).toBe("water");
    expect(r.value.mentorOnly).toBe(false);
    expect(r.value.confirm.email).toBe("owner@example.org");
    // A blank credit falls back to the org name.
    expect(r.value.confirm.credit).toBe("Living River Siam");
    expect(r.value.confirm.roles).toEqual({ clip: true, judge: true, demoDay: true, mentor: false });
  });

  it("needs an org name, an element choice, a real email and the agree tick", () => {
    expect(checkOwnerRegistration({ ...base, orgName: "  " })).toEqual({ ok: false, error: "ใส่ชื่อองค์กร" });
    expect(checkOwnerRegistration({ ...base, element: "" })).toEqual({ ok: false, error: "เลือกธาตุของโจทย์" });
    expect(checkOwnerRegistration({ ...base, element: "lava" })).toEqual({ ok: false, error: "เลือกธาตุของโจทย์" });
    expect(checkOwnerRegistration({ ...base, email: "nope" })).toEqual({ ok: false, error: "อีเมลไม่ถูกต้อง" });
    expect(checkOwnerRegistration({ ...base, agree: false })).toEqual({ ok: false, error: "ติ๊กยืนยันก่อนบันทึก" });
    expect(checkOwnerRegistration({ ...base, orgName: "x".repeat(121) })).toEqual({ ok: false, error: "ข้อความยาวเกินไป" });
  });

  it("makes a no-problem registrant a mentor only, whatever they ticked", () => {
    const r = checkOwnerRegistration({ ...base, element: NO_PROBLEM, roles: { clip: true, judge: true, demoDay: true } });
    expect(r.ok && r.value).toMatchObject({ element: null, mentorOnly: true, confirm: { roles: { clip: false, judge: false, demoDay: false, mentor: true } } });
  });

  it("still needs at least one choice from an owner with a problem", () => {
    expect(checkOwnerRegistration({ ...base, roles: {} })).toEqual({ ok: false, error: "เลือกอย่างน้อย 1 อย่าง" });
  });
});

describe("org slugs", () => {
  it("uses the Latin part of the name, else the element or 'mentor'", () => {
    expect(orgSlugBase("Living River Siam!", "water")).toBe("living-river-siam");
    expect(orgSlugBase("Café Ñandú", "air")).toBe("cafe-nandu");
    expect(orgSlugBase("มูลนิธิแม่น้ำ", "water")).toBe("water");
    expect(orgSlugBase("สภาลมหายใจ", null)).toBe("mentor");
    expect(orgSlugBase("A".repeat(80), "fire")).toHaveLength(32);
  });

  it("always adds the random part, so typing an org's name never gives its folder", () => {
    expect(selfOrgSlug("breathe-bkk", "air", "k3f9q")).toBe("breathe-bkk-k3f9q");
    expect(selfOrgSlug("Breathe BKK", "air", "a1b2c")).not.toBe("breathe-bkk");
    expect(() => selfOrgSlug("x", "air", "BAD!")).toThrow();
    expect(isValidOrg(selfOrgSlug("-".repeat(5) + "z".repeat(60), "earth", "00000"))).toBe(true);
  });

  it("skips a slug whose folder already has files", async () => {
    const suffixes = ["aaaaa", "bbbbb", "ccccc"];
    const taken = new Set(["living-river-aaaaa", "living-river-bbbbb"]);
    const slug = await pickFreeOrgSlug("Living River", "water", () => suffixes.shift()!, async (org) => taken.has(org));
    expect(slug).toBe("living-river-ccccc");
  });

  it("gives up rather than reusing a taken folder", async () => {
    await expect(pickFreeOrgSlug("Living River", "water", () => "aaaaa", async () => true, 3)).rejects.toThrow("No free org slug");
  });
});

describe("pending registrations", () => {
  it("read back with their terms, and remember the org once made", () => {
    const check = checkOwnerRegistration(base);
    if (!check.ok) throw new Error("bad fixture");
    const raw = { ...check.value, v: 1, id: "a".repeat(32), terms: ["t1"], createdAt: "2026-11-30T10:00:00.000Z", org: "living-river-k3f9q" };
    const back = parsePendingRegistration(JSON.parse(JSON.stringify(raw)));
    expect(back).toMatchObject({ orgName: "Living River Siam", element: "water", terms: ["t1"], org: "living-river-k3f9q" });
    expect(parsePendingRegistration({ ...raw, id: "../x" })).toBeNull();
    expect(parsePendingRegistration({ ...raw, org: "../../_emails" })).not.toHaveProperty("org");
  });
});

describe("ownerRegisteredMessage", () => {
  it("names the org, the choices and the approval link, never the email", () => {
    const check = checkOwnerRegistration({ ...base, roles: { clip: true, judge: true, demoDay: true, mentor: true } });
    if (!check.ok) throw new Error("bad fixture");
    const text = ownerRegisteredMessage({
      org: "living-river-k3f9q",
      orgName: "Living River Siam",
      element: "water",
      confirm: check.value.confirm,
      adminUrl: "https://www.passionseed.org/admin/hackathon/owners",
    });
    expect(text).toBe(
      "🆕 **Living River Siam** (water) registered · clip ✓ · judge ✓ + Demo Day · mentor ✓ · needs approval: https://www.passionseed.org/admin/hackathon/owners\n" +
        "สมหญิง ใจดี, ผู้ประสานงาน · credit: Living River Siam · folder: living-river-k3f9q"
    );
    expect(text).not.toContain("example.org");
  });

  it("asks for approval even when they don't mentor: their uploads wait for it", () => {
    const check = checkOwnerRegistration(base);
    if (!check.ok) throw new Error("bad fixture");
    const text = ownerRegisteredMessage({ org: "o-aaaaa", orgName: "O", element: "water", confirm: check.value.confirm, adminUrl: "u" });
    expect(text).toContain("needs approval: u");
    expect(text).toContain("mentor ✗");
  });
});

describe("ownerUploadsOpen", () => {
  it("keeps a self-registered org's uploads shut until staff approve it", () => {
    expect(ownerUploadsOpen({ selfRegistered: true, approved: false })).toBe(false);
    expect(ownerUploadsOpen({ selfRegistered: true, approved: true })).toBe(true);
  });

  it("lets an org the team invited by signed link upload as before", () => {
    expect(ownerUploadsOpen({ selfRegistered: false, approved: false })).toBe(true);
  });
});
