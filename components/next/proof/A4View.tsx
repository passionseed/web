"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { Wordmark } from "@/components/brand/Wordmark";
import { canSee, namesFor, partnerOf, recordOf, type Line, type PersonProject, type Unknown } from "@/lib/next/proof";
import {
  A4,
  COUNTED,
  KIND_WORD,
  outcomeWords,
  PAPER,
  PROJECT,
  RECORD,
  SAMPLE_LINE,
  shareWords,
  shortDay,
  teamCounted,
  TRY_WORDS,
  trustWords,
  unknownWords,
  whoWords,
  CHOICES,
} from "@/lib/next/proof/copy";
import type { Problem, World } from "@/lib/next/types";
import { nickOf, placeOf } from "@/lib/next/world/select";
import { useWorld } from "@/lib/next/world/store";
import { readable } from "@/lib/next/world/text";
import { cn } from "@/lib/utils";

import { SketchPair, Tally } from "./Artifacts";
import { ClosedDesk, Desk } from "./Desk";
import { TrustMark } from "./Marks";
import { Legend, Paper } from "./Paper";
import { Choices, triedWords } from "./Thread";
import css from "./a4.module.css";
import proof from "./proof.module.css";

/** Thai not yet in copy.ts. DRAFT: Big has the final say. */
const DRAFT = {
  back: "กลับไปที่ผลงาน",
  often: (p: Problem) =>
    [
      `เกิดสัปดาห์ละ ${p.days.length} วัน`,
      `วันละประมาณ ${p.timesPerDay} ครั้ง`,
      p.minutesEach ? `ครั้งละ ${p.minutesEach} นาที` : null,
      p.bahtEach ? `เสียครั้งละ ${p.bahtEach} บาท` : null,
    ]
      .filter(Boolean)
      .join(" "),
  guess: (partner: string) => `ตัวเลขนี้${partner}ประมาณเอง`,
  today: "ก่อนหน้านี้:",
  nothingConfirmedHere: "ในงานนี้ยังไม่มีคนนอกทีมยืนยันเรื่องไหนเลย",
};

/** Type scales to try before leaving anything out. The stylesheet never goes under 9.5 pt. */
const SCALES = [1, 0.96, 0.92, 0.88, 0.86];

export function A4View({ personId, projectId }: { personId: string; projectId?: string }) {
  const { world, me, ready } = useWorld();
  if (!ready) return null;
  const record = recordOf(world, personId);
  if (!record || record.person.role !== "maker") return <ClosedDesk title={RECORD.missing} why={RECORD.missingWhy} />;
  if (!me || !canSee(world, me.id, personId)) return <ClosedDesk title={RECORD.closed} why={RECORD.closedWhy} />;

  const { person, projects, unknowns } = record;
  const back = { href: `/next/people/${person.id}`, label: DRAFT.back };
  const chosen = projects.find((p) => p.project.id === projectId) ?? projects[0];
  if (!chosen) {
    return (
      <Desk back={back}>
        <Paper>
          <h1 className={proof.title}>{person.nick}</h1>
          <p>{A4.nothing}</p>
        </Paper>
      </Desk>
    );
  }

  return (
    <Desk back={back}>
      <Toolbar personId={person.id} world={world} projects={projects} chosenId={chosen.project.id} />
      <Fitted>
        <Page
          world={world}
          viewerId={me.id}
          personId={person.id}
          nick={person.nick}
          chosen={chosen}
          rest={projects.filter((p) => p !== chosen)}
          unknowns={unknowns}
        />
      </Fitted>
    </Desk>
  );
}

interface ToolbarProps {
  personId: string;
  world: World;
  projects: PersonProject[];
  chosenId: string;
}

/** Screen only. */
function Toolbar({ personId, world, projects, chosenId }: ToolbarProps) {
  const router = useRouter();
  return (
    <div className={css.toolbar}>
      {projects.length > 1 && (
        <select
          className={css.pick}
          aria-label={A4.pick}
          value={chosenId}
          onChange={(e) => router.replace(`/next/people/${personId}/a4?project=${e.target.value}`, { scroll: false })}
        >
          {projects.map((p) => (
            <option key={p.project.id} value={p.project.id}>
              {placeOf(world, p.problem.placeId)?.name}
            </option>
          ))}
        </select>
      )}
      <button type="button" className={cn("nx-btn", css.print)} onClick={() => window.print()}>
        {A4.print}
      </button>
    </div>
  );
}

/**
 * Makes the content fit one sheet: smaller type first, then the least important
 * entries (lowest data-drop first) are left out and counted in their section.
 * Idempotent, so it can run again whenever the words or the fonts change.
 */
function fit(sheet: HTMLElement) {
  const [flow, foot] = [...sheet.children] as HTMLElement[];
  const items = [...sheet.querySelectorAll<HTMLElement>("[data-drop]")].sort((a, b) => Number(a.dataset.drop) - Number(b.dataset.drop));
  const notes = [...sheet.querySelectorAll<HTMLElement>("[data-more]")];
  // Everything left out last time, even what has since stopped being droppable.
  sheet.querySelectorAll<HTMLElement>("[hidden]").forEach((el) => (el.hidden = false));
  notes.forEach((el) => (el.hidden = true));
  const style = getComputedStyle(sheet);
  // A few spare pixels, so the printer's rounding can't push the last line off.
  const room = sheet.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - 6;
  const over = () => flow.offsetHeight + foot.offsetHeight > room;
  for (const scale of SCALES) {
    sheet.style.setProperty("--k", String(scale));
    if (!over()) return;
  }
  const left = new Map<HTMLElement, number>();
  for (const item of items) {
    const note = item.closest("section")?.querySelector<HTMLElement>("[data-more]");
    if (!note) continue;
    item.hidden = true;
    left.set(note, (left.get(note) ?? 0) + 1);
    note.textContent = A4.more(left.get(note)!);
    note.hidden = false;
    if (!over()) return;
  }
}

/** The 210 x 297 mm sheet, scaled on screen to whatever width there is. */
function Fitted({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLElement>(null);
  const [size, setSize] = useState<{ scale: number; width: number; height: number }>();

  useLayoutEffect(() => {
    if (sheet.current) fit(sheet.current);
  });

  useLayoutEffect(() => {
    const box = frame.current;
    const page = sheet.current;
    if (!box || !page) return;
    const measure = () => {
      const scale = Math.min(1, box.clientWidth / page.offsetWidth);
      setSize({ scale, width: page.offsetWidth * scale, height: page.offsetHeight * scale });
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    // Thai font files arrive after the first paint and change where lines break.
    const refit = () => fit(page);
    document.fonts.ready.then(refit);
    document.fonts.addEventListener("loadingdone", refit);
    return () => {
      watch.disconnect();
      document.fonts.removeEventListener("loadingdone", refit);
    };
  }, []);

  return (
    <div ref={frame} className={css.frame}>
      <div className={css.hold} style={size && { width: size.width, height: size.height }}>
        <article
          ref={sheet}
          className={css.sheet}
          style={{ transform: size && `scale(${size.scale})`, visibility: size ? undefined : "hidden" }}
        >
          {children}
        </article>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={css.section}>
      <h2 className={css.h2}>{title}</h2>
      <div className={css.content}>
        {children}
        <p className={css.more} data-more hidden />
      </div>
    </section>
  );
}

const TRUST_WEIGHT = { confirmed: 2, shown: 1, said: 0, disputed: -1 } as const;
const KIND_WEIGHT = { fix: 5, build: 4, try: 3, sketch: 2, talk: 1, visit: 1, decision: 0 } as const;

/** Lower goes first. Within a tier, the later a thing is in its list of importance the sooner it goes. */
const drop = (tier: number, place: number) => tier * 100 + (99 - place);

interface PageProps {
  world: World;
  viewerId: string;
  personId: string;
  nick: string;
  chosen: PersonProject;
  rest: PersonProject[];
  unknowns: Unknown[];
}

function Page({ world, viewerId, personId, nick, chosen, rest, unknowns }: PageProps) {
  const { project, problem, team, own, others, best, partnerId } = chosen;
  const partner = nickOf(world, partnerId);

  const byStrength = own
    .filter((l) => l !== best)
    .sort((a, b) => TRUST_WEIGHT[b.trust] - TRUST_WEIGHT[a.trust] || KIND_WEIGHT[b.kind] - KIND_WEIGHT[a.kind]);
  // What they did alone comes before what they did with others, so the two never blur on paper.
  const alone = (line: Line) => (line.sample ? -1 : Number(line.by.length === 1));
  const ownShown = best ? [best, ...own.filter((l) => l !== best).sort((a, b) => alone(b) - alone(a))] : [];
  const ownDrop = (line: Line) => {
    if (line === best) return undefined;
    const place = byStrength.indexOf(line);
    return drop(place >= 5 ? 3 : place >= 2 ? 7 : 12, place);
  };

  const teamLines = others.filter((l) => l.kind !== "try");
  const teamDrop = (index: number) => {
    const place = teamLines.length - 1 - index;
    return drop(place >= 3 ? 2 : place >= 1 ? 5 : 9, place);
  };
  const drawn = chosen.lines.some((l) => l.artifact?.type === "sketches") && project.sketches.length > 0;

  return (
    <>
      <div className={css.flow}>
        <header className={css.head}>
          <h1 className={css.nick}>{nick}</h1>
          <p>
            {team.name}
            <br />
            {placeOf(world, problem.placeId)?.name}
          </p>
        </header>

        <Section title={A4.did(nick)}>
          {ownShown.length ? (
            <ul className={css.list}>
              {ownShown.map((line) => (
                <OwnLine
                  key={line.id}
                  world={world}
                  viewerId={viewerId}
                  subjectId={personId}
                  line={line}
                  lead={line === best}
                  rank={ownDrop(line)}
                />
              ))}
            </ul>
          ) : (
            <p className={css.said}>{RECORD.nothingOwn(nick)}</p>
          )}
        </Section>

        <Section title={A4.why}>
          <p className={css.strong}>{problem.title}</p>
          <p>
            {DRAFT.often(problem)} <span className={css.meta}>({DRAFT.guess(partner)})</span>
          </p>
          {problem.today && (
            <p>
              {DRAFT.today} {problem.today}
            </p>
          )}
        </Section>

        {(teamLines.length > 0 || drawn) && (
          <Section title={A4.how}>
            <div className={css.how}>
              {teamLines.length > 0 && (
                <ul className={css.list}>
                  {teamLines.map((line, i) => (
                    <li key={line.id} className={css.row} data-drop={teamDrop(i)}>
                      <TrustMark trust={line.trust} className={css.mark} />
                      <p className={css[line.trust]}>
                        {line.what}{" "}
                        <span className={css.meta}>
                          <Parts parts={[line.sample ? SAMPLE_LINE : namesFor(world, viewerId, line.by), shortDay(line.at)]} />
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {drawn && (
                <div className={css.drawings} data-drop={drop(8, 0)}>
                  <SketchPair sketches={project.sketches} crossedId={project.sketchAnswer?.cannotUseId} why={project.sketchAnswer?.why} />
                </div>
              )}
            </div>
          </Section>
        )}

        <Result world={world} viewerId={viewerId} chosen={chosen} />

        <Unknowns world={world} chosen={chosen} rest={rest} unknowns={unknowns} />

        {rest.length > 0 && (
          <Section title={A4.others}>
            <ul className={css.list}>
              {rest.map((p, i) => (
                <OtherProject key={p.project.id} world={world} record={p} nick={nick} rank={drop(i >= 2 ? 6 : 10, i)} />
              ))}
            </ul>
          </Section>
        )}
      </div>

      <footer className={css.foot}>
        <Legend />
        <p>
          <Wordmark /> {PAPER.notChecked}
        </p>
        <p>
          {PAPER.sample} · {PAPER.asOf(world.now)} · <Wordmark />
        </p>
      </footer>
    </>
  );
}

/** Each part stays whole, so a name never breaks across two lines. */
function Parts({ parts }: { parts: (string | null)[] }) {
  return parts.filter(Boolean).map((part, i) => (
    <span key={i}>
      {i > 0 && " · "}
      <span className={css.whole}>{part}</span>
    </span>
  ));
}

interface OwnLineProps {
  world: World;
  viewerId: string;
  subjectId: string;
  line: Line;
  lead: boolean;
  rank?: number;
}

function OwnLine({ world, viewerId, subjectId, line, lead, rank }: OwnLineProps) {
  const who = namesFor(world, viewerId, line.by);
  const partner = nickOf(world, partnerOf(world, line.projectId));
  const said = readable(line.partnerSaid?.words, world, viewerId);
  const count = line.artifact?.type === "count" ? line.artifact.count : 0;
  return (
    <li className={cn(css.row, lead && css.leadRow)} data-drop={rank}>
      <TrustMark trust={line.trust} className={css.mark} />
      <div>
        <p className={css[line.trust]}>{line.what}</p>
        {said && <p className={css.confirmed}>“{said}”</p>}
        <p className={css.meta}>
          <span className={css.strong}>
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
          </span>
          {" · "}
          <Parts
            parts={[
              shortDay(line.at),
              line.sample ? null : trustWords(line, partner),
              teamCounted(line),
              line.adultId ? PROJECT.responsible(nickOf(world, line.adultId)) : null,
            ]}
          />
          {count > 0 && (
            <span className={css.tally}>
              <Tally count={count} trust={line.trust} label={`${count} ครั้ง`} />
            </span>
          )}
        </p>
        {line.whoBackedBy.length > 0 && <p className={css.meta}>{whoWords(namesFor(world, viewerId, line.whoBackedBy), who, line.kind)}</p>}
      </div>
    </li>
  );
}

/** What came of it. A stop or a fix always carries its reason and what the team did next. */
function Result({ world, viewerId, chosen }: { world: World; viewerId: string; chosen: PersonProject }) {
  const { outcome, decisions, lines, partnerId, measured } = chosen;
  const partner = nickOf(world, partnerId);
  const { head, detail } = outcomeWords(outcome, partner);
  const decision = outcome.decision;
  const note = readable(decision?.note, world, viewerId);
  const tries = lines.filter((l) => l.kind === "try");
  const after = outcome.state === "stopped" || outcome.state === "fixing" ? outcome.afterwards : null;
  return (
    <Section title={A4.result}>
      {decision ? (
        <>
          <div className={css.choices}>
            <Choices choice={decision.choice} />
          </div>
          <p className={css.why}>“{decision.why}”</p>
          {note && <p className={css.confirmed}>“{note}”</p>}
          <p className={css.meta}>
            {partner} · {shortDay(decision.at)}
          </p>
        </>
      ) : null}
      <p>
        <span className={css.strong}>{head}</span>
        {detail && <span className={css.meta}> {detail}</span>}
        {outcome.usedOnDays > 0 && (
          <span className={css.tally}>
            <Tally count={outcome.usedOnDays} trust="confirmed" label={`${outcome.usedOnDays} วัน`} />
          </span>
        )}
      </p>
      {measured && (
        <p>
          {COUNTED.before} <b className={css.confirmed}>{COUNTED.perDay(measured.before.perDay)}</b> ({COUNTED.days(measured.before.days)})
          {" · "}
          {COUNTED.after} <b className={css.confirmed}>{COUNTED.perDay(measured.after.perDay)}</b> (
          {COUNTED.duringDays(measured.after.days, measured.usedDays)}){" "}
          <span className={css.meta}>{COUNTED.by(partner, chosen.problem.title)}</span>
        </p>
      )}
      {tries.length > 0 && (
        <p data-drop={drop(4, 0)}>
          {triedWords(tries)}:{" "}
          {tries.map((line, i) => {
            const day = line.artifact?.type === "tryDay" ? line.artifact : null;
            return (
              <span key={line.id} className={css[line.trust]}>
                {i > 0 && " · "}
                <span className={css.whole}>
                  {shortDay(day?.date ?? line.at)} {day ? TRY_WORDS[day.result] : line.what}
                </span>
              </span>
            );
          })}
        </p>
      )}
      {decisions.slice(0, -1).map((d, i) => (
        <p key={d.id} className={css.meta} data-drop={drop(1, i)}>
          {shortDay(d.at)} {CHOICES[d.choice]}: <span className={css.confirmed}>“{d.why}”</span>
        </p>
      ))}
      {after &&
        (after.length ? (
          <div>
            <p className={css.strong}>{RECORD.after}</p>
            {after.map((line, i) => (
              <p key={line.id} className={css[line.trust]} data-drop={i === after.length - 1 ? undefined : drop(3, after.length - 2 - i)}>
                {line.what}{" "}
                <span className={css.meta}>
                  <Parts parts={[line.sample ? SAMPLE_LINE : namesFor(world, viewerId, line.by), shortDay(line.at)]} />
                </span>
              </p>
            ))}
          </div>
        ) : (
          <p className={css.meta}>{RECORD.noAfter}</p>
        ))}
    </Section>
  );
}

function Unknowns({ world, chosen, rest, unknowns }: { world: World; chosen: PersonProject; rest: PersonProject[]; unknowns: Unknown[] }) {
  const stale = [chosen, ...rest].find((p) => p.outcome.stale);
  const partner = nickOf(world, (stale ?? chosen).partnerId);
  const untried = chosen.outcome.state === "going";
  // The list is worked out across every project, so say what is true of the one printed large too.
  const all = untried ? [...new Set<Unknown>([...unknowns.filter((u) => u !== "one-partner-only"), "not-tried-yet"])] : unknowns;
  const noInk = !all.includes("nothing-confirmed") && !chosen.decisions.length && !chosen.lines.some((l) => l.trust === "confirmed");
  if (!all.length && !noInk) return null;
  return (
    <Section title={A4.unknown}>
      {noInk && <p>{DRAFT.nothingConfirmedHere}</p>}
      {all.map((u) => (
        <p key={u}>{unknownWords(u, partner)}</p>
      ))}
    </Section>
  );
}

function OtherProject({ world, record, nick, rank }: { world: World; record: PersonProject; nick: string; rank: number }) {
  const { problem, own, outcome, partnerId } = record;
  const { head } = outcomeWords(outcome, nickOf(world, partnerId));
  // One word per kind of thing they did, in pen if the partner confirmed any line of that kind.
  const real = own.filter((l) => !l.sample);
  const kinds = [...new Set(real.map((l) => l.kind))].map((kind) => ({
    kind,
    trust: real.some((l) => l.kind === kind && l.trust === "confirmed") ? ("confirmed" as const) : ("said" as const),
  }));
  return (
    <li data-drop={rank}>
      <span className={css.strong}>{placeOf(world, problem.placeId)?.name}</span>
      {" · "}
      {kinds.length ? (
        <>
          {nick}:{" "}
          {kinds.map(({ kind, trust }, i) => (
            <span key={kind} className={css[trust]}>
              {i > 0 && ", "}
              {KIND_WORD[kind]}
            </span>
          ))}
        </>
      ) : (
        <>{own.length ? SAMPLE_LINE : RECORD.nothingOwn(nick)}</>
      )}
      {" · "}
      {head}
      {outcome.decision && outcome.state !== "kept" && <span className={css.confirmed}> “{outcome.decision.why}”</span>}
    </li>
  );
}
