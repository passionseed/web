import { cleanThaiPhone, shiftHighInterestSchema, toHighInterestErrors } from "../highInterest";

const valid = {
  id: "0b6c3a4e-1d2f-4a5b-9c8d-7e6f5a4b3c2d",
  fullName: "  ทดสอบ ระบบ ",
  teamName: "ทีมทดสอบ",
  phone: "081-234 5678",
  lineId: " test.line ",
  reason: "อยากทำโปรเจกต์ต่อ",
};

describe("cleanThaiPhone", () => {
  it("keeps digits and turns +66 / 66 back into the leading 0", () => {
    expect(cleanThaiPhone("081-234 5678")).toBe("0812345678");
    expect(cleanThaiPhone("+66 81 234 5678")).toBe("0812345678");
    expect(cleanThaiPhone("66812345678")).toBe("0812345678");
    expect(cleanThaiPhone("(02) 123 4567")).toBe("021234567");
  });
});

describe("shiftHighInterestSchema", () => {
  it("accepts a complete answer, trimmed, with a clean phone", () => {
    const parsed = shiftHighInterestSchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toMatchObject({
        fullName: "ทดสอบ ระบบ",
        phone: "0812345678",
        lineId: "test.line",
      });
    }
  });

  it("works without an id, for browsers that cannot make one", () => {
    const { id: _id, ...rest } = valid;
    expect(shiftHighInterestSchema.safeParse(rest).success).toBe(true);
  });

  it("needs all five answers, with one Thai message per field", () => {
    const parsed = shiftHighInterestSchema.safeParse({
      fullName: " ",
      teamName: "",
      phone: "",
      lineId: "",
      reason: "  ",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(toHighInterestErrors(parsed.error)).toEqual({
        fullName: "ใส่ชื่อ-นามสกุลด้วยนะ",
        teamName: "ใส่ชื่อทีมด้วยนะ",
        phone: "ใส่เบอร์โทรด้วยนะ",
        lineId: "ใส่ LINE ID ด้วยนะ",
        reason: "เล่าสั้นๆ ก็ได้ ว่าทำไมถึงสนใจ",
      });
    }
  });

  it.each(["12345", "1812345678", "08123456789", "abc"])("rejects the phone %s", (phone) => {
    const parsed = shiftHighInterestSchema.safeParse({ ...valid, phone });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(toHighInterestErrors(parsed.error).phone).toBeDefined();
  });

  it("rejects an id that is not a uuid and answers that are too long", () => {
    expect(shiftHighInterestSchema.safeParse({ ...valid, id: "1" }).success).toBe(false);
    expect(shiftHighInterestSchema.safeParse({ ...valid, fullName: "ก".repeat(81) }).success).toBe(false);
    expect(shiftHighInterestSchema.safeParse({ ...valid, reason: "ก".repeat(1001) }).success).toBe(false);
  });

  it("keeps a filled honeypot out", () => {
    expect(shiftHighInterestSchema.safeParse({ ...valid, website: "http://spam" }).success).toBe(false);
    expect(shiftHighInterestSchema.safeParse({ ...valid, website: "" }).success).toBe(true);
  });
});
