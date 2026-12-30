import type { Evidence, EvidenceKind, Moment, Project, TownEvent, Words, World } from "../types";
import { cleanText, whyNotText } from "./text";
import { addMinutes, hourOf } from "./dates";

/** Thrown by a handler when something isn't allowed. The words are shown to the person. */
export class Refused extends Error {}
export function refuse(why: string): never {
  throw new Refused(why);
}

/**
 * One handler per action. It gets its own copy of the world and simply changes it.
 * `by` is the person doing it (the store fills it in; never pass it yourself).
 * Return the id of what was made, if that helps the screen.
 */
export type Handlers<Actions> = {
  [Name in keyof Actions]: (world: World, input: Actions[Name], by: string) => string | void;
};

export function newId(world: World, prefix: string): string {
  world.seq += 1;
  return `${prefix}-${world.seq}`;
}

/** The town's clock moves a little with everything people do, but never past 21:00. */
export function spend(world: World, minutes: number): void {
  if (hourOf(world.now) < 21) world.now = addMinutes(world.now, minutes);
}

export function emit(world: World, event: Omit<TownEvent, "id" | "at">): void {
  world.events.push({ id: newId(world, "ev"), at: world.now, ...event });
}

type NewEvidence = {
  projectId: string;
  kind: EvidenceKind;
  by: string[];
  what: string;
} & Partial<Omit<Evidence, "id" | "projectId" | "kind" | "by" | "what" | "at" | "recordedAt">> & { at?: Moment };

export function addEvidence(world: World, line: NewEvidence): string {
  const id = newId(world, "e");
  world.evidence.push({ confirmations: [], reflections: [], ...line, id, at: line.at ?? world.now, recordedAt: world.now });
  return id;
}

/** Typed words for the other side: capped, no links or contacts, unread until our team checks them. */
export function typed(world: World, byId: string, raw: string | undefined, max = 140): Words | undefined {
  const text = cleanText(raw, max);
  if (!text) return undefined;
  const problem = whyNotText(text);
  if (problem) refuse(problem);
  const checked = Boolean(world.people.find((person) => person.id === byId)?.canCheck);
  return { text, byId, checked };
}

/** Typed text for the person's own team. Still no links or contacts. */
export function plain(raw: string | undefined, max: number): string {
  const text = cleanText(raw, max);
  const problem = whyNotText(text);
  if (problem) refuse(problem);
  return text;
}

export function find<T extends { id: string }>(list: T[], id: string): T {
  return list.find((item) => item.id === id) ?? refuse("หาไม่เจอแล้ว ลองกลับไปที่ย่านก่อนนะ");
}

export function mustBeMaker(world: World, project: Project, by: string): void {
  if (!find(world.teams, project.teamId).memberIds.includes(by)) refuse("ต้องเป็นคนในทีมนี้ถึงจะทำได้");
}

export function mustOwn(world: World, project: Project, by: string): void {
  if (find(world.problems, project.problemId).ownerId !== by) refuse("ต้องเป็นเจ้าของเรื่องถึงจะตอบได้");
}

export function mustCheck(world: World, by: string): void {
  if (!find(world.people, by).canCheck) refuse("ต้องเป็นทีมงานถึงจะทำได้");
}
