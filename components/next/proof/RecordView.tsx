"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

import { Avatar } from "@/components/next/ui/Avatar";
import { canSee, recordOf, type PersonProject } from "@/lib/next/proof";
import { DID_WORDS, outcomeWords, RECORD, shortDay, unknownWords } from "@/lib/next/proof/copy";
import type { World } from "@/lib/next/types";
import { nickOf, placeOf, teamOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { readable } from "@/lib/next/world/text";
import { cn } from "@/lib/utils";

import { AskTeam } from "./AskTeam";
import { backFor, ClosedDesk, Desk } from "./Desk";
import { IfAgain } from "./IfAgain";
import { Moment } from "./Moment";
import { OpenedList } from "./OpenedList";
import { Foot, Paper } from "./Paper";
import { ShareControl } from "./ShareControl";
import { Choices, How, Thread, What } from "./Thread";
import { useFreshInk } from "./useFreshInk";
import css from "./proof.module.css";

/**
 * One maker's record. Reading order is on purpose: what this person did, then what
 * the partner said about it, then the team, then what the page can't tell you.
 */
export function RecordView({ personId }: { personId: string }) {
  const { world, me, ready } = useWorld();
  const fresh = useFreshInk(personId);
  const record = recordOf(world, personId);
  if (!ready) return null;
  if (!record || record.person.role !== "maker") return <ClosedDesk title={RECORD.missing} why={RECORD.missingWhy} />;
  // Says nothing about who it is, so an address alone never gives a name away.
  if (!me || !canSee(world, me.id, personId)) return <ClosedDesk title={RECORD.closed} why={RECORD.closedWhy} />;

  const { person, projects, did, unknowns } = record;
  const mine = me.id === personId;
  const moment = mine ? fresh.verdict : undefined;
  const team = teamOf(world, person.teamId);
  const mainPartner = projects[0] ? nickOf(world, projects.find((p) => p.outcome.stale)?.partnerId ?? projects[0].partnerId) : "";

  return (
    <Desk placeId={projects[0]?.problem.placeId ?? person.placeId} low={Boolean(moment)} back={backFor(me.role)}>
      {moment && <Moment key={moment.id} world={world} decision={moment} />}
      <Paper>
        <header className="flex items-center gap-4">
          <Avatar look={person.look} size={64} />
          <div>
            <h1 className={css.title}>{person.nick}</h1>
            {team && <p className={css.soft}>{team.name}</p>}
          </div>
        </header>

        {!projects.length && <p className={cn(css.lead, css.said, "mt-8")}>{RECORD.empty(person.nick)}</p>}

        {projects.map((p) => (
          <ProjectPart key={p.project.id} world={world} viewerId={me.id} record={p} nick={person.nick} fresh={fresh.ids} canAdd={mine} />
        ))}

        {did.length > 0 && (
          <Section title={RECORD.did}>
            <ul className={css.plain}>
              {did.map((d) => (
                <li key={d.kind}>
                  <p className={css.h3}>{DID_WORDS[d.kind]}</p>
                  <p className={css.soft}>
                    {d.because.map((b, i) => {
                      const problem = projects.find((p) => p.project.id === b.projectId)?.problem;
                      return (
                        <span key={b.projectId}>
                          {i > 0 && " · "}
                          <Link href={`/next/proof/${b.projectId}#l-${b.ids[0]}`}>{placeOf(world, problem?.placeId)?.name}</Link>
                        </span>
                      );
                    })}
                  </p>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {team && me.role !== "visitor" && <OpenedList world={world} teamId={team.id} />}

        {unknowns.length > 0 && (
          <Section title={RECORD.unknowns}>
            <ul className={css.plain}>
              {unknowns.map((u) => (
                <li key={u}>{unknownWords(u, mainPartner)}</li>
              ))}
            </ul>
          </Section>
        )}

        {(mine || projects.length > 0) && (
          <div className={css.section}>
            {mine && <ShareControl person={person} />}
            {me.role === "visitor" && <AskTeam makerId={person.id} nick={person.nick} />}
            {projects.length > 0 && (
              <Link href={`/next/people/${person.id}/a4`} className={css.link}>
                {RECORD.print}
              </Link>
            )}
          </div>
        )}
        <Foot now={world.now} />
      </Paper>
    </Desk>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={css.section}>
      <h2 className={cn(css.h2, "mb-3")}>{title}</h2>
      {children}
    </section>
  );
}

interface PartProps {
  world: World;
  viewerId: string;
  record: PersonProject;
  nick: string;
  fresh: ReadonlySet<string>;
  canAdd: boolean;
}

function ProjectPart({ world, viewerId, record, nick, fresh, canAdd }: PartProps) {
  const [showTeam, setShowTeam] = useState(false);
  const { project, problem, own, others, outcome, partnerId } = record;
  const partner = nickOf(world, partnerId);
  const { head, detail } = outcomeWords(outcome, partner);
  const decision = outcome.decision;
  const note = readable(decision?.note, world, viewerId);
  const next = outcome.afterwards.at(-1);
  // Asked once per project, about the last thing they did, and only once there is something to look back on.
  const askAgain =
    canAdd && decision && !own.some((l) => l.reflections.length) ? [...own].sort((a, b) => (a.at < b.at ? 1 : -1))[0] : undefined;
  return (
    <section className={css.section}>
      <h2 className={css.h2}>{problem.title}</h2>
      <p className={cn(css.soft, "mb-5")}>{placeOf(world, problem.placeId)?.name}</p>

      {own.length > 0 ? (
        <Thread world={world} viewerId={viewerId} project={project} lines={own} leadId={record.best?.id} fresh={fresh} />
      ) : (
        <p className={css.said}>{RECORD.nothingOwn(nick)}</p>
      )}

      <div className="mt-7">
        {decision ? <Choices choice={decision.choice} fresh={fresh.has(decision.id)} /> : <p className={css.h3}>{head}</p>}
        {decision && <p className={css.why}>“{decision.why}”</p>}
        {note && <p className={css.words}>“{note}”</p>}
        <How parts={[decision && partner, decision && shortDay(decision.at), detail]} />
        {(outcome.state === "stopped" || outcome.state === "fixing") &&
          (next ? (
            <div className="mt-3">
              <p className={css.soft}>{RECORD.after}</p>
              <What line={next} />
            </div>
          ) : null)}
      </div>

      {askAgain && <IfAgain evidenceId={askAgain.id} />}
      <div className="mt-2 flex flex-wrap gap-x-6">
        {others.length > 0 && (
          <button type="button" className={css.link} aria-expanded={showTeam} onClick={() => setShowTeam((v) => !v)}>
            {showTeam ? RECORD.hideTeam : RECORD.teamDid(others.length)}
          </button>
        )}
        <Link href={`/next/proof/${project.id}`} className={css.link}>
          {RECORD.whole}
        </Link>
      </div>
      {others.length > 0 && (
        <div className={css.fold} data-open={showTeam}>
          <div>
            <div className="pt-3">
              <Thread world={world} viewerId={viewerId} project={project} lines={others} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
