"use client";

import Link from "next/link";
import { useState } from "react";

import { Avatar } from "@/components/next/ui/Avatar";
import { canSee, matchOf, recordOf, type PersonRecord } from "@/lib/next/proof";
import { BACK, outcomeWords, PEOPLE, SAMPLE_LINE, shortDay, trustWords } from "@/lib/next/proof/copy";
import type { World } from "@/lib/next/types";
import { nickOf, placeOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { cn } from "@/lib/utils";

import { AskTeam } from "./AskTeam";
import { Desk } from "./Desk";
import { TrustMark } from "./Marks";
import { Paper } from "./Paper";
import { How, What } from "./Thread";
import css from "./proof.module.css";

type Filter = keyof typeof PEOPLE.filters;

/**
 * Finding people by what happened, never by a score. A visitor sees only makers whose
 * parent said yes; a maker sees their team, a parent their child, our staff everyone.
 */
export function PeopleView() {
  const { world, me, ready } = useWorld();
  const [filter, setFilter] = useState<Filter | null>(null);
  if (!ready) return null;
  const records = me ? world.people.filter((p) => canSee(world, me.id, p.id)).flatMap((p) => recordOf(world, p.id) ?? []) : [];
  const shown = filter ? records.filter((r) => r.did.some((d) => d.kind === filter)) : records;
  const visitor = me?.role === "visitor";

  return (
    <Desk placeId="workshop" back={BACK.town}>
      <Paper>
        <h1 className={cn(css.title, "!text-[32px]")}>{me?.role === "maker" ? PEOPLE.team : PEOPLE.title}</h1>
        {visitor && <p className={cn(css.soft, "mt-1")}>{PEOPLE.why}</p>}

        {records.length === 0 ? (
          <div className="mt-8">
            <p className={cn(css.lead, css.said)}>{PEOPLE.none}</p>
            <p className={cn(css.soft, "mt-2")}>{PEOPLE.noneWhy}</p>
          </div>
        ) : (
          <>
            {records.length > 1 && (
              <div className={css.filters} role="group" aria-label={PEOPLE.title}>
                {([null, ...Object.keys(PEOPLE.filters)] as (Filter | null)[]).map((key) => (
                  <button
                    key={key ?? "all"}
                    type="button"
                    className={css.filter}
                    aria-pressed={filter === key}
                    onClick={() => setFilter(key)}
                  >
                    {key ? PEOPLE.filters[key] : PEOPLE.all}
                  </button>
                ))}
              </div>
            )}
            {shown.length === 0 && <p className={cn(css.said, "mt-6")}>{PEOPLE.noMatch}</p>}
            <ul className={cn(css.plain, "mt-6")} key={filter ?? "all"}>
              {shown.map((record) => (
                <li key={record.person.id} className={css.enter}>
                  <PersonRow world={world} record={record} filter={filter} />
                  {visitor && (
                    <div className="pl-9">
                      <AskTeam makerId={record.person.id} nick={record.person.nick} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </Paper>
    </Desk>
  );
}

function PersonRow({ world, record, filter }: { world: World; record: PersonRecord; filter: Filter | null }) {
  const { person, projects } = record;
  // With a filter on, the row shows the very thing that matched it.
  const match = filter && matchOf(record, filter);
  const project = match?.project ?? projects.find((p) => p.best) ?? projects[0];
  const best = match?.line ?? project?.best;
  const partner = nickOf(world, project?.partnerId);
  return (
    <Link href={`/next/people/${person.id}`} className={css.person}>
      <span className="flex items-center gap-3">
        <Avatar look={person.look} size={40} />
        <span className={css.h2}>{person.nick}</span>
      </span>
      {best && project && (
        <span className="mt-3 grid grid-cols-[26px_minmax(0,1fr)] gap-2.5">
          <TrustMark trust={best.trust} />
          <span>
            <What line={best} />
            <How parts={[placeOf(world, project.problem.placeId)?.name, shortDay(best.at), best.sample ? SAMPLE_LINE : trustWords(best, partner)]} />
            {match?.asked && (
              <span className={cn(css.own, "block")}>
                {PEOPLE.asked(partner)} <span className={css.confirmed}>“{match.asked.why}”</span>
              </span>
            )}
            <span className={cn(css.own, "block")}>
              {outcomeWords(project.outcome, partner).head}
              {project.outcome.decision && <span className={css.confirmed}> “{project.outcome.decision.why}”</span>}
            </span>
          </span>
        </span>
      )}
    </Link>
  );
}
