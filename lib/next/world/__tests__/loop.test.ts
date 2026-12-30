import type { World } from "../../types";
import { unreadWords } from "../actions/staff";
import { reduce, type ActionName, type Actions } from "../reduce";
import { createWorld } from "../seed";
import { SAMPLE_SKETCHES } from "../sketch-shapes";
import { lastHandover, liveProjectOf, projectOf, stageOf } from "../select";
import { startingTool } from "../tools";
import { canRead, cleanText, whyNotText } from "../text";
import { turnOf, waitingFor } from "../waiting";

/** Plays the town the way the screens do: one person, one action at a time. */
class Player {
  world: World = createWorld();
  do<Name extends ActionName>(by: string, name: Name, input: Actions[Name]): string {
    const { world, outcome } = reduce(this.world, by, name, input);
    if (!outcome.ok) throw new Error(`${by} ${name}: ${outcome.why}`);
    this.world = world;
    return outcome.id ?? "";
  }
  refused<Name extends ActionName>(by: string, name: Name, input: Actions[Name]): string {
    const { world, outcome } = reduce(this.world, by, name, input);
    expect(outcome.ok).toBe(false);
    expect(world).toBe(this.world);
    return outcome.ok ? "" : outcome.why;
  }
}

const ALL_CHECKED = { place: true, time: true, together: true, parents: true };
const BOARD = { kind: "board", title: "ออเดอร์โต๊ะไหน", big: true, who: ["โต๊ะ 1", "โต๊ะ 2"], what: ["เส้นเล็ก", "เส้นใหญ่"] } as const;

const BOARD_TOOL = { ...BOARD, who: [...BOARD.who], what: [...BOARD.what] };

function toHandover(player: Player): { problemId: string; projectId: string } {
  const problemId = player.do("nuan", "postProblem", {
    kindId: "wrong-table", title: "จดออเดอร์ไม่ทัน ส่งผิดโต๊ะ", days: [1, 2, 3, 4, 5], timesPerDay: 5, minutesEach: 5, bahtEach: 50,
    today: "จดใส่กระดาษ เสียบไว้หน้าเตา", freeTimes: ["afternoon"], ownWords: "เหนื่อยใจมาก",
  });
  const requestId = player.do("mind", "askForProblem", { problemId, guess: "น่าจะจำเลขโต๊ะไม่ทัน", whyId: "eat-here", whyLine: "กินร้านนี้บ่อย", ask: "watch20", meet: { date: "2027-01-19", time: "14:30" } });
  player.do("nan", "checkRequest", { requestId, items: ALL_CHECKED, answer: "pass" });
  const projectId = player.do("nuan", "answerRequest", { requestId, answer: "yes" });
  player.do("ploy", "logTalk", { projectId, who: ["mind", "ploy"], asked: ["last-time"], heard: ["คนมาพร้อมกันตอนเที่ยงครึ่ง"] });
  player.do("te", "logVisit", { projectId, who: ["te", "mind"], label: "เดินส่งผิดโต๊ะ", count: 4, minutes: 20 });
  player.do("mind", "shareSketches", { projectId, two: SAMPLE_SKETCHES });
  const [first, second] = projectOf(player.world, projectId)!.sketches;
  player.do("nuan", "answerSketch", { projectId, cannotUseId: second.id, whyId: "wet", why: "กระดาษเปียกน้ำซุป" });
  expect(projectOf(player.world, projectId)!.sketches[0].id).toBe(first.id);
  player.do("te", "saveDraft", { projectId, tool: { ...BOARD, who: [...BOARD.who], what: [...BOARD.what] } });
  player.do("te", "handOver", { projectId, who: ["te"], whatToTry: "รับออเดอร์แล้วกดเลขโต๊ะก่อน" });
  return { problemId, projectId };
}

function oneDayTrial(player: Player, projectId: string, result: "used" | "stuck"): void {
  const today = player.world.now.slice(0, 10);
  player.do("nuan", "agreeTrial", { projectId, task: "กดทุกออเดอร์ตอนเที่ยง", startDate: today, days: 1, line: "ถ้าผิดน้อยลงจะใช้ต่อ" });
  player.do("nuan", "toolTap", { projectId, tap: { do: "add", who: "โต๊ะ 1", what: ["เส้นเล็ก"] } });
  player.do("nuan", "logTryDay", { projectId, date: today, result });
  player.do("nuan", "passDay", {});
}

const gateOf = (world: World, placeId: string) => world.events.some((event) => event.kind === "gateOpened" && event.placeId === placeId && event.teamId === "t-orange");

describe("the starting town", () => {
  const world = createWorld();

  it("is the same every time, so the server and the phone agree", () => {
    expect(createWorld()).toEqual(world);
  });

  it("shows every kind of moment at once", () => {
    const stages = world.projects.map((project) => stageOf(world, project));
    expect(stages).toEqual(["stopped", "kept", "trying", "choosing"]);
    expect(world.problems.filter((problem) => problem.state === "open").length).toBe(3);
  });

  it("starts with something waiting for ป้านวล, and nothing unread", () => {
    expect(turnOf(world)?.personId).toBe("nuan");
    expect(waitingFor(world, "nuan")?.href).toBe("/next/partner");
    expect(unreadWords(world).filter((item) => item.ref.in !== "request")).toEqual([]);
  });

  it("keeps the gate shut for ทีมเรือส้ม", () => {
    expect(gateOf(world, "pier")).toBe(false);
  });
});

describe("the whole loop", () => {
  it("keep: the proof lands, the harder place opens, and nobody is stuck on the way", () => {
    const player = new Player();
    const { problemId, projectId } = toHandover(player);
    expect(turnOf(player.world)?.personId).toBe("nuan");
    oneDayTrial(player, projectId, "used");
    player.do("nuan", "decide", { projectId, choice: "keep", whyId: "less-wrong", why: "ส่งผิดโต๊ะน้อยลง" });
    expect(stageOf(player.world, projectOf(player.world, projectId)!)).toBe("kept");
    expect(player.world.problems.find((problem) => problem.id === problemId)?.state).toBe("closed");
    expect(gateOf(player.world, "pier")).toBe(true);
    expect(gateOf(player.world, "market")).toBe(false);
    expect(liveProjectOf(player.world, "t-orange")).toBeUndefined();
    // The answer first, on her record. Once she has seen it, the place it opened.
    expect(waitingFor(player.world, "mind")?.href).toBe("/next/people/mind");
    player.do("mind", "sawRecord", { makerId: "mind" });
    expect(waitingFor(player.world, "mind")?.placeId).toBe("pier");
    expect(waitingFor(player.world, "mae")?.href).toBe("/next/parent");
  });

  it("fix, then keep: both decisions stay, and the market opens too", () => {
    const player = new Player();
    const { projectId } = toHandover(player);
    oneDayTrial(player, projectId, "stuck");
    player.do("nuan", "decide", { projectId, choice: "fix", whyId: "small", why: "ตัวหนังสือเล็กไป" });
    expect(waitingFor(player.world, "mind")?.id).toContain("fix-");
    // Saying it's fixed isn't fixing it.
    expect(player.refused("te", "handOver", { projectId, who: ["te"], whatToTry: "ส่งครบแล้วค่อยกดเสร็จ" })).toContain("ยังไม่ได้เปลี่ยน");
    player.do("te", "saveDraft", { projectId, tool: { ...BOARD_TOOL, big: false, who: [...BOARD_TOOL.who, "โต๊ะ 3"] } });
    player.do("te", "handOver", { projectId, who: ["te"], whatToTry: "ส่งครบแล้วค่อยกดเสร็จ" });
    const fix = player.world.evidence.filter((line) => line.projectId === projectId && line.kind === "fix").at(-1)!;
    expect(fix.what).toBe("แก้แล้วส่งใหม่: ทำตัวหนังสือเล็กลง ให้เห็นครบในหน้าเดียว · เพิ่ม โต๊ะ 3");
    expect(stageOf(player.world, projectOf(player.world, projectId)!)).toBe("agree");
    oneDayTrial(player, projectId, "used");
    player.do("nuan", "decide", { projectId, choice: "keep", whyId: "less-wrong", why: "ใช้ทันแล้ว" });
    expect(projectOf(player.world, projectId)!.decisions.map((decision) => decision.choice)).toEqual(["fix", "keep"]);
    expect(gateOf(player.world, "market")).toBe(true);
  });

  it("stop: allowed early, stays on the record, and still opens the pier", () => {
    const player = new Player();
    const { projectId } = toHandover(player);
    player.do("nuan", "decide", { projectId, choice: "stop", whyId: "no-time", why: "ไม่มีมือว่างไปกด" });
    expect(stageOf(player.world, projectOf(player.world, projectId)!)).toBe("stopped");
    expect(gateOf(player.world, "pier")).toBe(true);
    expect(gateOf(player.world, "market")).toBe(false);
  });

  it("always says whose turn it is", () => {
    const player = new Player();
    toHandover(player);
    expect(turnOf(player.world)).toBeDefined();
  });
});

describe("what the town refuses", () => {
  it("lets nothing from a maker reach an owner before our team has read it", () => {
    const player = new Player();
    const problemId = player.do("nuan", "postProblem", { kindId: "wrong-table", title: "จดออเดอร์ไม่ทัน ส่งผิดโต๊ะ", days: [1], timesPerDay: 1, minutesEach: 1, bahtEach: 0, today: "", freeTimes: ["morning"], ownWords: "ช่วยที" });
    const requestId = player.do("mind", "askForProblem", { problemId, guess: "เดาไว้ก่อน", whyId: "a", whyLine: "อยากลอง", ask: "talk10", meet: { date: "2027-01-19", time: "09:30" } });
    const request = () => player.world.requests.find((item) => item.id === requestId)!;
    expect(canRead(request().guess, player.world, "nuan")).toBe(false);
    expect(canRead(request().guess, player.world, "nan")).toBe(true);
    expect(canRead(player.world.problems.at(-1)!.ownWords, player.world, "mind")).toBe(false);
    player.refused("nuan", "answerRequest", { requestId, answer: "yes" });
    player.refused("nan", "checkRequest", { requestId, items: { place: true, time: false }, answer: "pass" });
    player.refused("mind", "checkRequest", { requestId, items: ALL_CHECKED, answer: "pass" });
    player.do("nan", "checkRequest", { requestId, items: ALL_CHECKED, answer: "pass" });
    expect(canRead(request().guess, player.world, "nuan")).toBe(true);
  });

  it("holds a team's own typed words until พี่แนน has read them", () => {
    const player = new Player();
    const { projectId } = toHandover(player);
    oneDayTrial(player, projectId, "stuck");
    player.do("nuan", "decide", { projectId, choice: "fix", whyId: "small", why: "ตัวหนังสือเล็กไป" });
    const count = () => player.world.evidence.filter((line) => line.projectId === projectId).length;
    const lines = count();
    player.do("te", "saveDraft", { projectId, tool: { ...BOARD_TOOL, big: false } });
    player.do("te", "handOver", { projectId, who: ["te"], whatToTry: "ลองตอนเที่ยงครึ่งพรุ่งนี้นะ" });
    const project = () => projectOf(player.world, projectId)!;
    // It hasn't arrived: no line on the record, and the owner still has the first version.
    expect(stageOf(player.world, project())).toBe("checking");
    expect(count()).toBe(lines);
    expect(lastHandover(project())?.version).toBe(1);
    expect(turnOf(player.world)?.personId).toBe("nan");
    player.refused("nuan", "agreeTrial", { projectId, task: "x", startDate: player.world.now.slice(0, 10), days: 1, line: "x" });
    player.refused("te", "checkWords", { ref: { in: "handover", projectId }, answer: "pass" });

    const { world: sentBack } = reduce(player.world, "nan", "checkWords", { ref: { in: "handover", projectId }, answer: "hide" });
    expect(stageOf(sentBack, projectOf(sentBack, projectId)!)).toBe("fixing");
    expect(waitingFor(sentBack, "mind")?.id).toContain("fix-");

    player.do("nan", "checkWords", { ref: { in: "handover", projectId }, answer: "pass" });
    expect(stageOf(player.world, project())).toBe("agree");
    expect(player.world.evidence.at(-1)?.kind).toBe("fix");
    player.refused("nan", "checkWords", { ref: { in: "handover", projectId }, answer: "pass" });
  });

  it("needs no extra reading when a team uses our own words", () => {
    const player = new Player();
    const { projectId } = toHandover(player);
    expect(stageOf(player.world, projectOf(player.world, projectId)!)).toBe("agree");
  });

  it("doesn't send a team back to an owner who said no", () => {
    const player = new Player();
    const problemId = player.do("nuan", "postProblem", { kindId: "wrong-table", title: "จดออเดอร์ไม่ทัน ส่งผิดโต๊ะ", days: [1], timesPerDay: 1, minutesEach: 1, bahtEach: 0, today: "", freeTimes: ["afternoon"] });
    const requestId = player.do("mind", "askForProblem", { problemId, guess: "เดาไว้ก่อน", whyId: "a", whyLine: "อยากลอง", ask: "talk10", meet: { date: "2027-01-19", time: "14:30" } });
    player.do("nan", "checkRequest", { requestId, items: ALL_CHECKED, answer: "pass" });
    player.do("nuan", "answerRequest", { requestId, answer: "no", reason: "ช่วงนี้ยุ่งมาก" });
    expect(waitingFor(player.world, "mind")?.href).not.toContain(problemId);
  });

  it("adds nothing for a double tap", () => {
    const player = new Player();
    const { projectId } = toHandover(player);
    oneDayTrial(player, projectId, "used");
    player.do("nuan", "decide", { projectId, choice: "keep", whyId: "x", why: "ดี" });
    const lines = player.world.evidence.length;
    player.refused("nuan", "decide", { projectId, choice: "keep", whyId: "x", why: "ดี" });
    player.refused("te", "handOver", { projectId, who: ["te"], whatToTry: "อีกที" });
    expect(player.world.evidence.length).toBe(lines);
  });

  it("stops the wrong person and the wrong moment", () => {
    const player = new Player();
    const { projectId } = toHandover(player);
    player.refused("mind", "decide", { projectId, choice: "stop", whyId: "x", why: "ไม่เอา" });
    player.refused("boom", "logTalk", { projectId, who: ["boom"], asked: [], heard: ["x"] });
    player.refused("nuan", "decide", { projectId, choice: "keep", whyId: "x", why: "ยังไม่ได้ลองเลย" });
    player.refused("mind", "askForProblem", { problemId: player.world.problems.find((p) => p.placeId === "market")!.id, guess: "g", whyId: "w", whyLine: "w", ask: "talk10", meet: { date: "2027-01-19", time: "09:30" } });
  });

  it("never sends one maker alone to meet an adult", () => {
    const player = new Player();
    const problemId = player.do("nuan", "postProblem", { kindId: "wrong-table", title: "จดออเดอร์ไม่ทัน ส่งผิดโต๊ะ", days: [1], timesPerDay: 1, minutesEach: 1, bahtEach: 0, today: "", freeTimes: ["afternoon"] });
    const requestId = player.do("mind", "askForProblem", { problemId, guess: "เดาไว้ก่อน", whyId: "a", whyLine: "อยากลอง", ask: "talk10", meet: { date: "2027-01-19", time: "14:30" } });
    player.do("nan", "checkRequest", { requestId, items: ALL_CHECKED, answer: "pass" });
    const projectId = player.do("nuan", "answerRequest", { requestId, answer: "yes" });
    expect(player.refused("mind", "logTalk", { projectId, who: ["mind"], asked: [], heard: ["x"] })).toContain("สองคน");
    player.do("mind", "logTalk", { projectId, who: ["mind", "te"], asked: [], heard: ["x"] });
  });

  it("builds in the form the owner chose", () => {
    const player = new Player();
    const { projectId } = toHandover(player);
    const project = projectOf(player.world, projectId)!;
    expect(startingTool({ ...project, draft: undefined }, BOARD_TOOL).paper).toBeUndefined();
    const other = { ...project, draft: undefined, sketchAnswer: { ...project.sketchAnswer!, cannotUseId: project.sketches[0].id } };
    expect(startingTool(other, BOARD_TOOL).paper).toBe(true);
  });

  it("counts only the owner's taps as use", () => {
    const player = new Player();
    const { projectId } = toHandover(player);
    player.do("mind", "toolTap", { projectId, tap: { do: "add", who: "โต๊ะ 1", what: ["เส้นเล็ก"] } });
    expect(projectOf(player.world, projectId)!.tool.uses).toEqual({});
    player.do("nuan", "toolTap", { projectId, tap: { do: "add", who: "โต๊ะ 1", what: ["เส้นเล็ก"] } });
    expect(Object.values(projectOf(player.world, projectId)!.tool.uses)).toEqual([1]);
  });

  it("keeps links, phone numbers and handles out of typed words", () => {
    for (const bad of ["ดู www.example.com", "โทร 081 234 5678", "โทร ๐๘๑-๒๓๔-๕๖๗๘", "แอด @someone", "line id abc"]) expect(whyNotText(bad)).not.toBeNull();
    for (const fine of ["ขายวันละ 120 ชาม ชามละ 50 บาท", "เปิด 9.30 ถึง 14.00", "โต๊ะ 1 ถึง 12"]) expect(whyNotText(fine)).toBeNull();
    expect(cleanText("  ก\u202eข \n ค ", 10)).toBe("ก ข ค");
  });
});
