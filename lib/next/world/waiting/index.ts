import type { Waiting, World } from "../../types";
import { personOf } from "../select";
import { waitingForMaker } from "./maker";
import { waitingForMentor } from "./mentor";
import { waitingForParent } from "./parent";
import { waitingForPartner } from "./partner";
import { waitingForVisitor } from "./visitor";

const BY_ROLE = {
  maker: waitingForMaker,
  partner: waitingForPartner,
  mentor: waitingForMentor,
  parent: waitingForParent,
  visitor: waitingForVisitor,
} as const;

/** Everything waiting for one person, the most pressing first. */
export function allWaiting(world: World, personId: string): Waiting[] {
  const person = personOf(world, personId);
  return person ? BY_ROLE[person.role](world, person) : [];
}

/** The one thing waiting for a person, or undefined. */
export function waitingFor(world: World, personId: string): Waiting | undefined {
  return allWaiting(world, personId)[0];
}

/** The people the preview can switch between, in the order the loop goes. */
export const PLAYABLE = ["nuan", "mind", "nan", "mae", "prang"] as const;

/** Waiting that can sit for days: nobody in a running project is held up by it. */
const isIdle = (waiting: Waiting) => /^(open|post|words)-/.test(waiting.id);

/**
 * Whose turn it is in the preview. It follows ทีมเรือส้ม's work, so the page can always say
 * "now it's ป้านวล" instead of leaving someone at a dead end.
 */
export function turnOf(world: World): { personId: string; waiting: Waiting } | undefined {
  const projects = world.projects.filter((project) => project.teamId === "t-orange");
  const requests = world.requests.filter((request) => request.teamId === "t-orange");
  const problemId = [projects.at(-1), requests.at(-1)]
    .filter((item) => item !== undefined)
    .sort((a, b) => ("startedAt" in a ? a.startedAt : a.sentAt).localeCompare("startedAt" in b ? b.startedAt : b.sentAt))
    .at(-1)?.problemId;
  const ownerId = world.problems.find((problem) => problem.id === problemId)?.ownerId;

  // Someone who was told about the thing comes after the makers have seen their own answer.
  const told = world.tips.find((tip) => tip.state === "new")?.toId;
  for (const personId of ["nan", ownerId, "nuan", "mind", told, "mae", "prang"]) {
    const waiting = personId ? waitingFor(world, personId) : undefined;
    if (personId && waiting && !isIdle(waiting)) return { personId, waiting };
  }
  // Nothing is running. ป้านวล goes first if she has never put anything up; after that, the makers choose.
  const nuanHasPosted = world.problems.some((problem) => problem.ownerId === "nuan");
  for (const personId of nuanHasPosted ? ["mind", "nuan"] : ["nuan", "mind"]) {
    const waiting = waitingFor(world, personId);
    if (waiting) return { personId, waiting };
  }
  return undefined;
}
