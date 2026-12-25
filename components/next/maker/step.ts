import type { Problem, Project } from "@/lib/next/types";
import type { ActionName, Actions } from "@/lib/next/world/reduce";

export interface StepProps {
  project: Project;
  problem: Problem;
  /** Sends the step's action, then leaves for `to`. A refusal keeps the screen as it is. */
  finish: <Name extends ActionName>(name: Name, input: Actions[Name], done: string, to: "room" | "town") => boolean;
}

/** Where a step keeps unsent work. The start time keeps a reset town from reusing old work. */
export const draftKey = (kind: string, project: Project) => `passionseed:next:maker:${kind}:${project.id}:${project.startedAt}`;

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
