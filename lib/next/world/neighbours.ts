import type { Problem, Project, Team, World } from "../types";
import { annoyancesFor, settingOf } from "../problems/content";
import { makerGuide } from "../problems/guide";
import { CHECK_ITEMS, DECIDE_WHY, SKETCH_WHY, TRIAL_LINES, WHY_THIS } from "../problems/reasons";
import { opensFor } from "../proof";
import type { ActionName, Actions } from "./reduce";
import { Refused } from "./define";
import { dayOf, daysBetween, weekdayOf } from "./dates";
import { lastHandover, liveProjectOf, openRequestOf, personOf, placeOf, stageOf, trialIsOver } from "./select";
import { SAMPLE_SKETCHES } from "./sketch-shapes";
import { CHANGED, PAPER_TRY } from "./ours";
import { startingTool } from "./tools";

/**
 * The rest of the town lives on. Each new day, every team you aren't playing takes its next
 * real step, and owners you aren't playing answer them, through the same actions as everyone else.
 * So what you see in the morning really happened in this world.
 */
type Act = <Name extends ActionName>(by: string, name: Name, input: Actions[Name]) => string | undefined;

/** The people whose turns belong to whoever holds the phone. */
const PLAYED_TEAM = "t-orange";
const PLAYED_OWNERS = new Set(["nuan", "pen"]);

/** The same day in the same town always goes the same way. 0 to 1. */
function luck(world: World, key: string): number {
  let n = 2166136261;
  for (const letter of `${dayOf(world.now)}|${key}`) n = Math.imul(n ^ letter.charCodeAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 15), 2246822507);
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296;
}
const pick = <T>(list: readonly T[], at: number): T => list[Math.min(list.length - 1, Math.floor(at * list.length))];

export function liveOneDay(world: World, act: Act): void {
  const others = world.teams.filter((team) => team.id !== PLAYED_TEAM);
  for (const team of others) attempt(() => teamDay(world, team, act));
  attempt(() => ownersDay(world, act));
}

/** A step that the town refuses is simply not taken today. */
function attempt(step: () => void): void {
  try {
    step();
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
  }
}

function teamDay(world: World, team: Team, act: Act): void {
  const project = liveProjectOf(world, team.id);
  if (!project) return lookForNext(world, team, act);
  const problem = world.problems.find((item) => item.id === project.problemId)!;
  const [first, second] = team.memberIds;
  const guide = makerGuide(problem);
  const chance = luck(world, project.id);
  const id = { projectId: project.id };
  switch (stageOf(world, project)) {
    case "talk":
      act(second ?? first, "logTalk", { ...id, who: team.memberIds, asked: guide.ask.slice(0, 2), heard: [pick(guide.heard, chance), pick(guide.heard, (chance + 0.5) % 1)].filter((line, at, all) => all.indexOf(line) === at) });
      break;
    case "visit":
      act(first, "logVisit", { ...id, who: team.memberIds, label: guide.count, count: 2 + Math.floor(chance * 8), minutes: 20 });
      break;
    case "sketch":
      act(second ?? first, "shareSketches", { ...id, two: SAMPLE_SKETCHES });
      break;
    case "choosing": {
      const why = pick(SKETCH_WHY, chance);
      act(problem.ownerId, "answerSketch", { ...id, cannotUseId: project.sketches[chance < 0.65 ? 1 : 0].id, whyId: why.id, why: why.text });
      break;
    }
    case "build":
      act(first, "saveDraft", { ...id, tool: startingTool(project, guide.tool) });
      act(first, "handOver", { ...id, who: team.memberIds, whatToTry: (project.draft?.paper ? PAPER_TRY : guide.tryThis)[0] });
      break;
    case "agree":
      act(problem.ownerId, "agreeTrial", { ...id, task: lastHandover(project)!.whatToTry, startDate: dayOf(world.now), days: 5, line: pick(TRIAL_LINES, chance).text });
      break;
    case "trying":
      tryIt(world, project, problem, chance, act);
      break;
    case "fixing": {
      const last = lastHandover(project)!;
      act(first, "saveDraft", { ...id, tool: { ...last.tool, big: true } });
      act(first, "handOver", { ...id, who: team.memberIds, whatToTry: last.whatToTry, changed: CHANGED[0] });
      break;
    }
    default:
      break;
  }
}

function tryIt(world: World, project: Project, problem: Problem, chance: number, act: Act): void {
  const id = { projectId: project.id };
  const today = dayOf(world.now);
  if (!trialIsOver(world, project)) {
    const result = chance < 0.72 ? "used" : chance < 0.9 ? "stuck" : "notUsed";
    const tool = lastHandover(project)!.tool;
    const taps = result === "used" ? 3 + Math.floor(chance * 6) : result === "stuck" ? 1 : 0;
    for (let tap = 0; tap < taps; tap += 1) {
      const at = (tap + chance) % 1;
      if (tool.paper) act(problem.ownerId, "toolTap", { ...id, tap: { do: "sheet" } });
      else if (tool.kind === "board") act(problem.ownerId, "toolTap", { ...id, tap: { do: "add", who: pick(tool.who, at), what: [pick(tool.what, at)] } });
      else if (tool.kind === "answers") act(problem.ownerId, "toolTap", { ...id, tap: { do: "open", q: pick(tool.pairs, at).q } });
      else if (tool.kind === "counter") act(problem.ownerId, "toolTap", { ...id, tap: { do: "count", item: pick(tool.items, at), by: 1 } });
      else act(problem.ownerId, "toolTap", { ...id, tap: { do: "tick", item: tool.items[tap % tool.items.length] } });
    }
    act(problem.ownerId, "logTryDay", { ...id, date: today, result });
    if (problem.days.includes(weekdayOf(today))) {
      act(problem.ownerId, "markDay", { problemId: problem.id, date: today, times: Math.max(0, Math.round(problem.timesPerDay * (result === "used" ? 0.45 : 0.9))) });
    }
    if (!trialIsOver(world, project)) return;
  }
  const version = lastHandover(project)!.version;
  const days = project.tryDays.filter((day) => day.version === version);
  const good = days.filter((day) => day.result === "used").length;
  const choice = good * 2 >= days.length && good > 0 ? "keep" : version < 2 ? "fix" : "stop";
  const why = pick(DECIDE_WHY[choice], chance);
  act(problem.ownerId, "decide", { ...id, choice, whyId: why.id, why: why.text });
}

/** A free team asks for something, but always leaves at least one open problem for the team you play. */
function lookForNext(world: World, team: Team, act: Act): void {
  if (openRequestOf(world, team.id) || luck(world, `look-${team.id}`) < 0.35) return;
  const taken = new Set(world.requests.filter((request) => ["checking", "held", "withPartner"].includes(request.state)).map((request) => request.problemId));
  const open = world.problems.filter((problem) => problem.state === "open" && !problem.needs.length && !problem.tipId && !taken.has(problem.id) && !PLAYED_OWNERS.has(problem.ownerId));
  if (open.length < 2) return;
  const problem = open[0];
  if (daysBetween(problem.postedAt, world.now) < 1 || !opensFor(world, team.id, problem).open) return;
  const chance = luck(world, team.id);
  const why = pick(WHY_THIS, chance);
  const requestId = act(team.memberIds[0], "askForProblem", {
    problemId: problem.id, guess: "น่าจะติดตรงช่วงที่ยุ่งที่สุด", whyId: why.id, whyLine: why.text, ask: "watch20", meet: { date: dayOf(world.now), time: "14:30" },
  });
  if (!requestId) return;
  act("nan", "checkRequest", { requestId, answer: "pass", items: Object.fromEntries(CHECK_ITEMS.map((item) => [item.id, true])) });
  act(problem.ownerId, "answerRequest", { requestId, answer: "yes" });
}

/** Now and then someone in the town says out loud what has been bothering them. */
function ownersDay(world: World, act: Act): void {
  const openCount = world.problems.filter((problem) => problem.state === "open" && !problem.needs.length).length;
  if (openCount >= 3 || luck(world, "owners") < (openCount < 2 ? 0 : 0.5)) return;
  const free = world.people.filter((person) => {
    if (person.role !== "partner" || PLAYED_OWNERS.has(person.id) || placeOf(world, person.placeId)?.behindGate) return false;
    if (world.tips.some((tip) => tip.toId === person.id && tip.state === "new")) return false;
    return !world.problems.some((problem) => problem.ownerId === person.id && problem.state !== "closed");
  });
  if (!free.length) return;
  const chance = luck(world, "who");
  const owner = personOf(world, pick(free, chance).id)!;
  const told = new Set(world.problems.map((problem) => problem.kindId));
  const fresh = annoyancesFor(settingOf(placeOf(world, owner.placeId)?.kind)).filter((item) => !told.has(item.id));
  if (!fresh.length) return;
  const item = pick(fresh, luck(world, "what"));
  act(owner.id, "postProblem", {
    kindId: item.id, title: item.label, days: [1, 2, 3, 4, 5], timesPerDay: 2 + Math.floor(chance * 6), minutesEach: 5, bahtEach: 0,
    today: item.today[0].text, freeTimes: ["afternoon"],
  });
}
