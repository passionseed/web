import type { World } from "../../types";
import { reduce, type ActionName, type Actions } from "../../world/reduce";
import { createWorld } from "../../world/seed";
import { SAMPLE_SKETCHES } from "../../world/sketch-shapes";
import { dayOf } from "../../world/dates";
import { liveProjectOf, problemOf, projectOf, stageOf } from "../../world/select";
import { turnOf, waitingFor } from "../../world/waiting";
import { makerGuide } from "../guide";
import { newTipFor, tipTargets } from "../tips";

let world: World;
function act<Name extends ActionName>(by: string, name: Name, input: Actions[Name]): string {
  const result = reduce(world, by, name, input);
  if (!result.outcome.ok) throw new Error(result.outcome.why);
  world = result.world;
  return result.outcome.id ?? "";
}
const ALL = { place: true, together: true, parents: true, contact: true, words: true };
const post = (by: string, tipId?: string) =>
  act(by, "postProblem", {
    kindId: "wrong-table", title: "จดออเดอร์ไม่ทัน ส่งผิดโต๊ะ", days: [1, 2, 3], timesPerDay: 3, minutesEach: 5, bahtEach: 0, today: "จำเอา ไม่ได้จด", freeTimes: ["afternoon"], tipId,
  });
function begin(owner: string, problemId: string): string {
  const requestId = act("mind", "askForProblem", { problemId, guess: "คนสั่งพร้อมกัน", whyId: "seen", whyLine: "เคยเจอ", ask: "talk10", meet: { date: dayOf(world.now), time: "14:30" } });
  act("nan", "checkRequest", { requestId, answer: "pass", items: ALL });
  return act(owner, "answerRequest", { requestId, answer: "yes" });
}
function learn(projectId: string) {
  act("mind", "logTalk", { projectId, who: ["mind", "te"], asked: ["last"], heard: ["มือเปียก"] });
  act("mind", "logVisit", { projectId, who: ["mind", "te"], label: "เดินกลับ", count: 3, minutes: 20 });
}
function tryAndKeep(owner: string, projectId: string) {
  act("mind", "handOver", { projectId, who: ["mind"], whatToTry: "รับออเดอร์แล้วกดเลขโต๊ะก่อน" });
  act(owner, "agreeTrial", { projectId, task: "ลอง", startDate: dayOf(world.now), days: 1, line: "น้อยลงครึ่งหนึ่ง" });
  act(owner, "logTryDay", { projectId, date: world.now, result: "used" });
  act(owner, "decide", { projectId, choice: "keep", whyId: "fewer", why: "เจอน้อยลงจริง" });
}

describe("บอกต่อ", () => {
  let first: string;
  beforeEach(() => {
    world = createWorld();
    first = begin("nuan", post("nuan"));
    learn(first);
    act("mind", "shareSketches", { projectId: first, two: SAMPLE_SKETCHES });
    act("nuan", "answerSketch", { projectId: first, cannotUseId: projectOf(world, first)!.sketches[1].id, whyId: "hands", why: "มือเปื้อน" });
    act("mind", "saveDraft", { projectId: first, tool: makerGuide(problemOf(world, projectOf(world, first)!.problemId)!).tool });
  });

  it("is only for something that was kept", () => {
    expect(() => act("nuan", "tellOwner", { projectId: first, toId: "pen" })).toThrow();
  });

  it("goes from the first shop's keep to the second shop's own keep", () => {
    tryAndKeep("nuan", first);
    // The other food seller first. Someone else in the town may be free by then too.
    expect(tipTargets(world, projectOf(world, first)!)[0].person.id).toBe("pen");

    const tipId = act("nuan", "tellOwner", { projectId: first, toId: "pen" });
    // First ป้านวล's answer lands on the makers' record, then it's the next shop.
    expect(turnOf(world)?.personId).toBe("mind");
    act("mind", "sawRecord", { makerId: "mind" });
    expect(turnOf(world)?.personId).toBe("pen");
    expect(waitingFor(world, "pen")).toMatchObject({ id: tipId, href: "/next/partner" });
    expect(tipTargets(world, projectOf(world, first)!).map((target) => target.person.id)).not.toContain("pen");

    const problemId = post("pen", tipId);
    expect(newTipFor(world, "pen")).toBeUndefined();
    expect(waitingFor(world, "mind")).toMatchObject({ id: `wanted-${problemId}`, href: `/next/problems/${problemId}` });

    // Our team still checks before the first visit.
    const requestId = act("mind", "askForProblem", { problemId, guess: "น่าจะเหมือนกัน", whyId: "seen", whyLine: "เคยเจอ", ask: "talk10", meet: { date: dayOf(world.now), time: "14:30" } });
    expect(() => act("pen", "answerRequest", { requestId, answer: "yes" })).toThrow();
    act("nan", "checkRequest", { requestId, answer: "pass", items: ALL });
    const second = act("pen", "answerRequest", { requestId, answer: "yes" });

    const project = projectOf(world, second)!;
    expect(project.fromProjectId).toBe(first);
    expect(project.draft).toEqual(projectOf(world, first)!.handovers.at(-1)!.tool);
    expect(stageOf(world, project)).toBe("talk");
    learn(second);
    // The real thing is ready to try, so there is nothing to sketch.
    expect(stageOf(world, projectOf(world, second)!)).toBe("build");
    tryAndKeep("pen", second);
    expect(stageOf(world, projectOf(world, second)!)).toBe("kept");
    // What the second shop does never shows up in the first one's numbers.
    expect(projectOf(world, first)!.tryDays).toHaveLength(1);
  });

  it("lets the second owner say no, and lets another team take it from scratch", () => {
    tryAndKeep("nuan", first);
    const tipId = act("nuan", "tellOwner", { projectId: first, toId: "pen" });
    act("pen", "passTip", { tipId });
    expect(waitingFor(world, "pen")?.id).toMatch(/^post-/);
    expect(turnOf(world)?.personId).not.toBe("pen");
    expect(() => act("pen", "passTip", { tipId })).toThrow();
    // Someone else's tip can't be used to jump the line.
    const problemId = post("pen", tipId);
    expect(problemOf(world, problemId)!.tipId).toBeUndefined();
    const second = begin("pen", problemId);
    expect(projectOf(world, second)!.fromProjectId).toBeUndefined();
    expect(liveProjectOf(world, "t-orange")).toBeDefined();
  });
});
