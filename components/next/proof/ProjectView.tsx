"use client";

import Link from "next/link";
import { useEffect } from "react";

import { canSee, knowsTeam, outsideView, projectRecordOf } from "@/lib/next/proof";
import { BACK, outcomeWords, PROJECT, RECORD } from "@/lib/next/proof/copy";
import { nickOf, placeOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { readable } from "@/lib/next/world/text";
import { cn } from "@/lib/utils";

import { backFor, ClosedDesk, Desk } from "./Desk";
import { ConfirmLines, linesToConfirm } from "./ConfirmLines";
import { Measured } from "./Measured";
import { OpenedList } from "./OpenedList";
import { Foot, Paper } from "./Paper";
import { Thread } from "./Thread";
import css from "./proof.module.css";

/**
 * What happened in one project, from the problem to what it opened. Anyone in the town may
 * read the story; only the people around it see names, notes and what is still disagreed on.
 */
export function ProjectView({ projectId }: { projectId: string }) {
  const { world, me, ready } = useWorld();
  useEffect(() => {
    // The page is empty until the saved town is read, so the browser's own jump to #line comes too early.
    if (ready && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: "center" });
  }, [ready]);
  const whole = projectRecordOf(world, projectId);
  if (!ready) return null;
  if (!whole) return <ClosedDesk title={RECORD.missing} why={RECORD.missingWhy} />;
  const viewerId = me?.id ?? "";
  const inside = me && knowsTeam(world, me.id, projectId) ? me : null;
  const record = inside ? whole : outsideView(whole);

  const { project, problem, team, partnerId, lines, disputed, decisions, outcome } = record;
  const partner = nickOf(world, partnerId);
  const inTeam = team.memberIds.includes(viewerId);
  const staff = me?.role === "mentor";
  const waiting = linesToConfirm(world, projectId).length;
  const promise = readable(project.promise, world, viewerId);
  const own = readable(problem.ownWords, world, viewerId);
  const readers = team.memberIds.filter((id) => canSee(world, viewerId, id));

  return (
    <Desk placeId={problem.placeId} back={inside ? backFor(inside.role) : BACK.town}>
      <ConfirmLines projectId={projectId} />
      <Paper>
        <header>
          <h1 className={cn(css.h2, "!text-[28px]")}>{problem.title}</h1>
          <p className={css.soft}>
            {placeOf(world, problem.placeId)?.name} · {team.name}
          </p>
          {own && <p className={css.words}>“{own}”</p>}
          {promise && (
            <p className={css.own}>
              {PROJECT.promise}: {promise}
            </p>
          )}
        </header>

        <div className="mt-8">
          {lines.length || decisions.length ? (
            <Thread world={world} viewerId={viewerId} project={project} lines={lines} decisions={decisions} />
          ) : (
            <p className={css.said}>{PROJECT.nothing(partner)}</p>
          )}
        </div>

        <Measured record={record} partner={partner} />
        {!outcome.decision && lines.length > 0 && <p className={cn(css.h3, "mt-6")}>{outcomeWords(outcome, partner).head}</p>}
        {inside && waiting > 0 && viewerId !== partnerId && <p className={cn(css.soft, "mt-4")}>{PROJECT.waitingConfirm(waiting, partner)}</p>}

        {disputed.length > 0 && (inTeam || staff) && (
          <section className={css.section}>
            <h2 className={css.h2}>{PROJECT.disputed(partner)}</h2>
            <p className={cn(css.soft, "mb-3")}>{PROJECT.disputedWhy}</p>
            <Thread world={world} viewerId={viewerId} project={project} lines={disputed} />
          </section>
        )}

        {(inTeam || staff) && <OpenedList world={world} teamId={team.id} />}

        {readers.length > 0 && (
          <section className={css.section}>
            <h2 className={css.h2}>{PROJECT.people}</h2>
            <div className="flex flex-wrap gap-x-6">
              {readers.map((id) => (
                <Link key={id} href={`/next/people/${id}`} className={css.link}>
                  {nickOf(world, id)}
                </Link>
              ))}
            </div>
          </section>
        )}
        <Foot now={world.now} />
      </Paper>
    </Desk>
  );
}
