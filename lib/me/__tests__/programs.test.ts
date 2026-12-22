import { ME_DEMO_CASES, meDemo } from "@/lib/me/demo";
import { meView, NO_FACTS, nextHighSession, type HighTeam, type MeFacts } from "@/lib/me/programs";

const NOW = new Date("2026-12-22T12:00:00+07:00");
const TEAM: HighTeam = { name: "A", station: 3, boardId: "b", shipSeed: 1, danger: false, answer: "none", finished: false };
const view = (facts: Partial<MeFacts>, now = NOW) => meView({ ...NO_FACTS, ...facts }, now);

test("a SHIFT High team member goes to the team page, with the station and its question", () => {
  const { main, kind } = view({ highTeam: TEAM });
  expect(kind).toBe("program");
  expect(main.action.href).toBe("/shift-high/team");
  expect(main.lines[1]).toMatch(/^สถานี 3 จาก 12: /);
  expect(main.links.map((l) => l.href)).toEqual(["/whiteboard/b", "/shift-high/map"]);
});

test("the team's state changes the words, not the button's place", () => {
  const said = (over: Partial<HighTeam>) => view({ highTeam: { ...TEAM, ...over } }).main.lines.join("\n");
  expect(said({ answer: "pending" })).toContain("รอพี่ตรวจ");
  expect(said({ answer: "returned" })).toContain("ส่งคำตอบกลับมา");
  expect(said({ danger: true, answer: "pending" })).toContain("หลุมดำ");
  expect(said({ station: 12, finished: true })).toContain("ผ่านครบ 12 สถานี");
});

test("enrolled without a team: make or join one on the team page, and nothing about paying", () => {
  const { main } = view({ highEnrolled: true });
  expect(main.action).toEqual({ href: "/shift-high/team", label: "สร้างหรือเข้าทีม" });
  expect(JSON.stringify(main)).not.toMatch(/จ่าย|บาท|฿/);
  expect(view({ highEnrolled: true, contestWinner: true }).main.lines[0]).toContain("Request for Winners");
});

test("mentors go to the review page, with or without the counts", () => {
  expect(view({ roles: ["instructor"] }).main.action.href).toBe("/shift-high/mentor/teams");
  expect(view({ roles: ["TA"], review: { waiting: 2, stuck: 1 } }).main.lines).toEqual(["มี 2 ทีมรอให้ตรวจคำตอบ", "1 ทีมอยู่ในหลุมดำ"]);
  expect(view({ roles: ["student", "beta-tester"] }).kind).toBe("next");
});

test("several programs: their own team first, other running ones next, finished ones below", () => {
  const { main, also, past } = view({
    highTeam: TEAM,
    highEnrolled: true,
    roles: ["admin"],
    elemental: true,
    shift: [{ cohort: "SHIFT[2]", joinToken: null, confirmed: true }],
  });
  expect(main.key).toBe("shift-high");
  expect(also.map((c) => c.key)).toEqual(["mentor"]);
  expect(past.map((p) => p.key)).toEqual(["elemental", "SHIFT[2]"]);
});

test("Elemental is the main card until Demo Day is over, then a finished program with the certificate", () => {
  const during = view({ elemental: true }, new Date("2026-12-12T15:00:00+07:00"));
  expect(during.main.action.href).toBe("/hackathon/elemental/home");
  const after = view({ elemental: true }, new Date("2026-12-13T00:00:00+07:00"));
  expect(after.kind).toBe("next");
  expect(after.past[0].links[0].href).toBe("/hackathon/elemental/certificate");
});

test("a SHIFT round is current until its last day, paid or not", () => {
  const seat = { cohort: "SHIFT[3]", joinToken: "tok", confirmed: false };
  const running = view({ shift: [seat] }, new Date("2026-11-15T23:00:00+07:00"));
  expect(running.main.lines[0]).toMatch(/^วันที่ 7 จาก 7/);
  expect(running.main.action.href).toBe("/shift/join/tok");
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

test("nobody yet: one next step", () => {
  const { main, kind, also, past } = view({});
  expect(kind).toBe("next");
  expect(main.action.href).toMatch(/^\/shift-high\?/);
  expect(main.lines[0]).not.toContain("|");
  expect([also, past]).toEqual([[], []]);
});

test("a failed lookup never reads as no program", () => {
  expect(view({ incomplete: true }).kind).toBe("unknown");
  expect(view({ incomplete: true, elemental: true }).kind).toBe("unknown");
  expect(view({ incomplete: true, roles: ["admin"] }).kind).toBe("program");
});

test("the next session skips days off and the New Year holiday", () => {
  expect(nextHighSession(NOW)).toBe("พ. 23 ธ.ค. 19:00 น.");
  expect(nextHighSession(new Date("2026-12-23T19:30:00+07:00"))).toContain("23 ธ.ค.");
  expect(nextHighSession(new Date("2026-12-23T20:01:00+07:00"))).toContain("26 ธ.ค.");
  expect(nextHighSession(new Date("2026-12-27T12:00:00+07:00"))).toContain("4 ม.ค.");
  expect(nextHighSession(new Date("2027-03-01T12:00:00+07:00"))).toBeNull();
});

test("no case links to the Island or uses an em dash", () => {
  for (const key of Object.keys(ME_DEMO_CASES)) {
    const { facts, now } = meDemo(key);
    const drawn = JSON.stringify(meView(facts, now));
    expect(drawn).not.toMatch(/island|เกาะ|—/i);
  }
});
