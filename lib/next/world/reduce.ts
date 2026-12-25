import type { World } from "../types";
import { clockHandlers, type ClockActions } from "./actions/clock";
import { makerHandlers, type MakerActions } from "./actions/maker";
import { partnerHandlers, type PartnerActions } from "./actions/partner";
import { proofHandlers, type ProofActions } from "./actions/proof";
import { staffHandlers, type StaffActions } from "./actions/staff";
import { Refused, type Handlers } from "./define";
import { liveOneDay } from "./neighbours";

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

/** Runs an action on a copy. A refused action leaves the world exactly as it was. */
export function reduce<Name extends ActionName>(
  world: World,
  by: string,
  name: Name,
  input: Actions[Name]
): { world: World; outcome: Outcome } {
  const next = JSON.parse(JSON.stringify(world)) as World;
  try {
    const id = play(next, by, name, input);
    return { world: next, outcome: { ok: true, id } };
  } catch (error) {
    if (error instanceof Refused) return { world, outcome: { ok: false, why: error.message } };
    throw error;
  }
}
