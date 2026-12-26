"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { blockById, type BlockId, FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import { NOTE_LINES, STOP_GUIDES } from "@/lib/content/shift-high/stop-guide";
import { GREEN_STOP, STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { reached } from "@/lib/shift-high/foundation";
import { dayLine, lastSend, LINE_MAX, type LoopTeam, type NoteInput, ONE_THING_MAX, unconfirmed, writeNote } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { SAMPLE_MENTOR } from "@/lib/shift-high/loopSample";
import { cleanLine } from "@/lib/shift-high/teams";

import { AskScreen, LookRow, Picks, Starters } from "./Ask";
import { askFlow, LOOK } from "./askFlow";
import { Fold } from "./Fold";
import { LineBox } from "./LineBox";
import s from "./loop.module.css";
import { useDraft, useLoop } from "./LoopProvider";
import { type Draft as VerdictDraft, NO_DRAFT, VerdictField } from "./mentor/VerdictField";
import w from "./send.module.css";

/** The questions after a talk, one a screen, and the one a mentor may add from the last look. */
type Ask = "saw" | "days" | "pass" | "unseen" | "question" | "risk" | "next";
type Screen = Ask | "verdicts";
const EXTRAS: readonly Screen[] = ["verdicts"];

type NoteDraft = {
  at: Screen | typeof LOOK | null;
  saw: string;
  unseen: string;
  question: string;
  oneThing: string;
  when: string;
  /** Null until the mentor picks: the form never picks for them. "none": no block is riskier than the others. */
  risk: BlockId | "none" | null;
  verdicts: Partial<Record<BlockId, VerdictDraft>>;
  /** The stops whose main thing the mentor has seen proof of. Null: not asked yet. */
  confirmed: number[] | null;
  /** Someone came back by themselves. */
  green: boolean;
  /** The two checks of a stop that waits for a yes. Null: not asked yet. */
  seen: [boolean, boolean] | null;
};
const EMPTY: NoteDraft = { at: null, saw: "", unseen: "", question: "", oneThing: "", when: "", risk: null, verdicts: {}, confirmed: null, green: false, seen: null };

const waits = (team: LoopTeam) => lastSend(team)?.status === "waiting";
/** The stop of the work being talked about, which may be one behind where the team is now. */
const stopOf = (team: LoopTeam) => lastSend(team)?.stop ?? team.stop;

/** Only the questions this team's note needs, in order. */
function asksFor(team: LoopTeam): Ask[] {
  const hasDays = unconfirmed(team).length > 0 || stopOf(team) === GREEN_STOP;
  const asks: (Ask | false)[] = ["saw", hasDays && "days", waits(team) && "pass", "unseen", "question", "risk", "next"];
  return asks.filter((ask) => ask !== false);
}

const blank = (text: string) => !cleanLine(text, LINE_MAX);

/** A block the mentor doubts without saying why. The team would not know what to do with that. */
function unexplained(draft: NoteDraft): BlockId | undefined {
  return (Object.keys(draft.verdicts) as BlockId[]).find((id) => draft.verdicts[id]?.kind === "questioned" && blank(draft.verdicts[id].why));
}

/** What is still missing on one screen. Null: nothing. DRAFT */
function gapAt(draft: NoteDraft, at: Screen): string | null {
  switch (at) {
    case "saw":
    case "unseen":
    case "question":
      return blank(draft[at]) ? "เขียนสั้นๆ 1 บรรทัด" : null;
    case "days":
      return draft.confirmed ? null : "";
    case "pass":
      return draft.seen ? null : "";
    case "risk":
      return draft.risk ? null : "เลือก 1 ข้อ";
    case "next":
      if (blank(draft.oneThing)) return "ทีมเลือกทำอะไร";
      return blank(draft.when) ? "ทีมจะทำวันไหน" : null;
    case "verdicts": {
      const id = unexplained(draft);
      return id ? `บอกสั้นๆ ว่าทำไมยังไม่แน่ใจเรื่อง "${blockById(id).name}"` : null;
    }
  }
}

function readVerdicts(drafts: NoteDraft["verdicts"]): NoteInput["verdicts"] {
  const verdicts: NoteInput["verdicts"] = {};
  for (const [id, draft] of Object.entries(drafts)) {
    if (draft.kind) verdicts[id as BlockId] = { kind: draft.kind, why: cleanLine(draft.why, LINE_MAX) };
  }
  return verdicts;
}

/** After the talk: one question a screen, then what the whole team will read. */
export function NoteForm({ id }: { id: string }) {
  const { teams, update, switchTeam } = useLoop();
  const team = teams.find((item) => item.id === id)!;
  const [draft, setDraft] = useDraft<NoteDraft>(`note:${id}:${team.notes.length}`, EMPTY);
  const [sent, setSent] = useState(false);
  if (sent) return <Sent team={team} />;

  const asks = asksFor(team);
  const { at, go, answer } = askFlow<NoteDraft, Screen>({ draft, setDraft, asksFor: () => asks, gapAt, extras: EXTRAS });
  const send = () => {
    const line = (key: "saw" | "unseen" | "question" | "when") => cleanLine(draft[key], LINE_MAX)!;
    const input: NoteInput = {
      saw: line("saw"),
      unseen: line("unseen"),
      question: line("question"),
      oneThing: cleanLine(draft.oneThing, ONE_THING_MAX)!,
      when: line("when"),
      mentor: SAMPLE_MENTOR,
      block: draft.risk === "none" ? null : draft.risk,
      seen: waits(team) ? draft.seen : null,
      green: draft.green,
      confirmed: draft.confirmed ?? [],
      verdicts: readVerdicts(draft.verdicts),
    };
    update(id, (old, now) => writeNote(old, input, now));
    // From here the student side shows this team, so the mentor can read the note as it does.
    switchTeam(id);
    setSent(true);
    window.scrollTo({ top: 0 });
  };

  if (at === LOOK) return <LastLook draft={draft} asks={asks} onEdit={go} onSend={send} />;
  return <OneAsk key={at} team={team} draft={draft} at={at} asks={asks} setDraft={(patch) => setDraft({ ...patch, at })} go={go} answer={answer} />;
}

type AskProps = {
  team: LoopTeam;
  draft: NoteDraft;
  at: Screen;
  asks: Ask[];
  setDraft: (patch: Partial<NoteDraft>) => void;
  go: (screen: Screen | typeof LOOK) => void;
  answer: (patch: Partial<NoteDraft>) => void;
};

/** One question on its own screen. Ticks may all stay empty: that is an answer too. */
function OneAsk({ team, draft, at, asks, setDraft, go, answer }: AskProps) {
  const stop = STOPS[stopOf(team) - 1];
  const place = asks.indexOf(at as Ask);
  const confirmed = draft.confirmed ?? [];
  const seen = draft.seen ?? [false, false];
  const settled: Partial<NoteDraft> = {};
  if (at === "days") settled.confirmed = confirmed;
  if (at === "pass") settled.seen = seen;
  const gap = gapAt({ ...draft, ...settled }, at);
  const back = () => {
    if (place > 0) go(asks[place - 1]);
    // An unfinished extra is dropped, never sent half filled.
    else if (gap) answer({ verdicts: {} });
    else go(LOOK);
  };
  const box = (key: "saw" | "unseen" | "question", placeholder?: string) => (
    <LineBox value={draft[key]} rows={3} placeholder={placeholder} aria-labelledby="ask" onChange={(e) => setDraft({ [key]: e.target.value })} />
  );
  const risky = draft.risk && draft.risk !== "none" ? blockById(draft.risk) : null;

  // DRAFT
  const screens: Record<Screen, { ask: string; under?: string; body: ReactNode; next?: string | null }> = {
    saw: { ask: NOTE_LINES.saw.label, body: box("saw", NOTE_LINES.saw.hint) },
    days: {
      ask: "เห็นหลักฐานข้อไหนแล้ว",
      under: "ข้อที่ไม่ติ๊ก ทีมยังไปต่อได้",
      body: (
        <>
          {unconfirmed(team).map((n) => (
            <Tick key={n} on={confirmed.includes(n)} onChange={() => setDraft({ confirmed: confirmed.includes(n) ? confirmed.filter((item) => item !== n) : [...confirmed, n] })}>
              {dayLine(team, n)}
            </Tick>
          ))}
          {stop.n === GREEN_STOP && (
            <Tick on={draft.green} onChange={() => setDraft({ green: !draft.green })}>
              {STOPS_COPY.green.earned}
            </Tick>
          )}
        </>
      ),
      next: confirmed.length > 0 || draft.green ? undefined : "ยังไม่เห็นเลย",
    },
    pass: {
      ask: "ผ่านสถานีสุดท้ายไหม",
      under: "เห็นครบ 2 ข้อ ทีมผ่านเลย",
      body: stop.checks.map((check, i) => (
        <Tick key={check} on={seen[i]} onChange={() => setDraft({ seen: i === 0 ? [!seen[0], seen[1]] : [seen[0], !seen[1]] })}>
          {check}
        </Tick>
      )),
      next: seen.every(Boolean) ? "ผ่าน" : "ยังไม่ผ่าน",
    },
    unseen: {
      ask: NOTE_LINES.unseen.label,
      body: (
        <>
          {box("unseen")}
          <Starters lines={stop.steps} onPick={(unseen) => setDraft({ unseen })} />
        </>
      ),
    },
    question: {
      ask: NOTE_LINES.question.label,
      body: (
        <>
          {box("question")}
          <Starters lines={STOP_GUIDES[stop.n].guide.map((guide) => guide.ask)} onPick={(question) => setDraft({ question })} />
        </>
      ),
    },
    risk: {
      ask: "เรื่องไหนเสี่ยงสุด",
      body: <Picks options={[...reached(team.stop).map((block) => ({ value: block.id, label: block.name })), { value: "none" as const, label: "ไม่มีเป็นพิเศษ" }]} chosen={draft.risk} onPick={(risk) => answer({ risk })} />,
      next: null,
    },
    next: {
      ask: NOTE_LINES.oneThing.label,
      body: (
        <>
          <LineBox value={draft.oneThing} rows={2} max={ONE_THING_MAX} aria-labelledby="ask" onChange={(e) => setDraft({ oneThing: e.target.value })} />
          <label className={s.line}>
            <span className={s.stepTitle}>{NOTE_LINES.when.label}</span>
            <LineBox value={draft.when} rows={1} placeholder="เช่น วันเสาร์ 23 ม.ค." onChange={(e) => setDraft({ when: e.target.value })} />
          </label>
          {/* Behind a tap and never in the field: the team chooses. */}
          {risky && (
            <div className={s.folds}>
              <Fold label="ทีมนึกไม่ออก">
                <p>{risky.test}</p>
              </Fold>
            </div>
          )}
        </>
      ),
    },
    verdicts: {
      ask: "พี่มองแต่ละเรื่องยังไง",
      body: [...reached(team.stop)]
        .sort((a, b) => Number(b.id === draft.risk) - Number(a.id === draft.risk))
        .map((block) => <VerdictField key={block.id} block={block} draft={draft.verdicts[block.id] ?? NO_DRAFT} onChange={(verdict) => setDraft({ verdicts: { ...draft.verdicts, [block.id]: verdict } })} />),
    },
  };
  const { ask, under, body, next } = screens[at];
  return (
    <AskScreen ask={ask} under={under} place={place} count={asks.length} home={{ href: LOOP_ROUTES.brief(team.id), label: team.name }} onBack={back} gap={gap} onNext={() => answer(settled)} next={next}>
      {body}
    </AskScreen>
  );
}

function Tick({ on, onChange, children }: { on: boolean; onChange: () => void; children: ReactNode }) {
  return (
    <label className={w.tick}>
      <input type="checkbox" checked={on} onChange={onChange} />
      {children}
    </label>
  );
}

type LookProps = { draft: NoteDraft; asks: Ask[]; onEdit: (screen: Screen) => void; onSend: () => void };

/** What the whole team will read, before the last tap. Every line opens its own question again. DRAFT */
function LastLook({ draft, asks, onEdit, onSend }: LookProps) {
  const ticked = (draft.confirmed?.length ?? 0) + Number(draft.green);
  const said: Record<Ask, [string, string]> = {
    saw: [NOTE_LINES.saw.label, draft.saw],
    days: ["เห็นหลักฐานแล้ว", ticked > 0 ? `${ticked} ข้อ` : "ยังไม่เห็นเลย"],
    pass: ["สถานีสุดท้าย", draft.seen?.every(Boolean) ? "ผ่าน" : "ยังไม่ผ่าน แก้แล้วส่งใหม่ได้"],
    unseen: [NOTE_LINES.unseen.label, draft.unseen],
    question: [NOTE_LINES.question.label, draft.question],
    risk: ["เรื่องที่เสี่ยงสุด", draft.risk && draft.risk !== "none" ? blockById(draft.risk).name : "ไม่มีเป็นพิเศษ"],
    next: [`ทีมจะทำ · ${draft.when}`, draft.oneThing],
  };
  const verdicts = Object.entries(draft.verdicts).flatMap(([id, { kind }]) => (kind ? [`${blockById(id as BlockId).name}: ${FOUNDATION_COPY[kind]}`] : []));
  return (
    <div className={s.form}>
      <h1 className={m.title}>ทีมจะเห็นแบบนี้</h1>
      <ul className={w.look}>
        {asks.map((ask) => (
          <LookRow key={ask} label={said[ask][0]} text={said[ask][1]} onEdit={() => onEdit(ask)} />
        ))}
        <LookRow label="พี่มองแต่ละเรื่อง" text={verdicts.join(" · ")} add="บอกว่าเห็นด้วยหรือยังไม่แน่ใจ" onEdit={() => onEdit("verdicts")} />
      </ul>
      <button type="button" className={s.main} onClick={onSend}>
        ส่งให้ทั้งทีม
      </button>
      <p className={s.soft}>ทั้งทีมอ่านได้ทุกบรรทัด</p>
    </div>
  );
}

function Sent({ team }: { team: LoopTeam }) {
  return (
    <div className={s.form}>
      <h1 className={m.title}>{team.finished ? `${team.name} ผ่านครบ 7 สถานีแล้ว` : "ส่งแล้ว"}</h1>
      <Link className={s.main} href={LOOP_ROUTES.queue}>
        ไปทีมต่อไป
      </Link>
      <Link className={s.link} href={LOOP_ROUTES.team}>
        ดูหน้าที่ทีมเห็น
      </Link>
    </div>
  );
}
