import type { Moment, World } from "../types";
import { clockHandlers, type ClockActions } from "./actions/clock";
import { makerHandlers, type MakerActions } from "./actions/maker";
import { partnerHandlers, type PartnerActions } from "./actions/partner";
import { proofHandlers, type ProofActions } from "./actions/proof";
import { staffHandlers, type StaffActions } from "./actions/staff";
import { Refused, type Handlers } from "./define";
import { addDays, dayOf } from "./dates";
import { liveOneDay } from "./neighbours";
import { projectOf } from "./select";

/** Everything anyone can do in the town. Each side owns its file in ./actions. */
export interface Actions extends ClockActions, MakerActions, PartnerActions, StaffActions, ProofActions {}
export type ActionName = keyof Actions;

const handlers: Handlers<Actions> = {
  ...clockHandlers,
  ...makerHandlers,
  ...partnerHandlers,
  ...staffHandlers,
  ...proofHandlers,
};

export type Outcome = { ok: true; id?: string } | { ok: false; why: string };

/** Runs an action on this very world. Only the seed uses it directly. */
export function play<Name extends ActionName>(world: World, by: string, name: Name, input: Actions[Name]): string | undefined {
  const id = handlers[name](world, input, by) || undefined;
  if (name === "passDay") liveOneDay(world, (who, next, details) => play(world, who, next, details));
  return id;
}

/**
 * Some things take real time: a talk happens when it was booked, and making something takes days.
 * Returns the moment this action really happens, if that's later than now.
 */
function happensAt<Name extends ActionName>(world: World, name: Name, input: Actions[Name]): Moment | undefined {
  if (name !== "logTalk" && name !== "handOver") return undefined;
  const project = projectOf(world, (input as { projectId: string }).projectId);
  if (!project) return undefined;
  const today = dayOf(world.now);
  if (name === "logTalk") return project.meet && `${project.meet.date}T${project.meet.time}`;
  return `${addDays(today, project.handovers.length ? 1 : 2)}T11:40`;
}

/** Moves the town to a later moment, one day at a time, so everyone else's days happen too. */
function moveTo(world: World, by: string, moment: Moment): void {
  while (dayOf(world.now) < dayOf(moment)) play(world, by, "passDay", {});
  if (world.now < moment) world.now = moment;
}

/** Runs an action on a copy. A refused action leaves the world exactly as it was. */
export function reduce<Name extends ActionName>(
  world: World,
  by: string,
  name: Name,
  input: Actions[Name]
): { world: World; outcome: Outcome } {
  const next = JSON.parse(JSON.stringify(world)) as World;
  try {
    const moment = happensAt(next, name, input);
    if (moment) moveTo(next, by, moment);
    const id = play(next, by, name, input);
    return { world: next, outcome: { ok: true, id } };
  } catch (error) {
    if (error instanceof Refused) return { world, outcome: { ok: false, why: error.message } };
    throw error;
  }
}
