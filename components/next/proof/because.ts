import { isUp } from "@/lib/next/problems/hold";
import { opensFor } from "@/lib/next/proof";
import { CHOICES } from "@/lib/next/proof/copy";
import type { Problem, World } from "@/lib/next/types";
import { nickOf } from "@/lib/next/world/select";

/** A line or decision id in a few words: "ป้านวลใช้ต่อ". */
export function becauseWords(world: World, id: string): string | null {
  const decision = world.projects.flatMap((p) => p.decisions).find((d) => d.id === id);
  if (decision) return `${nickOf(world, decision.byId)}${CHOICES[decision.choice]}`;
  return world.evidence.find((e) => e.id === id)?.what ?? null;
}

/** Harder problems this team's proof has opened and nobody has taken, with what opened each. */
export function openedFor(world: World, teamId: string): { problem: Problem; because: string[] }[] {
  return world.problems.flatMap((problem) => {
    if (!problem.needs.length || problem.state !== "open" || !isUp(problem)) return [];
    const opening = opensFor(world, teamId, problem);
    if (!opening.open) return [];
    return [{ problem, because: opening.because.flatMap((id) => becauseWords(world, id) ?? []).slice(0, 3) }];
  });
}
