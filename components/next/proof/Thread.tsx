"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { namesFor, partnerOf, type Line, type Trust } from "@/lib/next/proof";
import { CHOICES, PROJECT, RECORD, SAMPLE_LINE, shareWords, shortDay, teamCounted, TRY_WORDS, trustWords, whoWords } from "@/lib/next/proof/copy";
import type { Decision, Project, Words, World } from "@/lib/next/types";
import { nickOf, teamOf } from "@/lib/next/world/select";
import { readable } from "@/lib/next/world/text";
import { cn } from "@/lib/utils";

import { SketchPair, Tally } from "./Artifacts";
import { HandCircle, ThreadStroke, TrustMark } from "./Marks";
import { OpenThing } from "./OpenThing";
import css from "./proof.module.css";

type Item =
  | { type: "line"; id: string; at: string; trust: Trust; line: Line }
  | { type: "tries"; id: string; at: string; trust: Trust; tries: Line[] }
  | { type: "decision"; id: string; at: string; trust: Trust; decision: Decision };

/** Lines and decisions in the order they happened. Try days in a row become one entry. */
export function threadItems(lines: Line[], decisions: Decision[]): Item[] {
  const items: Item[] = [
    ...lines.map((line): Item => ({ type: "line", id: line.id, at: line.at, trust: line.trust, line })),
    ...decisions.map((decision): Item => ({ type: "decision", id: decision.id, at: decision.at, trust: "confirmed", decision })),
  ].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.type === "decision" ? 1 : -1));
  const out: Item[] = [];
  for (const item of items) {
    const last = out.at(-1);
    if (item.type === "line" && item.line.kind === "try") {
      if (last?.type === "tries") last.tries.push(item.line);
      else out.push({ type: "tries", id: item.id, at: item.at, trust: item.trust, tries: [item.line] });
    } else out.push(item);
  }
  return out;
}

export function Choices({ choice, fresh }: { choice: Decision["choice"]; fresh?: boolean }) {
  return (
    <p className={css.choices}>
      {(Object.keys(CHOICES) as Decision["choice"][]).map((key) => (
        <span key={key} className={cn(css.choice, key === choice && css.picked)} aria-hidden={key !== choice}>
          {CHOICES[key]}
          {key === choice && <HandCircle fresh={fresh} />}
        </span>
      ))}
    </p>
  );
}

function Quote({ children }: { children: ReactNode }) {
  return <p className={css.words}>“{children}”</p>;
}

/** The line's own words. When the partner has just confirmed it, the pen writes over the pencil. */
export function What({ line, fresh, big }: { line: Pick<Line, "what" | "trust">; fresh?: boolean; big?: boolean }) {
  const size = big ? css.lead : css.what;
  if (!fresh) return <p className={cn(size, css[line.trust])}>{line.what}</p>;
  return (
    <p className={cn(size, css.over)}>
      <span className={cn(css.pen, css.confirmed)}>{line.what}</span>
      <span className={cn(css.pencilUnder, css.said)} aria-hidden="true">
        {line.what}
      </span>
    </p>
  );
}

/** Date, names, who confirmed. Each part stays whole, so a name never breaks across two lines. */
export function How({ parts }: { parts: (string | null | undefined)[] }) {
  return (
    <p className={css.how}>
      {parts.filter(Boolean).map((part, i) => (
        <span key={i}>
          {i > 0 && " · "}
          <span className="inline-block">{part}</span>
        </span>
      ))}
    </p>
  );
}

/** "If I did it again", in the maker's own words. Outside the team it shows only once our team has read it. */
export function Again({ words, world, viewerId, className }: { words: Words; world: World; viewerId: string; className?: string }) {
  const text = readable(words, world, viewerId);
  if (!text) return null;
  return (
    <>
      <p className={cn(css.own, className)}>
        {RECORD.ifAgain(namesFor(world, viewerId, [words.byId]))}: {text}
      </p>
      {words.byId === viewerId && !words.checked && <p className={css.how}>{words.hidden ? RECORD.againHeld : RECORD.againWaits}</p>}
    </>
  );
}

interface LineBodyProps {
  line: Line;
  world: World;
  viewerId: string;
  project: Project;
  subjectId?: string;
  fresh: boolean;
  big: boolean;
  after?: ReactNode;
}

function LineBody({ line, world, viewerId, project, subjectId, fresh, big, after }: LineBodyProps) {
  const partner = nickOf(world, partnerOf(world, line.projectId));
  const said = readable(line.partnerSaid?.words, world, viewerId);
  const version = line.artifact?.type === "handover" ? line.artifact.version : null;
  const handover = project.handovers.find((h) => h.version === version);
  const learned = readable(line.learned, world, viewerId);
  // No names on the line means the reader is outside the project: it was the team.
  const who = line.by.length ? namesFor(world, viewerId, line.by) : (teamOf(world, project.teamId)?.name ?? "");
  const how = [
    subjectId || line.sample ? null : who,
    shortDay(line.at),
    line.sample ? null : trustWords(line, partner),
    teamCounted(line),
    line.adultId ? PROJECT.responsible(nickOf(world, line.adultId)) : null,
    line.sample && !subjectId ? SAMPLE_LINE : null,
  ];
  return (
    <>
      <What line={line} fresh={fresh} big={big} />
      {subjectId && (
        <p className={cn(css.how, css.share)}>
          {line.sample
            ? SAMPLE_LINE
            : shareWords(
                line.kind,
                namesFor(
                  world,
                  viewerId,
                  line.by.filter((id) => id !== subjectId),
                  "และ",
                ),
              )}
        </p>
      )}
      <How parts={how} />
      {line.whoBackedBy.length > 0 && <p className={css.how}>{whoWords(namesFor(world, viewerId, line.whoBackedBy), who, line.kind)}</p>}
      {line.artifact?.type === "count" && line.artifact.count > 0 && (
        <p className="mt-2">
          <Tally count={line.artifact.count} trust={line.trust} label={`${line.artifact.count} ครั้ง`} />
        </p>
      )}
      {line.artifact?.type === "sketches" && (
        <SketchPair sketches={project.sketches} crossedId={project.sketchAnswer?.cannotUseId} why={project.sketchAnswer?.why} />
      )}
      {handover && <OpenThing handover={handover} now={world.now} />}
      {said && <Quote>{said}</Quote>}
      {learned && <p className={css.own}>{learned}</p>}
      {/* On one person's page their own view sits beside the outcome instead. */}
      {!subjectId &&
        line.reflections.map((r, i) => <Again key={i} words={r} world={world} viewerId={viewerId} />)}
      {after}
    </>
  );
}

/** How many of these days the partner really used it, and how many they didn't. */
export function triedWords(tries: Line[]): string {
  const not = tries.filter((line) => line.artifact?.type === "tryDay" && line.artifact.result === "notUsed").length;
  return PROJECT.triedDays(tries.length - not, not);
}

function Tries({ tries, project }: { tries: Line[]; project: Project }) {
  const onPaper = (date: string) => {
    const version = project.tryDays.filter((day) => day.date === date).at(-1)?.version;
    return Boolean(project.handovers.find((h) => h.version === version)?.tool.paper);
  };
  return (
    <>
      <p className={cn(css.what, css.confirmed)}>{triedWords(tries)}</p>
      <ul className={css.days}>
        {tries.map((line) => {
          const day = line.artifact?.type === "tryDay" ? line.artifact : null;
          return (
            <li key={line.id}>
              <span className={css.soft}>{shortDay(day?.date ?? line.at)}</span>
              <span className={css.confirmed}>{day ? TRY_WORDS[day.result] : line.what}</span>
              {day && day.uses > 0 ? <Tally count={day.uses} trust="confirmed" label={PROJECT.counted(day.uses, onPaper(day.date))} /> : <span />}
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** One entry. If it turned to ink while they were away, the pen starts only once the row is on screen. */
function Row({ id, fresh, children }: { id: string; fresh: boolean; children: ReactNode }) {
  const ref = useRef<HTMLLIElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  useEffect(() => {
    const row = ref.current;
    if (!fresh || !row) return;
    const watch = new IntersectionObserver(([entry]) => entry.isIntersecting && setOnScreen(true), { threshold: 0.6 });
    watch.observe(row);
    return () => watch.disconnect();
  }, [fresh]);
  return (
    <li ref={ref} id={`l-${id}`} className={cn(css.row, fresh && !onScreen && css.waits)}>
      {children}
    </li>
  );
}

export interface ThreadProps {
  world: World;
  viewerId: string;
  project: Project;
  lines: Line[];
  decisions?: Decision[];
  /** On one person's page: says what they did alone and what with others, instead of listing everyone. */
  subjectId?: string;
  /** The line that says most about this person: first and larger, whatever day it was. */
  leadId?: string;
  /** Something under one line, such as the maker's "if I did it again". */
  under?: (line: Line) => ReactNode;
  /** Lines and decisions this viewer hasn't seen in ink yet. */
  fresh?: ReadonlySet<string>;
}

const NOTHING: ReadonlySet<string> = new Set();

export function Thread({ world, viewerId, project, lines, decisions = [], subjectId, leadId, under, fresh = NOTHING }: ThreadProps) {
  const items = threadItems(lines, decisions).sort((a, b) => Number(b.id === leadId) - Number(a.id === leadId));
  return (
    <ol className={css.thread}>
      {items.map((item, i) => (
        <Row key={item.id} id={item.id} fresh={fresh.has(item.id)}>
          <ThreadStroke trust={item.trust} index={i} />
          <TrustMark trust={item.trust} className={cn(css.mark, fresh.has(item.id) && css.markIn)} />
          <div>
            {item.type === "line" && (
              <LineBody
                line={item.line}
                subjectId={subjectId}
                world={world}
                viewerId={viewerId}
                project={project}
                fresh={fresh.has(item.id)}
                big={item.id === leadId}
                after={under?.(item.line)}
              />
            )}
            {item.type === "tries" && <Tries tries={item.tries} project={project} />}
            {item.type === "decision" && (
              <DecisionBody decision={item.decision} world={world} viewerId={viewerId} fresh={fresh.has(item.id)} />
            )}
          </div>
        </Row>
      ))}
    </ol>
  );
}

export function DecisionBody({
  decision,
  world,
  viewerId,
  fresh,
}: {
  decision: Decision;
  world: World;
  viewerId: string;
  fresh?: boolean;
}) {
  const note = readable(decision.note, world, viewerId);
  return (
    <>
      <Choices choice={decision.choice} fresh={fresh} />
      <p className={css.why}>“{decision.why}”</p>
      {note && <Quote>{note}</Quote>}
      <How parts={[nickOf(world, decision.byId), shortDay(decision.at)]} />
    </>
  );
}
