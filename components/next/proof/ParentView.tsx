"use client";

import Link from "next/link";
import { useState } from "react";

import { recordOf, weekOf, type Outing, type Week } from "@/lib/next/proof";
import { BACK, dinnerQuestion, FIRST_WORDS, namesWords, PARENT, RECORD, SAMPLE_LINE, shortDay, waitingWords } from "@/lib/next/proof/copy";
import { CHECK_ITEMS, textOf } from "@/lib/next/problems/reasons";
import type { EvidenceKind, Person } from "@/lib/next/types";
import { nickOf, placeOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { cn } from "@/lib/utils";

import { ClosedDesk, Desk } from "./Desk";
import { TrustMark } from "./Marks";
import { Foot, Paper } from "./Paper";
import { Choices, How, What } from "./Thread";
import { useFreshInk } from "./useFreshInk";
import css from "./proof.module.css";

/** A parent's page: one short week about what their child really did, and the only switch that opens the record to outsiders. */
export function ParentView() {
  const { world, me, ready } = useWorld();
  if (!ready) return null;
  const children = world.people.filter((p) => me && p.role === "maker" && p.parentId === me.id);
  if (!me || !children.length) return <ClosedDesk title={RECORD.closed} why={PARENT.onlyParents} />;
  return (
    <Desk placeId={me.placeId} back={BACK.town}>
      {children.map((child) => (
        <Child key={child.id} child={child} />
      ))}
    </Desk>
  );
}

const MAX_THIS_WEEK = 3;

const DECIDED = { keep: "keep", stop: "stop", fix: "ask-fix" } as const;

/** The newest thing that happened this week, which the dinner question is made from. */
function latestOf(week: Week): { kind: EvidenceKind | (typeof DECIDED)[keyof typeof DECIDED]; projectId: string } | null {
  const decision = week.decisions[0];
  const line = [...week.own, ...week.team].sort((a, b) => b.at.localeCompare(a.at))[0];
  if (decision && (!line || decision.at >= line.at)) return { kind: DECIDED[decision.choice], projectId: decision.projectId };
  return line ? { kind: line.kind, projectId: line.projectId } : null;
}

function Child({ child }: { child: Person }) {
  const { world } = useWorld();
  const fresh = useFreshInk(child.id);
  const week = weekOf(world, child.id);
  const record = recordOf(world, child.id);
  const projectOf = (id: string) => record?.projects.find((p) => p.project.id === id);
  const placeName = (id: string) => placeOf(world, projectOf(id)?.problem.placeId)?.name ?? "";
  const partnerOf = (id: string) => nickOf(world, projectOf(id)?.partnerId);

  const decision = week.decisions[0];
  const latest = latestOf(week);
  const partner = partnerOf(latest?.projectId ?? week.waitingOn?.projectId ?? record?.projects[0]?.project.id ?? "");
  // Between projects: everything they were in has ended, so nobody is waiting for anything.
  const ends = (record?.projects ?? []).map((p) => (p.outcome.state === "kept" || p.outcome.state === "stopped" ? p.outcome.at : null));
  const finishedAt = ends.length && ends.every((at) => at !== null) ? ends.sort().at(-1) : null;
  // What was new comes first; the rest of their own lines fill up to three.
  const lines = [...week.firsts, ...week.own.filter((l) => !week.firsts.includes(l))].slice(0, MAX_THIS_WEEK);

  return (
    <>
      <ShareRequest child={child} />
      <Paper>
        <header>
          <h1 className={cn(css.title, "!text-[34px]")}>{PARENT.title(child.nick)}</h1>
          <p className={css.soft}>{PARENT.range(week.from, week.to)}</p>
        </header>

        {!record?.projects.length ? (
          <p className={cn(css.lead, css.said, "mt-8")}>{PARENT.none(child.nick)}</p>
        ) : (
          <>
            {week.quiet && <p className={cn(css.lead, "mt-8")}>{PARENT.quiet}</p>}
            {week.quiet && finishedAt && <p className={cn(css.own, "!mt-2")}>{PARENT.between(finishedAt)}</p>}

            {decision && (
              <div className="mt-8">
                <h2 className={cn(css.h3, "mb-2")}>{PARENT.decided(partnerOf(decision.projectId))}</h2>
                <Choices choice={decision.choice} fresh={fresh.ids.has(decision.id)} />
                <p className={css.why}>“{decision.why}”</p>
                <How parts={[placeName(decision.projectId), shortDay(decision.at)]} />
              </div>
            )}

            {lines.length > 0 && (
              <ul className={cn(css.plain, "mt-8")}>
                {lines.map((line) => (
                  <li key={line.id}>
                    {week.firsts.includes(line) && (
                      <p className={cn(css.h3, "mb-2 !text-[19px]")}>{PARENT.first(child.nick, FIRST_WORDS[line.kind])}</p>
                    )}
                    <div className="grid grid-cols-[26px_minmax(0,1fr)] gap-2.5">
                      <TrustMark trust={line.trust} />
                      <div>
                        <What line={line} fresh={fresh.ids.has(line.id)} />
                        <How parts={[placeName(line.projectId), shortDay(line.at), line.sample ? SAMPLE_LINE : namesWords(line.by.map((id) => nickOf(world, id)))]} />
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {week.outside.length > 0 && (
              <section className={css.section}>
                <h2 className={css.h2}>{PARENT.outside}</h2>
                <ul className={css.plain}>
                  {week.outside.map((outing) => (
                    <OutingRow key={outing.id} outing={outing} place={placeName(outing.projectId)} />
                  ))}
                </ul>
              </section>
            )}

            <section className={css.section}>
              <h2 className={css.h2}>{PARENT.dinner}</h2>
              <p className={cn(css.lead, "mt-2")}>{!latest && finishedAt ? PARENT.nextQuestion : dinnerQuestion(latest, partner)}</p>
            </section>

            {week.waitingOn && <p className={cn(css.own, "!mt-6")}>{waitingWords(week.waitingOn, partnerOf(week.waitingOn.projectId))}</p>}

            <div className={css.section}>
              <Link href={`/next/people/${child.id}`} className={css.link}>
                {PARENT.record(child.nick)}
              </Link>
              <p className={css.soft}>{PARENT.recordWhy}</p>
            </div>
          </>
        )}
        <Foot now={world.now} />
      </Paper>
    </>
  );
}

/** Who went, who looked after them, and what our team made sure of before that day. */
function OutingRow({ outing, place }: { outing: Outing; place: string }) {
  const { world } = useWorld();
  const { adultId, check } = outing;
  const nick = (id: string) => nickOf(world, id);
  return (
    <li>
      <p className={css.h3}>{PARENT.wentWith(namesWords(outing.with.map(nick), "และ"), adultId ? nick(adultId) : "")}</p>
      <How parts={[place, shortDay(outing.at), outing.sample ? SAMPLE_LINE : null]} />
      {!adultId && <p className={css.how}>{PARENT.noAdult}</p>}
      <p className={css.how}>
        {check ? PARENT.checked(nick(check.byId), check.at, check.items.place ? textOf(CHECK_ITEMS, "place") : "") : PARENT.notChecked}
      </p>
    </li>
  );
}

/** Asked: a clear yes or not yet. Shared: how to close it again. Otherwise nothing to decide, so nothing shows. */
function ShareRequest({ child }: { child: Person }) {
  const { act } = useWorld();
  const [problem, setProblem] = useState<string | null>(null);
  const answer = (allow: boolean) => {
    const result = act("answerShare", { makerId: child.id, allow });
    setProblem(result.ok ? null : result.why);
  };
  if (child.sharing !== "asked" && child.sharing !== "shared") return null;
  return (
    <section className={cn(css.paper, css.slip, css.enter)} key={child.sharing} aria-live="polite">
      <h2 className={cn(css.h3, "!text-[19px]")}>{child.sharing === "asked" ? PARENT.askTitle(child.nick) : PARENT.open}</h2>
      <p className={cn(css.own, "!mt-2")}>{PARENT.askWhat}</p>
      <Link href={`/next/people/${child.id}`} className={css.link}>
        {PARENT.look}
      </Link>
      <div className={css.answers}>
        {child.sharing === "asked" ? (
          <>
            <button type="button" className={css.answer} data-quiet="true" onClick={() => answer(false)}>
              {PARENT.notNow}
            </button>
            <button type="button" className={css.answer} onClick={() => answer(true)}>
              {PARENT.allow}
            </button>
          </>
        ) : (
          <button type="button" className={css.answer} data-quiet="true" onClick={() => answer(false)}>
            {PARENT.close}
          </button>
        )}
      </div>
      {problem && (
        <p className={css.soft} role="alert">
          {problem}
        </p>
      )}
    </section>
  );
}
