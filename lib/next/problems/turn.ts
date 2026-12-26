import type { Handover, Problem, Project, Request, World } from "../types";
import { dayOf, daysBetween } from "../world/dates";
import { isUp } from "./hold";
import { lastHandover, projectForProblem, requestsFor, stageOf, trialIsOver } from "../world/select";

/**
 * Where an owner's problem is, as the one thing on their screen. Every state a
 * problem can be in has exactly one turn, and every turn says who moves next.
 */
export type Turn =
  // The owner moves next.
  | { kind: "asked"; request: Request }
  | { kind: "sketches"; project: Project }
  | { kind: "agree"; project: Project; handover: Handover }
  | { kind: "tryToday"; project: Project; handover: Handover; day: number }
  | { kind: "decide"; project: Project; handover: Handover }
  | { kind: "rewrite" }
  // Somebody else moves next.
  | { kind: "reading" }
  | { kind: "open" }
  | { kind: "interest" }
  | { kind: "meet"; project: Project }
  | { kind: "drawing"; project: Project }
  | { kind: "making"; project: Project }
  | { kind: "fixing"; project: Project }
  | { kind: "tryLater"; project: Project; handover: Handover; day: number }
  // Finished.
  | { kind: "kept"; project: Project }
  | { kind: "stopped"; project: Project }
  | { kind: "down" };

const OWNER_MOVES: ReadonlySet<Turn["kind"]> = new Set(["asked", "sketches", "agree", "tryToday", "decide", "rewrite"]);

export function ownerMoves(turn: Turn): boolean {
  return OWNER_MOVES.has(turn.kind);
}

function tryingTurn(world: World, project: Project, handover: Handover): Turn {
  const trial = project.trial!;
  const today = dayOf(world.now);
  const day = daysBetween(trial.startDate, today) + 1;
  const written = project.tryDays.some((entry) => entry.date === today && entry.version === trial.version);
  if (trialIsOver(world, project)) return { kind: "decide", project, handover };
  if (day < 1 || written) return { kind: "tryLater", project, handover, day };
  return { kind: "tryToday", project, handover, day };
}

function projectTurn(world: World, project: Project): Turn {
  const stage = stageOf(world, project);
  const handover = lastHandover(project);
  switch (stage) {
    case "kept":
    case "stopped":
      return { kind: stage, project };
    case "talk":
    case "visit":
      return { kind: "meet", project };
    case "sketch":
      return { kind: "drawing", project };
    case "choosing":
      return { kind: "sketches", project };
    case "fixing":
      return { kind: "fixing", project };
    case "agree":
      return handover ? { kind: "agree", project, handover } : { kind: "making", project };
    case "trying":
      return handover && project.trial ? tryingTurn(world, project, handover) : { kind: "making", project };
    default:
      return { kind: "making", project };
  }
}

export function turnFor(world: World, problem: Problem): Turn {
  const project = projectForProblem(world, problem.id);
  if (project) return projectTurn(world, project);
  if (problem.takenDown || problem.state === "closed") return { kind: "down" };
  if (problem.hold?.hidden) return { kind: "rewrite" };
  if (!isUp(problem)) return { kind: "reading" };
  const requests = requestsFor(world, problem.id);
  const request = requests.find((item) => item.state === "withPartner");
  if (request) return { kind: "asked", request };
  if (requests.some((item) => item.state === "checking")) return { kind: "interest" };
  return { kind: "open" };
}

/** The owner's problems, the one that needs them first. */
export function problemsOf(world: World, ownerId: string): Problem[] {
  const weight = (problem: Problem) => {
    const turn = turnFor(world, problem);
    if (ownerMoves(turn)) return 0;
    return turn.kind === "kept" || turn.kind === "stopped" || turn.kind === "down" ? 2 : 1;
  };
  return world.problems
    .filter((problem) => problem.ownerId === ownerId)
    .sort((a, b) => weight(a) - weight(b) || b.postedAt.localeCompare(a.postedAt));
}
