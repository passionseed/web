"use client";

import Link from "next/link";

import { Avatar } from "@/components/next/ui/Avatar";
import { MOMENT, namesWords } from "@/lib/next/proof/copy";
import type { Decision, World } from "@/lib/next/types";
import { nickOf, personOf, placeOf, problemOf, projectOf, teamOf } from "@/lib/next/world/select";
import { cn } from "@/lib/utils";

import { Choices } from "./Thread";
import css from "./proof.module.css";

/**
 * The answer the team has been waiting for, once: the partner's circle draws itself, their
 * reason follows, then what it opened. The way on leads back to the town, where the gate moves.
 * All of it is one sheet: what hasn't appeared yet is blank paper, never a hole in the page.
 */
export function Moment({ world, decision }: { world: World; decision: Decision }) {
  const project = projectOf(world, decision.projectId);
  const problem = problemOf(world, project?.problemId);
  const team = teamOf(world, project?.teamId);
  const partner = personOf(world, decision.byId);
  if (!project || !problem || !team || !partner) return null;
  const opened = world.events.filter(
    (e) => e.kind === "gateOpened" && e.projectId === project.id && e.teamId === team.id && e.at >= decision.at,
  );
  return (
    <section aria-live="polite">
      <div className={cn(css.paper, css.momentPaper)}>
        <div className="flex items-center gap-3">
          <Avatar look={partner.look} size={48} />
          <div>
            <p className={css.h3}>{MOMENT.answered(partner.nick)}</p>
            <p className={css.soft}>{placeOf(world, problem.placeId)?.name}</p>
          </div>
        </div>
        <div className={css.momentChoice}>
          <Choices choice={decision.choice} fresh />
        </div>
        <p className={cn(css.why, css.momentWhy)}>“{decision.why}”</p>
        <p className={cn(css.how, css.momentLands)}>
          {MOMENT.lands(namesWords(team.memberIds.map((id) => nickOf(world, id))), decision.choice)}
        </p>
        {opened.length > 0 && (
          <div className={css.momentGate}>
            <p className={css.momentGateLine}>{MOMENT.gate}</p>
            <ul className={css.soft}>
              {opened.map((e) => (
                <li key={e.id}>{problemOf(world, e.problemId)?.title}</li>
              ))}
            </ul>
            <Link href="/next" className={cn("nx-btn nx-btn--ink nx-btn--wide mt-4", css.momentGo)}>
              {MOMENT.toGate}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
