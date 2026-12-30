import type { Need, Person, Problem, Project, Request, Team, World } from "../types";
import { opensFor } from "../proof";
import { liveProjectOf, openRequestOf, projectForProblem } from "../world/select";

/** What a problem's page offers the person looking at it. One state at a time, each with a next step. */
export type AskState =
  | { kind: "look" }
  | { kind: "mine" }
  | { kind: "noTeam" }
  | { kind: "ask"; team: Team; again?: Request }
  | { kind: "needs"; missing: Need[] }
  | { kind: "busy"; project: Project }
  | { kind: "askedElsewhere"; request: Request }
  | { kind: "checking"; request: Request }
  | { kind: "withOwner"; request: Request }
  | { kind: "held"; team: Team; request: Request }
  | { kind: "declined"; request: Request }
  | { kind: "ours"; project: Project }
  | { kind: "taken"; project?: Project }
  | { kind: "finished"; project?: Project };

export function askState(world: World, me: Person | undefined, problem: Problem): AskState {
  const team = world.teams.find((item) => me && item.memberIds.includes(me.id));
  const project = projectForProblem(world, problem.id);
  if (problem.state === "closed") return { kind: "finished", project };
  if (project && team && project.teamId === team.id) return { kind: "ours", project };
  if (problem.state === "taken") return { kind: "taken", project };
  if (me?.id === problem.ownerId) return { kind: "mine" };
  if (me?.role !== "maker") return { kind: "look" };
  if (!team) return { kind: "noTeam" };

  const last = world.requests.filter((request) => request.problemId === problem.id && request.teamId === team.id).at(-1);
  if (last?.state === "checking") return { kind: "checking", request: last };
  if (last?.state === "withPartner") return { kind: "withOwner", request: last };
  if (last?.state === "held") return { kind: "held", team, request: last };

  const running = liveProjectOf(world, team.id);
  if (running) return { kind: "busy", project: running };
  const waiting = openRequestOf(world, team.id);
  if (waiting) return { kind: "askedElsewhere", request: waiting };
  if (last?.state === "declined") return { kind: "declined", request: last };
  const opens = opensFor(world, team.id, problem);
  return opens.open ? { kind: "ask", team } : { kind: "needs", missing: opens.missing };
}
