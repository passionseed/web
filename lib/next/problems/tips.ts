import type { Person, Place, Problem, Project, Team, Tip, World } from "../types";
import { placeOf, problemOf, projectOf } from "../world/select";
import { settingOf } from "./content";

/**
 * "บอกต่อ": an owner who kept something tells one other owner with the same kind of place.
 * It's how a team gets from one shop to a second, and how owners bring owners.
 */
export interface TipTarget {
  person: Person;
  place: Place;
}

const FOOD = new Set<string | undefined>(["noodles", "foodboat"]);

/** Who an owner could tell, the most alike first: the same kind of place, this side of the gate, with nothing running there already. */
export function tipTargets(world: World, project: Project): TipTarget[] {
  const problem = problemOf(world, project.problemId);
  const setting = settingOf(placeOf(world, problem?.placeId)?.kind);
  if (!problem || setting === "home") return [];
  const sellsFood = FOOD.has(placeOf(world, problem.placeId)?.kind);
  const alike = ({ place }: TipTarget) => Number(FOOD.has(place.kind) === sellsFood);
  return world.people.flatMap((person) => {
    const place = placeOf(world, person.placeId);
    if (person.role !== "partner" || person.id === problem.ownerId || !place || place.behindGate) return [];
    if (settingOf(place.kind) !== setting) return [];
    const hasProblem = world.problems.some((item) => item.ownerId === person.id && item.state !== "closed");
    const hasHeard = world.tips.some((tip) => tip.toId === person.id && tip.projectId === project.id);
    return hasProblem || hasHeard ? [] : [{ person, place }];
  }).sort((a, b) => alike(b) - alike(a));
}

export const tipsFrom = (world: World, projectId: string): Tip[] => world.tips.filter((tip) => tip.projectId === projectId);

/** A tip this owner hasn't answered yet. */
export const newTipFor = (world: World, personId: string): Tip | undefined => world.tips.find((tip) => tip.toId === personId && tip.state === "new");

/** The finished project a team would bring to this problem, when a tip about their own thing led to it. */
export function broughtBy(world: World, team: Team | undefined, problem: Problem): Project | undefined {
  const tip = world.tips.find((item) => item.id === problem.tipId);
  const project = projectOf(world, tip?.projectId);
  return project && team && project.teamId === team.id ? project : undefined;
}
