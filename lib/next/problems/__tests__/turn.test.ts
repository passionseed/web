import type { World } from "../../types";
import { play, type ActionName, type Actions } from "../../world/reduce";
import { createWorld } from "../../world/seed";
import { addDays, dayOf } from "../../world/dates";
import { box } from "../../world/sketch-shapes";
import { waitingFor } from "../../world/waiting";
import { askState } from "../askState";
import { makerGuide } from "../guide";
import { canSeeProblem } from "../hold";
import { ownerMoves, turnFor } from "../turn";

let world: World;
let problemId: string;
const act = <Name extends ActionName>(by: string, name: Name, input: Actions[Name]) => play(world, by, name, input) ?? "";
const problem = () => world.problems.find((item) => item.id === problemId)!;
const person = (id: string) => world.people.find((item) => item.id === id)!;
const turn = () => turnFor(world, problem()).kind;
const seen = (id: string) => askState(world, person(id), problem()).kind;
const pass = (count = 1) => { for (let day = 0; day < count; day += 1) act("nuan", "passDay", {}); };

const ALL = { place: true, together: true, parents: true, contact: true, words: true };
const ask = (maker = "mind") =>
  act(maker, "askForProblem", {
    problemId, guess: "คนสั่งพร้อมกัน", whyId: "seen", whyLine: "เคยเจอ", ask: "talk10", meet: { date: addDays(dayOf(world.now), 1), time: "14:30" },
  });

/** From an accepted request to a thing in the owner's hands. */
function toHandover(projectId: string) {
  act("mind", "logTalk", { projectId, who: ["mind", "te"], asked: ["last"], heard: ["มือเปียก"] });
  act("mind", "logVisit", { projectId, who: ["mind", "te"], label: "เดินกลับ", count: 3, minutes: 20 });
  expect(turn()).toBe("drawing");
  act("mind", "shareSketches", { projectId, two: [{ label: "แบบที่ 1", strokes: [box(10, 10, 50, 50)] }, { label: "แบบที่ 2", strokes: [box(10, 10, 90, 50)] }] });
  expect(turn()).toBe("sketches");
  const project = world.projects.find((item) => item.id === projectId)!;
  act("nuan", "answerSketch", { projectId, cannotUseId: project.sketches[0].id, whyId: "hands", why: "มือเปื้อน" });
  expect(turn()).toBe("making");
  act("mind", "saveDraft", { projectId, tool: makerGuide(problem()).tool });
  act("mind", "handOver", { projectId, who: ["mind"], whatToTry: "รับออเดอร์แล้วกดเลขโต๊ะก่อน" });
  expect(turn()).toBe("agree");
}

beforeEach(() => {
  world = createWorld();
  problemId = act("nuan", "postProblem", {
    kindId: "wrong-table", title: "จดออเดอร์ไม่ทัน ส่งผิดโต๊ะ", days: [1, 2, 3], timesPerDay: 3, minutesEach: 5, bahtEach: 0, today: "จำเอา ไม่ได้จด", freeTimes: ["afternoon"],
  });
});

describe("the owner's one thing", () => {
  it("plays from a new problem to a fix and then a keep", () => {
    expect(turn()).toBe("open");
    const requestId = ask();
    expect(turn()).toBe("interest");
    act("nan", "checkRequest", { requestId, answer: "pass", items: ALL });
    expect(turn()).toBe("asked");
    const projectId = act("nuan", "answerRequest", { requestId, answer: "yes" });
    expect(turn()).toBe("meet");
    toHandover(projectId);

    act("nuan", "agreeTrial", { projectId, task: "ลอง", startDate: addDays(dayOf(world.now), 1), days: 5, line: "ครึ่งหนึ่ง" });
    expect(turn()).toBe("tryLater");
    pass();
    expect(turn()).toBe("tryToday");
    act("nuan", "logTryDay", { projectId, date: world.now, result: "used" });
    expect(turn()).toBe("tryLater");
    // Three days go by with nothing written down. She can still decide.
    pass(5);
    expect(turn()).toBe("decide");
    act("nuan", "decide", { projectId, choice: "fix", whyId: "small", why: "ตัวเล็ก" });
    expect(turn()).toBe("fixing");

    act("mind", "saveDraft", { projectId, tool: { ...makerGuide(problem()).tool, big: !makerGuide(problem()).tool.big } });
    act("mind", "handOver", { projectId, who: ["mind"], whatToTry: "รับออเดอร์แล้วกดเลขโต๊ะก่อน" });
    expect(turn()).toBe("agree");
    act("nuan", "agreeTrial", { projectId, task: "ลอง", startDate: dayOf(world.now), days: 1, line: "ครึ่งหนึ่ง" });
    expect(turn()).toBe("tryToday");
    act("nuan", "logTryDay", { projectId, date: world.now, result: "used" });
    // One day agreed and written down: no waiting until tomorrow.
    expect(turn()).toBe("decide");
    act("nuan", "decide", { projectId, choice: "keep", whyId: "fewer", why: "น้อยลง" });
    expect(turn()).toBe("kept");
    expect(seen("mind")).toBe("finished");
  });

  it("books another day only after our team has looked again", () => {
    const requestId = ask();
    act("nan", "checkRequest", { requestId, answer: "pass", items: ALL });
    act("nuan", "answerRequest", { requestId, answer: "otherTime", meet: { date: addDays(dayOf(world.now), 3), time: "09:30" } });
    expect(turn()).toBe("interest");
    expect(seen("mind")).toBe("checking");
    act("nan", "checkRequest", { requestId, answer: "pass", items: ALL });
    expect(turn()).toBe("meet");
    expect(seen("mind")).toBe("ours");
  });

  it("can stop before anything is built, and can take an open problem down", () => {
    const requestId = ask();
    act("nan", "checkRequest", { requestId, answer: "pass", items: ALL });
    const projectId = act("nuan", "answerRequest", { requestId, answer: "yes" });
    act("nuan", "decide", { projectId, choice: "stop", whyId: "no-time", why: "ไม่มีเวลา" });
    expect(turn()).toBe("stopped");

    problemId = act("nuan", "postProblem", { kindId: "fake-slip", title: "บอกว่าโอนแล้ว แต่เงินไม่เข้า", days: [1], timesPerDay: 1, minutesEach: 0, bahtEach: 100, today: "", freeTimes: ["morning"] });
    act("nuan", "takeDown", { problemId });
    expect(turn()).toBe("down");
    expect(seen("mind")).toBe("finished");
  });

  it("shows the bar the same thing as the page, for every owner in the town", () => {
    for (const owner of world.people.filter((item) => item.role === "partner")) {
      const moves = world.problems.filter((item) => item.ownerId === owner.id && ownerMoves(turnFor(world, item)));
      const waiting = waitingFor(world, owner.id);
      if (moves.length) expect(waiting?.id).not.toMatch(/^post-/);
      else expect(waiting?.id ?? "post-").toMatch(/^post-/);
    }
  });
});

describe("words an owner typed", () => {
  const postTyped = (over: Partial<Actions["postProblem"]> = {}) =>
    (problemId = act("nuan", "postProblem", {
      kindId: "other", title: "ลูกค้าลืมร่มทุกวันฝนตก", days: [1], timesPerDay: 1, minutesEach: 0, bahtEach: 0, today: "", freeTimes: ["morning"], ...over,
    }));

  it("stay with the owner and our team until พี่แนน has read them", () => {
    postTyped();
    expect(turn()).toBe("reading");
    expect(canSeeProblem(world, problem(), "mind")).toBe(false);
    expect(canSeeProblem(world, problem(), undefined)).toBe(false);
    expect(canSeeProblem(world, problem(), "nuan") && canSeeProblem(world, problem(), "nan")).toBe(true);
    expect(world.events.some((event) => event.line.includes("ร่ม"))).toBe(false);
    expect(waitingFor(world, "mind")?.href).not.toContain(problemId);
    expect(() => ask()).toThrow();
    expect(waitingFor(world, "nan")?.id).toBe(`hold-${problemId}`);
    act("nan", "checkWords", { ref: { in: "title", id: problemId }, answer: "pass" });
    expect(turn()).toBe("open");
    expect(seen("mind")).toBe("ask");
  });

  it("go back to the owner when our team doesn't pass them on", () => {
    postTyped();
    act("nan", "checkWords", { ref: { in: "title", id: problemId }, answer: "hide" });
    expect(turn()).toBe("rewrite");
    expect(waitingFor(world, "nuan")).toMatchObject({ line: expect.stringContaining("เขียน") });
    expect(canSeeProblem(world, problem(), "mind")).toBe(false);
    act("nuan", "takeDown", { problemId });
    expect(waitingFor(world, "nan")).toBeUndefined();
  });

  it("are caught in a changed title and in a typed 'today' too", () => {
    postTyped({ kindId: "wrong-table", title: "โทรหาป้า", today: "จำเอา ไม่ได้จด" });
    expect(turn()).toBe("reading");
    postTyped({ kindId: "wrong-table", title: "จดออเดอร์ไม่ทัน ส่งผิดโต๊ะ", today: "ให้หลานช่วย" });
    expect(turn()).toBe("reading");
    postTyped({ kindId: "wrong-table", title: "จดออเดอร์ไม่ทัน ส่งผิดโต๊ะ", today: "จำเอา ไม่ได้จด" });
    expect(turn()).toBe("open");
  });
});

describe("what a team sees on a problem", () => {
  it("goes back to the team with the reason when our team holds it, and can be sent again", () => {
    expect(seen("mind")).toBe("ask");
    const requestId = ask();
    expect(seen("mind")).toBe("checking");
    act("nan", "checkRequest", { requestId, answer: "hold", items: {}, note: "รอที่บ้านตอบก่อน" });
    expect(seen("mind")).toBe("held");
    expect(turn()).toBe("open");
    ask();
    expect(seen("mind")).toBe("checking");
  });

  it("gives a team that was turned down, or one that took it back, somewhere to go", () => {
    const requestId = ask();
    act("mind", "withdrawRequest", { requestId });
    expect(seen("mind")).toBe("ask");
    const again = ask();
    act("nan", "checkRequest", { requestId: again, answer: "pass", items: ALL });
    act("nuan", "answerRequest", { requestId: again, answer: "no", reason: "ช่วงนี้ยุ่ง" });
    expect(seen("mind")).toBe("declined");
    expect(turn()).toBe("open");
  });

  it("takes no answer as a no once the day has passed, and nobody has to chase", () => {
    const requestId = ask();
    act("nan", "checkRequest", { requestId, answer: "pass", items: ALL });
    pass();
    expect(turn()).toBe("asked");
    pass();
    expect(turn()).toBe("open");
    expect(seen("mind")).toBe("declined");
    expect(waitingFor(world, "nuan")).toBeUndefined();
  });

  it("won't let our team clear a day that has already passed", () => {
    const requestId = ask();
    pass(2);
    expect(() => act("nan", "checkRequest", { requestId, answer: "pass", items: ALL })).toThrow("วันนัดผ่านไปแล้ว");
    act("nan", "checkRequest", { requestId, answer: "hold", items: {}, note: "เลือกวันใหม่" });
    expect(seen("mind")).toBe("held");
  });

  it("knows who is only looking, who is busy and what is locked", () => {
    expect(seen("nuan")).toBe("mine");
    expect(seen("mae")).toBe("look");
    expect(askState(world, undefined, problem()).kind).toBe("look");
    expect(seen("gap")).toBe("busy");
    const locked = world.problems.find((item) => item.needs.length && item.state === "open")!;
    expect(askState(world, person("mind"), locked).kind).toBe("needs");
  });
});
