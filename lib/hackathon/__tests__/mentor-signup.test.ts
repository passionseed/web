import { checkMentorSignup, mentorSignedUpMessage } from "../mentor-signup";

const base = {
  full_name: " Mint ",
  nickname: "",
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

describe("mentorSignedUpMessage", () => {
  const input = {
    full_name: "Mint",
    profession: "Data science",
    institution: "Chula",
    bio: "",
    approveUrl: "https://www.passionseed.org/admin/archive/hackathon-healthcare/mentors",
  };

  it("names the mentor and links the approve page", () => {
    expect(mentorSignedUpMessage(input)).toBe(
      "🧑‍🏫 New Elemental mentor: **Mint · Data science · Chula**\n" +
        "needs approval: https://www.passionseed.org/admin/archive/hackathon-healthcare/mentors"
    );
  });

  it("strips markdown, links and line breaks from typed text and caps the bio", () => {
    const msg = mentorSignedUpMessage({
      ...input,
      full_name: "**Evil** [click](https://x.y)\n@everyone",
      bio: "a".repeat(400),
    });
    expect(msg).toContain("**Evil clickx.y @everyone · Data science · Chula**");
    expect(msg).not.toMatch(/\]\(|https:\/\/x/);
    expect(msg.split("\n")).toHaveLength(3);
    expect(msg.split("\n")[2].length).toBeLessThanOrEqual(282);
  });
});
