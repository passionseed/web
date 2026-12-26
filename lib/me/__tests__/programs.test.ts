import { ME_DEMO_CASES, meDemo } from "@/lib/me/demo";
import { meView, NO_FACTS, type MeFacts } from "@/lib/me/programs";
import { NO_THINGS } from "@/lib/me/types";
import { ago, nextHighSession } from "@/lib/me/when";

const NOW = new Date("2026-12-22T12:00:00+07:00");
const view = (facts: Partial<MeFacts>, now = NOW) => meView({ ...NO_FACTS, ...facts }, now);

test("enrolled without a team: they make one here, with the round's next session, and nothing about paying", () => {
  const made = view({ highEnrolled: true, discord: "d" });
  expect(made.lead).toBe("no-team");
  expect(made.noTeam).toMatchObject({ winner: false, session: "จ. 4 ม.ค. 19:00 น.", discord: "d" });
  expect(made.noTeam?.help?.where).toBe("สถานี 1");
  expect(JSON.stringify(made)).not.toMatch(/บาท|฿/);
});

test("mentors lead with their queue, even when it couldn't be read", () => {
  // Not read is not "all done".
  expect(view({ roles: ["instructor"] })).toMatchObject({ lead: "mentor", mentor: { known: false, waiting: [] } });
  expect(view({ roles: ["instructor"], mentor: { teams: [], pending: [], discord: null } }).mentor?.known).toBe(true);
  expect(view({ roles: ["student", "beta-tester"] }).lead).toBe("explore");
  expect(view({ roles: ["admin"] }).mentor?.links.map((l) => l.href)).toContain("/admin");
  expect(view({ roles: ["TA"] }).mentor?.links.map((l) => l.href)).not.toContain("/admin");
});

test("several programs: the team leads, mentoring follows, finished ones are kept", () => {
  const several = meDemo("several").view;
  expect(several.lead).toBe("high");
  expect(several.mentor).not.toBeNull();
  expect(several.past.map((p) => p.key)).toEqual(["elemental"]);
});

test("Elemental leads until Demo Day is over, then what they keep leads, never an invitation", () => {
  const during = view({ elemental: true }, new Date("2026-12-12T15:00:00+07:00"));
  expect(during.lead).toBe("card");
  expect(during.cards[0].action.href).toBe("/hackathon/elemental/home");
  const after = view({ elemental: true }, new Date("2026-12-13T00:00:00+07:00"));
  expect(after.lead).toBe("finished");
  // The certificate has its own block once it could be read.
  expect(after.past[0].links[0].href).toBe("/hackathon/elemental/certificate");
  expect(meDemo("finished").view.past[0].links.map((l) => l.label)).not.toContain("เกียรติบัตร");
  expect(JSON.stringify(after)).not.toContain("SHIFT High");
});

test("a SHIFT round is current until its last day, paid or not", () => {
  const seat = { cohort: "SHIFT[3]", joinToken: "tok", confirmed: false };
  const running = view({ shift: [seat] }, new Date("2026-11-15T23:00:00+07:00"));
  expect(running.cards[0].lines[0]).toMatch(/^วันที่ 7 จาก 7/);
  expect(running.cards[0].action.href).toBe("/shift/join/tok");
  // Over, and the seat was never confirmed: they did not take part.
  expect(view({ shift: [seat] }).past).toEqual([]);
  expect(view({ shift: [{ ...seat, confirmed: true }] }).past[0].when).toContain("จบแล้ว 15 พ.ย.");
});

test("the same round from an application and the alumni page shows once, the confirmed one", () => {
  const { past } = view({
    shift: [
      { cohort: "SHIFT[1]", joinToken: null, confirmed: false, claimed: true },
      { cohort: "SHIFT[1]", joinToken: "t", confirmed: true },
      { cohort: "somewhere else", joinToken: null, confirmed: true },
    ],
  });
  expect(past).toHaveLength(1);
  expect(past[0].when).toContain("จบแล้ว");
});

test("a failed lookup never reads as no program", () => {
  expect(view({}).lead).toBe("explore");
  expect(view({ incomplete: true }).lead).toBe("unknown");
  expect(view({ incomplete: true, elemental: true }).lead).toBe("finished");
});

test("on today's data, nothing that needs the loop's tables appears", () => {
  for (const [key, demo] of Object.entries(ME_DEMO_CASES)) {
    if ("loop" in demo) continue;
    const { high, mentor } = meDemo(key).view;
    if (high) expect(high).toMatchObject({ loop: null, better: [], talk: { booked: null, times: [] }, help: { activity: null } });
    if (mentor) expect(mentor.tonight).toEqual([]);
    expect(JSON.stringify(meDemo(key).view)).not.toContain("/shift-high/loop");
  }
});

test("no case links to the island game or uses an em dash", () => {
  for (const key of Object.keys(ME_DEMO_CASES)) {
    // Lessons live under /hackathon/island/learn; the game itself is never linked.
    const drawn = JSON.stringify(meDemo(key).view).replaceAll("/hackathon/island/learn/", "");
    expect(drawn).not.toMatch(/island|เกาะ|—/i);
  }
});

test("the next session starts on 4 January and skips the exam break", () => {
  expect(nextHighSession(NOW)).toBe("จ. 4 ม.ค. 19:00 น.");
  expect(nextHighSession(new Date("2027-01-04T19:30:00+07:00"))).toContain("4 ม.ค.");
  expect(nextHighSession(new Date("2027-01-04T20:01:00+07:00"))).toContain("6 ม.ค.");
  expect(nextHighSession(new Date("2027-03-01T12:00:00+07:00"))).toBeNull();
});

test("time is told in Bangkok days", () => {
  expect(ago("2026-12-22T00:30:00+07:00", NOW)).toBe("วันนี้");
  expect(ago("2026-12-21T23:30:00+07:00", NOW)).toBe("เมื่อวาน");
  expect(ago("2026-12-19T12:00:00+07:00", NOW)).toBe("3 วันก่อน");
  expect(ago("2026-11-01T12:00:00+07:00", NOW)).toBe("1 พ.ย.");
});

test("nobody starts with things", () => expect(view({}).things).toEqual(NO_THINGS));
