import type { Evidence, Handover, Person, Place, Problem, Project, Request, Stage, Team, Words, World } from "../types";
import { addDays, dayOf, daysBetween } from "./dates";

/** Lookups. They return undefined instead of throwing, so a stale link can show a kind page. */
export const personOf = (world: World, id?: string): Person | undefined => world.people.find((p) => p.id === id);
export const placeOf = (world: World, id?: string): Place | undefined => world.places.find((p) => p.id === id);
export const teamOf = (world: World, id?: string): Team | undefined => world.teams.find((t) => t.id === id);
export const problemOf = (world: World, id?: string): Problem | undefined => world.problems.find((p) => p.id === id);
export const projectOf = (world: World, id?: string): Project | undefined => world.projects.find((p) => p.id === id);

export const nickOf = (world: World, id?: string): string => personOf(world, id)?.nick ?? "";
export const nicksOf = (world: World, ids: string[]): string => ids.map((id) => nickOf(world, id)).filter(Boolean).join(" กับ ");

export function projectForProblem(world: World, problemId: string): Project | undefined {
  return world.projects.filter((project) => project.problemId === problemId).at(-1);
}
export function requestsFor(world: World, problemId: string): Request[] {
  return world.requests.filter((request) => request.problemId === problemId);
}
export function evidenceOf(world: World, projectId: string): Evidence[] {
  return world.evidence.filter((line) => line.projectId === projectId);
}
const unread = (words: Words | undefined): boolean => Boolean(words && !words.checked);

/** The newest version that has arrived. One that พี่แนน is still reading hasn't. */
export function lastHandover(project: Project): Handover | undefined {
  return project.handovers.filter((handover) => !unread(handover.words)).at(-1);
}
export function ownerOf(world: World, project: Project): Person | undefined {
  return personOf(world, problemOf(world, project.problemId)?.ownerId);
}

/** The last day of the trial that's running now, or undefined. */
export function trialEnd(project: Project): string | undefined {
  return project.trial && addDays(project.trial.startDate, project.trial.days - 1);
}

/** A trial may be decided once its last day is over, or as soon as that day has been written down. */
export function trialIsOver(world: World, project: Project): boolean {
  const end = trialEnd(project);
  if (!end) return false;
  const past = daysBetween(end, world.now);
  return past > 0 || (past === 0 && project.tryDays.some((day) => day.date === end && day.version === project.trial!.version));
}

/** Which day of the trial it is: 1 on the start date. 0 before it starts. */
export function trialDay(world: World, project: Project): number {
  if (!project.trial) return 0;
  return Math.max(0, daysBetween(project.trial.startDate, world.now) + 1);
}

/** Where a project is, worked out from what has happened. */
export function stageOf(world: World, project: Project): Stage {
  const last = project.decisions.at(-1);
  if (last?.choice === "keep") return "kept";
  if (last?.choice === "stop") return "stopped";
  const lines = evidenceOf(world, project.id);
  if (!lines.some((line) => line.kind === "talk")) return "talk";
  if (!lines.some((line) => line.kind === "visit")) return "visit";
  if (!project.fromProjectId) {
    if (project.sketches.length < 2) return "sketch";
    if (!project.sketchAnswer) return unread(project.sketchWords) ? "checking" : "choosing";
  if (unread(project.handovers.at(-1)?.words)) return "checking";
  }
  const handover = lastHandover(project);
  if (!handover) return "build";
  if (last?.choice === "fix" && last.at >= handover.at) return "fixing";
  if (project.trial?.version !== handover.version) return "agree";
  return "trying";
}

export const isLive = (stage: Stage): boolean => stage !== "kept" && stage !== "stopped";

/** The team's project that's running now, if any. */
export function liveProjectOf(world: World, teamId: string): Project | undefined {
  return world.projects.find((project) => project.teamId === teamId && isLive(stageOf(world, project)));
}
/** A request this team has sent that nobody has said no to yet. */
export function openRequestOf(world: World, teamId: string): Request | undefined {
  return world.requests.find(
    (request) => request.teamId === teamId && ["checking", "held", "withPartner"].includes(request.state)
  );
}

/** Uses by the partner across the whole trial: what the thing itself counted. */
export function usesOf(project: Project): number {
  return Object.values(project.tool.uses).reduce((sum, count) => sum + count, 0);
}
export function usesOn(project: Project, moment: string): number {
  return project.tool.uses[dayOf(moment)] ?? 0;
}
