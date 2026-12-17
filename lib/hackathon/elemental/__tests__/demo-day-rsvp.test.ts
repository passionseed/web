/** @jest-environment node */

import {
  DEMO_DAY,
  DEMO_DAY_INFO_TH,
  demoDayOpenToStudents,
  isLate,
  parentSignSchema,
  rsvpFormSchema,
  rsvpState,
  strokesToSvg,
  validateStrokes,
  type Stroke,
} from "../demo-day-rsvp";

/** A stroke of n points across the pad, dt ms apart. */
function line(n: number, y = 100, dt = 10, x0 = 50): Stroke {
  return Array.from({ length: n }, (_, i) => ({ x: x0 + i * 5, y: y + (i % 7), t: i * dt }));
}

describe("Demo Day facts", () => {
  it("uses Angpao's map link, times and deadline", () => {
    expect(DEMO_DAY.mapUrl).toBe("https://maps.app.goo.gl/1kKDiYk2h9Ph1VnH9");
    expect(DEMO_DAY.prepFrom).toBe("11:00");
    expect(DEMO_DAY.startAt).toBe("13:00");
    expect(DEMO_DAY.deadline.toISOString()).toBe("2026-12-10T14:00:00.000Z");
    expect(DEMO_DAY.maxGuests).toBe(1);
  });

  it("gives the dress code: business casual or school uniform (Angpao, 2026-12-09)", () => {
    const text = DEMO_DAY_INFO_TH.join(" ");
    expect(text).toContain("business casual");
    expect(text).toContain("ชุดนักเรียน");
  });

  it("says snacks and drinks are provided but meals are not, with no em dash", () => {
    const text = DEMO_DAY_INFO_TH.join(" ");
    expect(text).toContain("ขนม");
    expect(text).toContain("เครื่องดื่ม");
    expect(text).toContain("อาหาร");
    expect(text).not.toContain("—");
  });
});

describe("validateStrokes: consent is drawn by hand", () => {
  it("accepts a two-stroke signature with 80 points", () => {
    const r = validateStrokes([line(40, 80), line(40, 120)]);
    expect(r.ok).toBe(true);
  });

  it("refuses a tap", () => {
    expect(validateStrokes([line(3)])).toEqual({ ok: false, reason: "too_little" });
  });

  it("refuses a short straight dash even with many points", () => {
    const dash = Array.from({ length: 70 }, (_, i) => ({ x: 100 + i * 0.1, y: 100, t: i * 10 }));
    expect(validateStrokes([dash])).toEqual({ ok: false, reason: "too_little" });
  });

  it("refuses an image or anything that isn't strokes", () => {
    expect(validateStrokes("data:image/png;base64,AAAA")).toEqual({ ok: false, reason: "shape" });
    expect(validateStrokes({ strokes: [] })).toEqual({ ok: false, reason: "shape" });
    expect(validateStrokes([])).toEqual({ ok: false, reason: "too_little" });
  });

  it("refuses a huge payload", () => {
    expect(validateStrokes([line(4001)])).toEqual({ ok: false, reason: "shape" });
    expect(validateStrokes(Array.from({ length: 41 }, () => line(3)))).toEqual({ ok: false, reason: "shape" });
  });

  it("refuses NaN, off-pad points and time going backwards", () => {
    const nan = line(40);
    nan[3] = { x: Number.NaN, y: 1, t: 30 };
    expect(validateStrokes([nan, line(40)])).toEqual({ ok: false, reason: "shape" });
    const off = line(40);
    off[2] = { x: 9999, y: 1, t: 20 };
    expect(validateStrokes([off, line(40)])).toEqual({ ok: false, reason: "shape" });
    const back = line(40);
    back[5] = { x: 70, y: 100, t: -5 };
    expect(validateStrokes([back, line(40)])).toEqual({ ok: false, reason: "shape" });
  });

  it("refuses a signature drawn impossibly fast or left for over 5 minutes", () => {
    expect(validateStrokes([line(40, 80, 0.1), line(40, 120, 0.1)])).toEqual({ ok: false, reason: "too_fast" });
    expect(validateStrokes([line(40, 80, 9000), line(40, 120, 9000)])).toEqual({ ok: false, reason: "too_slow" });
  });
});

describe("strokesToSvg", () => {
  it("draws one path per stroke on a white 600x200 pad", () => {
    const svg = strokesToSvg([line(40, 80), line(40, 120)]);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('width="600"');
    expect(svg).toContain('height="200"');
    expect(svg.match(/<path /g)).toHaveLength(2);
  });
});

describe("rsvpFormSchema", () => {
  it("needs the school and full Thai name when a letter is wanted", () => {
    expect(rsvpFormSchema.safeParse({ letterWanted: true, guests: [] }).success).toBe(false);
    expect(
      rsvpFormSchema.safeParse({ letterWanted: true, letterSchool: "โรงเรียนตัวอย่าง", letterFullNameTh: "ด.ญ. ตัวอย่าง ทดสอบ", guests: [] }).success,
    ).toBe(true);
  });

  it("takes at most 1 guest (Angpao, 2026-12-09), with a name, a contact and a relationship", () => {
    const g = { name: "คุณแม่", contact: "0812345678", relationship: "parent" };
    expect(rsvpFormSchema.safeParse({ letterWanted: false, guests: [g] }).success).toBe(true);
    expect(rsvpFormSchema.safeParse({ letterWanted: false, guests: [g, g] }).success).toBe(false);
    expect(rsvpFormSchema.safeParse({ letterWanted: false, guests: [{ ...g, contact: "" }] }).success).toBe(false);
    expect(rsvpFormSchema.safeParse({ letterWanted: false, guests: [{ ...g, relationship: "other" }] }).success).toBe(false);
    expect(rsvpFormSchema.safeParse({ letterWanted: false, guests: [{ ...g, relationship: "other", relationshipOther: "พี่ชาย" }] }).success).toBe(true);
  });

  it("accepts a phone or an email as the guest contact and nothing else", () => {
    const g = { name: "ครูเอ", relationship: "teacher" };
    expect(rsvpFormSchema.safeParse({ letterWanted: false, guests: [{ ...g, contact: "kru@example.com" }] }).success).toBe(true);
    expect(rsvpFormSchema.safeParse({ letterWanted: false, guests: [{ ...g, contact: "+66 81 234 5678" }] }).success).toBe(true);
    expect(rsvpFormSchema.safeParse({ letterWanted: false, guests: [{ ...g, contact: "line: abc" }] }).success).toBe(false);
  });
});

describe("parentSignSchema", () => {
  it("needs the parent's name, relationship and an emergency phone, and the photo choice as a boolean", () => {
    expect(parentSignSchema.safeParse({ parentName: "", relationship: "แม่", parentPhone: "0812345678", photoOk: false, strokes: [] }).success).toBe(false);
    expect(parentSignSchema.safeParse({ parentName: "สมศรี", relationship: "แม่", parentPhone: "", photoOk: false, strokes: [] }).success).toBe(false);
    expect(parentSignSchema.safeParse({ parentName: "สมศรี", relationship: "แม่", parentPhone: "abc", photoOk: false, strokes: [] }).success).toBe(false);
    expect(parentSignSchema.safeParse({ parentName: "สมศรี", relationship: "แม่", parentPhone: "081-234-5678", photoOk: false, strokes: [] }).success).toBe(true);
  });
});

describe("rsvpState", () => {
  it("names the four states", () => {
    expect(rsvpState(null)).toBe("none");
    expect(rsvpState({ attending: false, parent_signed_at: null })).toBe("not_coming");
    expect(rsvpState({ attending: true, parent_signed_at: null })).toBe("waiting_parent");
    expect(rsvpState({ attending: true, parent_signed_at: "2026-12-09T12:00:00Z" })).toBe("done");
  });
});

describe("isLate", () => {
  it("turns late after Thu 10 Dec 21:00 Bangkok", () => {
    expect(isLate(new Date("2026-12-10T20:59:00+07:00"))).toBe(false);
    expect(isLate(new Date("2026-12-10T21:01:00+07:00"))).toBe(true);
  });
});

describe("demoDayOpenToStudents (Angpao, 2026-12-09: don't notify students until told)", () => {
  it("is off unless ELEMENTAL_DEMO_DAY_STUDENTS=open", () => {
    expect(demoDayOpenToStudents({})).toBe(false);
    expect(demoDayOpenToStudents({ ELEMENTAL_DEMO_DAY_STUDENTS: "yes" })).toBe(false);
    expect(demoDayOpenToStudents({ ELEMENTAL_DEMO_DAY_STUDENTS: "open" })).toBe(true);
  });
});
