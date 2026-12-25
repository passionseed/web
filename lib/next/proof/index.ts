import type { Evidence, Need, Problem, World } from "../types";

/**
 * Stand-ins by the platform lead so the loop runs from the first push.
 * The proof lead owns this folder and replaces them; keep the signatures.
 */
export type Trust = "said" | "shown" | "confirmed";

/** How we know a line happened. Worked out, never set by hand. */
export function trustOf(line: Evidence, partnerId?: string): Trust {
  if (line.confirmations.some((item) => item.agrees && (!partnerId || item.byId === partnerId))) return "confirmed";
  return line.artifact ? "shown" : "said";
}

export function recordOf(world: World, personId: string): Evidence[] {
  return world.evidence.filter((line) => line.by.includes(personId));
}

function projectsMeeting(world: World, teamId: string, need: Need["kind"]): string[] {
  const members = world.teams.find((team) => team.id === teamId)?.memberIds ?? [];
  return world.projects
    .filter((project) => project.teamId === teamId)
    .filter((project) => world.evidence.some((line) => line.projectId === project.id && line.by.some((id) => members.includes(id))))
    .filter((project) => {
      switch (need) {
        case "talked-first": return world.evidence.some((line) => line.projectId === project.id && line.kind === "talk");
        case "handed-over": return project.handovers.length > 0;
        case "fixed-after-feedback": return world.evidence.some((line) => line.projectId === project.id && line.kind === "fix");
        case "partner-decided": return project.decisions.some((decision) => decision.choice !== "fix");
        case "kept": return project.decisions.some((decision) => decision.choice === "keep");
      }
    })
    .map((project) => project.id);
}

/** Whether a team may take a problem, which lines opened it, and what's still missing. */
export function opensFor(world: World, teamId: string, problem: Problem): { open: boolean; because: string[]; missing: Need[] } {
  const met = problem.needs.map((need) => ({ need, projects: projectsMeeting(world, teamId, need.kind) }));
  const missing = met.filter(({ need, projects }) => projects.length < need.count).map(({ need, projects }) => ({ ...need, count: need.count - projects.length }));
  const projectIds = new Set(met.flatMap(({ projects }) => projects));
  const because = world.evidence.filter((line) => line.kind === "decision" && projectIds.has(line.projectId)).map((line) => line.id);
  return { open: missing.length === 0, because, missing };
}
