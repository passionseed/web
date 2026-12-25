import type { Day, Moment, Tool, ToolState, World } from "@/lib/next/types";
import { partnerHandlers, type ToolTap } from "@/lib/next/world/actions/partner";
import { dayOf } from "@/lib/next/world/dates";
import { Refused } from "@/lib/next/world/define";

/** A label is also a key: it may be "constructor", so only the record's own entries count. */
export function own<T>(record: Record<string, T> | undefined, key: string): T | undefined {
  return record && Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}

/** The average of earlier counted days. Undefined under two of them: no invented number. */
export function usualCount(counts: ToolState["counts"], item: string, today: Day): number | undefined {
  const earlier = Object.entries(counts).flatMap(([day, items]) => {
    const value = day < today ? own(items, item) : undefined;
    return value === undefined ? [] : [value];
  });
  if (earlier.length < 2) return undefined;
  return Math.round(earlier.reduce((sum, value) => sum + value, 0) / earlier.length);
}

/** Still to do, the oldest first. */
export function waitingTickets(state: ToolState): ToolState["tickets"] {
  return state.tickets.filter((ticket) => !ticket.doneAt).sort((a, b) => a.at.localeCompare(b.at));
}

export function finishedOn(state: ToolState, now: Moment): number {
  return state.tickets.filter((ticket) => ticket.doneAt && dayOf(ticket.doneAt) === dayOf(now)).length;
}

/** "โต๊ะ 12" is shown as a small "โต๊ะ" and a huge "12". */
export function splitLabel(label: string): { word: string; number?: string } {
  const match = /^(.*?)\s*([0-9๐-๙]{1,3})$/.exec(label);
  return match ? { word: match[1], number: match[2] } : { word: label };
}

/** The most one order can hold (the same cap as toolTap). */
export const MAX_PICKED = 8;

/** Tap once to add, again to take off. */
export function toggle(picked: string[], item: string): string[] {
  if (picked.includes(item)) return picked.filter((other) => other !== item);
  return picked.length < MAX_PICKED ? [...picked, item] : picked;
}

/** The type size for an answer held up to a customer: the longer, the smaller. */
export function answerSize(text: string, big: boolean): number {
  const length = Array.from(text).length;
  const size = length <= 20 ? 48 : length <= 60 ? 38 : length <= 120 ? 30 : 25;
  return big ? size + 6 : size;
}

/**
 * A tap on a throwaway copy, for a maker trying the thing (nothing is saved or counted).
 * It runs the very handler the owner's taps run, on a town that holds only this tool.
 */
export function tryTap(tool: Tool, state: ToolState, tap: ToolTap, now: Moment): { state: ToolState; why?: string } {
  const copy = JSON.parse(JSON.stringify(state)) as ToolState;
  const town = {
    now,
    seq: Math.max(0, ...copy.tickets.map((ticket) => Number(ticket.id.split("-").at(-1)) || 0)),
    projects: [{ id: "try", problemId: "try", teamId: "try", handovers: [{ tool }], tool: copy }],
    problems: [{ id: "try", ownerId: "try" }],
    teams: [{ id: "try", memberIds: [] }],
  } as unknown as World;
  try {
    partnerHandlers.toolTap(town, { projectId: "try", tap }, "try");
  } catch (error) {
    if (error instanceof Refused) return { state, why: error.message };
    throw error;
  }
  return { state: copy };
}
