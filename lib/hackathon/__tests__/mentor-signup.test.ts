import { checkMentorSignup } from "../mentor-signup";

const base = {
  full_name: " Mint ",
  email: " Mint@Chula.ac.th ",
  password: "longenough",
  profession: "Data science",
  institution: "Chulalongkorn University",
  bio: "",
};

describe("checkMentorSignup", () => {
  it("trims, lowercases the email and keeps the password as typed", () => {
    const r = checkMentorSignup({ ...base, password: " spaced pw " });
    expect(r).toEqual({
      ok: true,
      value: { ...base, full_name: "Mint", email: "mint@chula.ac.th", password: " spaced pw " },
    });
  });

  it.each([
    [{ full_name: "" }, "ชื่อ"],
    [{ email: "nope" }, "อีเมล"],
    [{ password: "short" }, "รหัสผ่าน"],
    [{ profession: "  " }, "ความถนัด"],
    [{ bio: "x".repeat(601) }, "ยาวเกินไป"],
  ])("refuses %p", (patch, msg) => {
    const r = checkMentorSignup({ ...base, ...patch });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(msg);
  });

  it("refuses a missing body and non-string fields", () => {
    expect(checkMentorSignup(null).ok).toBe(false);
    expect(checkMentorSignup({ ...base, full_name: 42 }).ok).toBe(false);
  });
});
