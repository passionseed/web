import {
  KIT_LIMITS,
  KIT_REQUEST_DEADLINE,
  kitDecisionMessage,
  kitGate,
  kitRequestsOpen,
  unitFitsType,
  validPhone,
  validateKitRequest,
} from "../airgradient-kits";

const BEFORE = new Date("2026-12-06T08:59:59+07:00");
const AT = new Date("2026-12-06T09:00:00+07:00");

describe("kitRequestsOpen", () => {
  it("closes at Sun 6 Dec 2026 09:00 Bangkok", () => {
    expect(KIT_REQUEST_DEADLINE.toISOString()).toBe("2026-12-06T02:00:00.000Z");
    expect(kitRequestsOpen(BEFORE)).toBe(true);
    expect(kitRequestsOpen(AT)).toBe(false);
    expect(kitRequestsOpen(new Date("2026-12-07T00:00:00+07:00"))).toBe(false);
  });
});

describe("kitGate", () => {
  const base = { signedIn: true, paid: true, teamId: "t1", element: "air" as const, hasRequest: false, now: BEFORE };

  it("opens for a paid air team that has not asked, before the deadline", () => {
    expect(kitGate(base)).toEqual({ kind: "open" });
  });

  it("checks sign-in, paid seat, team and element in order", () => {
    expect(kitGate({ ...base, signedIn: false }).kind).toBe("signed_out");
    expect(kitGate({ ...base, paid: false }).kind).toBe("not_found");
    expect(kitGate({ ...base, teamId: null }).kind).toBe("no_team");
    expect(kitGate({ ...base, element: null }).kind).toBe("no_element");
  });

  it("opens to every element (Big, 2026-12-05: \"Let other teams get too\")", () => {
    for (const element of ["earth", "water", "air", "fire", "aether"] as const) {
      expect(kitGate({ ...base, element }).kind).toBe("open");
    }
  });

  it("allows one request per team, shown even after the deadline", () => {
    expect(kitGate({ ...base, hasRequest: true }).kind).toBe("requested");
    expect(kitGate({ ...base, hasRequest: true, now: AT }).kind).toBe("requested");
  });

  it("closes at the deadline", () => {
    expect(kitGate({ ...base, now: AT }).kind).toBe("closed");
  });
});

describe("validateKitRequest", () => {
  const good = {
    kitType: "outdoor",
    why: "ฝุ่นหน้าโรงเรียนตอนเช้า ป้าขายข้าวเหนียวหน้าประตูไอทุกวัน",
    how: "วัด PM2.5 หน้าประตูโรงเรียน ทุก 5 นาที 3 วัน",
    data: "ดึง JSON จาก local API มาขึ้นกราฟในเว็บของทีม",
    recipientName: "  ผู้รับ   ทดสอบ ",
    address: "99/1 ถนนตัวอย่าง แขวงตัวอย่าง เขตตัวอย่าง กรุงเทพฯ 10000",
    phone: "081-234-5678",
  };

  it("accepts a full answer and trims it", () => {
    const result = validateKitRequest(good);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.request.kitType).toBe("outdoor");
    expect(result.shipping.recipientName).toBe("ผู้รับ ทดสอบ");
    expect(result.shipping.phone).toBe("081-234-5678");
  });

  it("keeps the shipping fields out of the request part", () => {
    const result = validateKitRequest(good);
    if (!result.ok) throw new Error("expected ok");
    expect(Object.keys(result.request).sort()).toEqual(["data", "how", "kitType", "why"]);
  });

  it("requires every field", () => {
    const result = validateKitRequest({});
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(Object.keys(result.errors).sort()).toEqual(["address", "data", "how", "kitType", "phone", "recipientName", "why"]);
  });

  it("rejects an unknown kit type", () => {
    const result = validateKitRequest({ ...good, kitType: "both" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.kitType).toBeDefined();
  });

  it("caps every text field", () => {
    for (const field of ["why", "how", "data", "recipientName", "address"] as const) {
      const result = validateKitRequest({ ...good, [field]: "ก".repeat(KIT_LIMITS[field].max + 1) });
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.errors[field]).toMatch(/ยาวเกินไป/);
    }
  });

  it("rejects answers that are too short", () => {
    const result = validateKitRequest({ ...good, why: "ฝุ่น" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.why).toMatch(/อย่างน้อย/);
  });

  it("ignores non-string values", () => {
    const result = validateKitRequest({ ...good, why: { evil: true }, phone: 812345678 });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.why).toBeDefined();
      expect(result.errors.phone).toBeDefined();
    }
  });
});

describe("validPhone", () => {
  it("takes Thai and international numbers", () => {
    expect(validPhone("0812345678")).toBe(true);
    expect(validPhone("+66 81 234 5678")).toBe(true);
    expect(validPhone("02-123-4567")).toBe(true);
  });
  it("refuses letters and short numbers", () => {
    expect(validPhone("081234567a")).toBe(false);
    expect(validPhone("12345")).toBe(false);
    expect(validPhone("1234567890123456")).toBe(false);
  });
});

describe("unitFitsType", () => {
  it("matches Open Air to outdoor and ONE to indoor", () => {
    expect(unitFitsType("open_air_3", "outdoor")).toBe(true);
    expect(unitFitsType("one_1", "indoor")).toBe(true);
    expect(unitFitsType("one_1", "outdoor")).toBe(false);
  });
});

describe("kitDecisionMessage", () => {
  it("never carries an address or phone, and has no em dash", () => {
    for (const status of ["approved", "declined"] as const) {
      const text = kitDecisionMessage({ status, kitType: "outdoor", teamName: "ลมใต้ปีก" });
      expect(text).toContain("ลมใต้ปีก");
      expect(text).not.toMatch(/\d{3}-\d{3}-\d{4}/);
      expect(text).not.toContain("—");
    }
  });
});
