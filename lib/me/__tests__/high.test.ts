import { highFromTeam, type TeamFacts } from "@/lib/me/high";
import { mentorFromLoop, mentorFromTeams } from "@/lib/me/mentor";
import { meDemo } from "@/lib/me/demo";
import { SAMPLE_NOW, SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";
import type { Submission } from "@/lib/shift-high/teams";

const NOW = new Date("2027-01-12T17:00:00+07:00");
const person = (id: string) => ({ id, name: id, avatarUrl: null, joinedAt: "2027-01-05T20:00:00+07:00" });
const answer = (over: Partial<Submission>): Submission => ({
  id: "x",
  teamId: "t",
  station: 3,
  whiteboardId: "b",
  submittedBy: "bee",
  submittedAt: "2027-01-11T20:00:00+07:00",
  status: "pending",
  reviewedBy: null,
  reviewedAt: null,
  note: null,
  ...over,
});
const FACTS: TeamFacts = {
  team: { id: "t", name: "A", project: "P", whiteboardId: "b", station: 3, dangerSince: null, dangerNote: null, inviteToken: "i", createdAt: "2027-01-04T20:00:00+07:00" },
  shipSeed: 1,
  viewerId: "me",
  people: [person("me"), person("bee")],
  answers: [answer({ station: 2, status: "approved", reviewedAt: "2027-01-10T19:00:00+07:00" })],
  sentBackElement: null,
  boardEdits: [],
  discord: null,
};
const home = (over: Partial<TeamFacts> = {}) => highFromTeam({ ...FACTS, ...over }, "S", NOW);

describe("this week, on today's tables", () => {
  test("working: the station's own first step, why, and the team's board", () => {
    const { week, help } = home();
    expect(week.task).not.toBe("");
    expect(week.why).not.toBeNull();
    expect(week.action?.href).toBe("/whiteboard/b");
    expect(help?.where).toBe("สถานี 3");
  });

  test("sent back: the mentor's words, and the board at that answer; the note isn't said twice", () => {
    const { week, note } = home({ answers: [answer({ status: "returned", note: "Q" })], sentBackElement: "el/1" });
    expect(week.sentBack).toBe("Q");
    expect(week.action?.href).toBe("/whiteboard/b?focus=el%2F1");
    expect(note).toBeNull();
  });

  test("waiting: says so, and works one station ahead", () => {
    const { week, help } = home({ answers: [answer({})] });
    expect(week.status).toContain("รอพี่ตรวจ");
    expect(help?.where).toBe("สถานี 4");
  });

  test("alone: inviting comes first", () => {
    const { week } = home({ people: [person("me")], answers: [] });
    expect(week.invite).toBe("/shift-high/team/join/i");
    expect(week.action).toBeNull();
  });

  test("no board: the team page makes one", () => {
    expect(home({ team: { ...FACTS.team, whiteboardId: null } }).week.action?.href).toBe("/shift-high/team");
  });

  test("done: no station help left", () => {
    const { week, help, ship } = home({ team: { ...FACTS.team, station: 12 }, answers: [answer({ station: 12, status: "approved" })] });
    expect(ship.finished).toBe(true);
    expect(week.status).toContain("ผ่านครบ 12");
    expect(help).toBeNull();
  });
});

test("the latest review note is shown with the question it answers", () => {
  const { note } = home({ answers: [answer({ station: 2, status: "approved", note: "N" })] });
  expect(note).toMatchObject({ kind: "review", station: 2, text: "N" });
});

test("lately: teammates and mentors, newest first, never the viewer, nothing older than two weeks", () => {
  const { lately } = home({
    answers: [answer({}), answer({ submittedBy: "me", station: 2, status: "approved", reviewedAt: "2027-01-10T19:00:00+07:00" })],
    boardEdits: [
      { userId: "bee", at: "2027-01-12T10:00:00+07:00" },
      { userId: "me", at: "2027-01-12T11:00:00+07:00" },
      { userId: "gone", at: "2027-01-12T12:00:00+07:00" },
    ],
  });
  expect(lately.map((l) => `${l.who} ${l.text}`)).toEqual(["bee เขียนบนบอร์ดทีม", "bee ส่งคำตอบสถานี 3", "พี่ ให้ผ่านสถานี 2", "bee เข้าทีม"]);
  expect(highFromTeam({ ...FACTS, answers: [answer({})] }, null, new Date("2027-03-01T12:00:00+07:00")).lately).toEqual([]);
});

test("the AI prompt has the project and the checks, no names, and asks the AI not to do the work", () => {
  const prompt = home().help?.prompt ?? "";
  expect(prompt).toContain("โปรเจกต์ของทีม: P");
  expect(prompt).toContain("ห้ามเขียนคำตอบ");
  expect(prompt).not.toContain("bee");
});

describe("the loop model", () => {
  test("the mentor's one thing leads, with why, a way to send, a time to book and the note in full", () => {
    const high = meDemo("student").view.high!;
    expect(high.week.task).toBe(SAMPLE_TEAMS[0].focus?.text);
    expect(high.week.why).toContain("อ่านไม่ทันคนละแบบ");
    expect(high.week.action?.href).toBe("/shift-high/loop/send");
    expect(high.talk.times.length).toBeGreaterThan(0);
    expect(high.note?.kind).toBe("talk");
    expect(high.help?.activity).not.toBeNull();
  });

  test("after sending, booking is the one thing; once booked, no times are offered", () => {
    expect(meDemo("student-book").view.high?.week.action?.href).toBe("/shift-high/loop/book");
    expect(meDemo("student-talk").view.high?.talk).toMatchObject({ times: [], booked: expect.stringContaining("19:00") });
  });
});

describe("mentors", () => {
  test("the longest wait first; a team that worked ahead shows once, at its lower station", () => {
    const { waiting, stuck } = mentorFromTeams(
      {
        teams: [
          { id: "a", name: "A", station: 3, dangerSince: null, dangerNote: null },
          { id: "b", name: "B", station: 1, dangerSince: "2027-01-10T20:00:00+07:00", dangerNote: "N" },
        ],
        pending: [
          { teamId: "b", station: 1, submittedAt: "2027-01-11T20:00:00+07:00" },
          { teamId: "a", station: 4, submittedAt: "2027-01-09T20:00:00+07:00" },
          { teamId: "a", station: 3, submittedAt: "2027-01-10T20:00:00+07:00" },
          { teamId: "gone", station: 1, submittedAt: "2027-01-01T20:00:00+07:00" },
        ],
        discord: null,
      },
      null,
      [],
      NOW,
    );
    expect(waiting.map((r) => [r.team, r.where])).toEqual([["A", "สถานี 3 จาก 12"], ["B", "สถานี 1 จาก 12"]]);
    expect(stuck.map((r) => r.detail)).toEqual(["N"]);
  });

  test("in the loop each team shows once and opens its brief", () => {
    const { waiting, tonight, stuck } = mentorFromLoop(SAMPLE_TEAMS, null, null, [], new Date(SAMPLE_NOW));
    expect([waiting, tonight, stuck].map((rows) => rows.map((r) => r.key))).toEqual([["d"], ["b"], ["c"]]);
    expect(tonight[0].href).toBe("/shift-high/loop/mentor/b");
  });
});
