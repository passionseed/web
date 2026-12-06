import {
  cleanText,
  filterGuests,
  guestsToTagCsv,
  headCount,
  normalizeEmail,
  normalizePhone,
  summarizeGuests,
  tagTypeFor,
  TAG_CSV_COLUMNS,
  TAG_TYPES,
  GUEST_TYPES,
  validateGuestSignup,
  type GuestRow,
} from "./demo-day-guests";

// Made-up people only.
const base = { name: "สมชาย ทดสอบ", organisation: "บริษัท ตัวอย่าง", guestType: "press", email: "Test@Example.com", phone: "" };

function row(over: Partial<GuestRow> = {}): GuestRow {
  return {
    id: "1",
    name: "Test Guest",
    organisation: "Example Org",
    guestType: "press",
    email: "a@example.com",
    phone: null,
    companions: [],
    photoOk: false,
    wish: null,
    checkedInAt: null,
    createdAt: "2026-12-08T00:00:00Z",
    ...over,
  };
}

describe("validateGuestSignup", () => {
  it("accepts a guest with an email and cleans it", () => {
    const r = validateGuestSignup({ ...base, companions: ["  Mali   Example ", ""], photoOk: "on", wish: "  see the winners " });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.input).toEqual({
        name: "สมชาย ทดสอบ",
        organisation: "บริษัท ตัวอย่าง",
        guestType: "press",
        email: "test@example.com",
        phone: null,
        companions: ["Mali Example"],
        photoOk: true,
        wish: "see the winners",
      });
    }
  });

  it("accepts a phone alone and writes +66 as 0", () => {
    const r = validateGuestSignup({ ...base, email: "", phone: "+66 81-234-5678" });
    expect(r.ok && r.input.phone).toBe("0812345678");
    expect(r.ok && r.input.email).toBeNull();
  });

  it("needs a name, a type and one contact", () => {
    const r = validateGuestSignup({ name: " ", guestType: "robot", email: "", phone: "" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(["contact", "guestType", "name"]);
  });

  it("rejects a bad email or phone even when the other is fine", () => {
    expect(validateGuestSignup({ ...base, email: "nope", phone: "0812345678" }).ok).toBe(false);
    expect(validateGuestSignup({ ...base, email: "a@example.com", phone: "12" }).ok).toBe(false);
  });

  it("leaves the photo tick off unless it is ticked", () => {
    const off = validateGuestSignup({ ...base });
    expect(off.ok && off.input.photoOk).toBe(false);
    const wrong = validateGuestSignup({ ...base, photoOk: "off" });
    expect(wrong.ok && wrong.input.photoOk).toBe(false);
  });

  it("caps companions, names and the wish", () => {
    const many = Array.from({ length: 10 }, (_, i) => `Person ${i}`);
    const r1 = validateGuestSignup({ ...base, companions: many });
    expect(!r1.ok && r1.errors.companions).toBeTruthy();
    const r2 = validateGuestSignup({ ...base, name: "x".repeat(81), wish: "y".repeat(301) });
    expect(!r2.ok && Object.keys(r2.errors).sort()).toEqual(["name", "wish"]);
  });

  it("takes a single companion string as one companion", () => {
    const r = validateGuestSignup({ ...base, companions: "Solo Friend" });
    expect(r.ok && r.input.companions).toEqual(["Solo Friend"]);
  });
});

describe("cleaning", () => {
  it("strips leading formula characters and control characters", () => {
    expect(cleanText("=HYPERLINK(1)")).toBe("HYPERLINK(1)");
    expect(cleanText("@sum\u0000 a\nb")).toBe("sum a b");
    expect(cleanText(42)).toBe("");
  });
  it("normalises contacts so one contact is one key", () => {
    expect(normalizeEmail(" A@B.CO ")).toBe("a@b.co");
    expect(normalizeEmail("a@b")).toBeNull();
    expect(normalizePhone("081 234 5678")).toBe(normalizePhone("+66812345678"));
    expect(normalizePhone("123")).toBeNull();
  });
});

describe("tag colours", () => {
  it("maps every guest type to one of the five printable colours", () => {
    for (const t of GUEST_TYPES) expect(TAG_TYPES).toContain(tagTypeFor(t));
    expect(TAG_TYPES).toEqual(["team", "judge_owner", "sponsor", "staff", "guest"]);
  });
  it("gives judges, problem owners and sponsors their colours and everyone else guest", () => {
    expect(tagTypeFor("judge")).toBe("judge_owner");
    expect(tagTypeFor("ngo")).toBe("judge_owner");
    expect(tagTypeFor("sponsor")).toBe("sponsor");
    for (const t of ["press", "partner", "university", "school", "family", "other"] as const) expect(tagTypeFor(t)).toBe("guest");
  });
});

describe("summary and search", () => {
  const rows = [
    row({ id: "1", guestType: "press", companions: ["B"], checkedInAt: "2026-12-12T06:00:00Z" }),
    row({ id: "2", name: "Nok Sponsor", organisation: "Acme", guestType: "sponsor", email: null, phone: "0812345678" }),
  ];
  it("counts sign-ups, heads and check-ins by type", () => {
    expect(headCount(rows[0])).toBe(2);
    expect(summarizeGuests(rows)).toEqual({
      signUps: 2,
      heads: 3,
      checkedIn: 1,
      byType: [
        { type: "press", signUps: 1, heads: 2 },
        { type: "sponsor", signUps: 1, heads: 1 },
      ],
    });
  });
  it("searches name, organisation, contact and companions", () => {
    expect(filterGuests(rows, "acme").map((r) => r.id)).toEqual(["2"]);
    expect(filterGuests(rows, "0812").map((r) => r.id)).toEqual(["2"]);
    expect(filterGuests(rows, "b").length).toBeGreaterThan(0);
    expect(filterGuests(rows, "  ")).toHaveLength(2);
    expect(filterGuests(rows, "zzz")).toHaveLength(0);
  });
});

describe("guestsToTagCsv", () => {
  const parse = (csv: string) => csv.replace(/^﻿/, "").trimEnd().split("\r\n");

  it("has exactly the four name-tag columns", () => {
    expect(TAG_CSV_COLUMNS).toEqual(["name", "organisation", "tag_type", "no_photo"]);
    expect(parse(guestsToTagCsv([]))).toEqual(["name,organisation,tag_type,no_photo"]);
  });

  it("writes one row per head, companions share the tag colour and photo choice", () => {
    const lines = parse(
      guestsToTagCsv([
        row({ name: "Judge Jane", organisation: "Uni", guestType: "judge", companions: ["Plus One"], photoOk: true }),
        row({ id: "2", name: "Pat Parent", organisation: null, guestType: "family", photoOk: false }),
      ])
    );
    expect(lines).toEqual([
      "name,organisation,tag_type,no_photo",
      "Judge Jane,Uni,judge_owner,no",
      "Plus One,Uni,judge_owner,no",
      "Pat Parent,,guest,yes",
    ]);
  });

  it("quotes commas, quotes and keeps Thai text", () => {
    const lines = parse(guestsToTagCsv([row({ name: 'Ann "A" Lee, PhD', organisation: "ก,ข" })]));
    expect(lines[1]).toBe('"Ann ""A"" Lee, PhD","ก,ข",guest,yes');
  });

  it("never lets a cell open as a formula", () => {
    const lines = parse(guestsToTagCsv([row({ name: "=cmd|' /C calc'!A0", organisation: "@evil", companions: ["+1+1"] })]));
    for (const l of lines.slice(1)) expect(l).not.toMatch(/^[=+\-@]|,[=+\-@]/);
  });
});
