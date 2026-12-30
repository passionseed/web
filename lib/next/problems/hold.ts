import type { Problem, World } from "../types";

/**
 * A problem told with our own buttons goes up at once. One with typed words in its title
 * or in "what I do today" waits until our team has read it: only its owner and our team
 * see it before that, and nobody after it's been sent back.
 */
export const isUp = (problem: Pick<Problem, "hold">): boolean => !problem.hold || (problem.hold.checked && !problem.hold.hidden);

export function canSeeProblem(world: World, problem: Problem, personId: string | undefined): boolean {
  if (isUp(problem) || problem.ownerId === personId) return true;
  return Boolean(world.people.find((person) => person.id === personId)?.canCheck);
}
