"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { type Block, blockById, FOUNDATION_COPY, LEVEL_COPY, REACTION_COPY } from "@/lib/content/shift-high/blocks";
import { PLAN_ASK, RESULT_ASK } from "@/lib/content/shift-high/stop-guide";
import { dayAskAt, FINISH_STOP, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { setBlock } from "@/lib/shift-high/foundation";
import { type Done, FIRST_TRY, LINE_MAX, lastNote, lastSend, type LoopTeam, NEEDS_DAY, nextStep, type Reaction, saidDay, sendWork, toldAbout, unanswered, waitingFor, workStop } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { cleanLine } from "@/lib/shift-high/teams";

import { type BlockDraft, BlockFields, changesBlock, draftOf, evidenceOf, lacksEvidence, NEEDS_EVIDENCE } from "./BlockFields";
import { SentBoard } from "./BoardPieces";
import { LassoBoard } from "./LassoBoard";
import { LineBox } from "./LineBox";
import s from "./loop.module.css";
import { useDraft, useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import w from "./send.module.css";

const DONE: { value: Done; label: string }[] = [
  { value: "yes", label: "ทำแล้ว" },
  { value: "partly", label: "ทำได้บางส่วน" },
  { value: "no", label: "ยังไม่ได้ทำ" },
];

const doneLabel = (done: Done | null) => DONE.find((item) => item.value === done)?.label ?? "";

/** In the order a team reads them. */
const REACTIONS: readonly Reaction[] = ["good", "lukewarm", "bad", "cant", "none"];

/** Starters for the help line. The team can change the words. DRAFT. */
const HELP = ["ช่วยดูว่าเราคิดข้ามอะไรไปไหม", "เลือกไม่ได้ว่าจะทำอะไรก่อน", "หาคนมาลองไม่ได้", "ติดเรื่องเครื่องมือ"];

/** The questions a piece of work must answer, one a screen, and three a team may add from the last look. */
type Ask = "done" | "picked" | "forWho" | "reaction" | "happened" | "plan" | "changed" | "day";
type Extra = "help" | "answer" | "block";
type Screen = Ask | Extra | "look";

type Draft = {
  /** The screen that is open. Null: the first question without an answer. */
  at: Screen | null;
  done: Done | null;
  forWho: string;
  reaction: Reaction | null;
  happened: string;
  /** Null until the team touches it, so the fields show what is saved now. */
  block: BlockDraft | null;
  picked: string[];
  changed: string;
  plan: string;
  /** When the stop's main thing happened. Null: not asked yet. Empty: not yet. */
  proof: string | null;
  answer: string;
  help: string;
};
const EMPTY: Draft = { at: null, done: null, forWho: "", reaction: null, happened: "", block: null, picked: [], changed: "", plan: "", proof: null, answer: "", help: "" };

/** Whether there is anything to try yet: at the first stops a team only talks and watches. */
const hasTry = (team: LoopTeam) => workStop(team) >= FIRST_TRY;
const wasTried = (draft: Draft) => draft.reaction !== null && draft.reaction !== "none";
/** Something to try, and nobody has: the team says what it will test instead of what changed its mind. */
const isUntried = (team: LoopTeam, draft: Draft) => hasTry(team) && draft.reaction === "none";

/**
 * What the team need not type twice. Who the work is for stays until the team changes it on the last look.
 * Sending again to say the day keeps the rest too, except "nobody tried it": that may be what changed.
 */
function lastTime(team: LoopTeam): Partial<Draft> {
  const forWho = lastSend(team)?.forWho ?? "";
  const send = waitingFor(team) && unanswered(team);
  if (!send) return { forWho };
  const { reaction, happened, board, changed, answer, help } = send;
  return {
    forWho,
    reaction: reaction === "none" ? null : reaction,
    happened: happened ?? "",
    picked: board.map((item) => item.id),
    changed: changed ?? "",
    answer: answer ?? "",
    help: help ?? "",
  };
}

/** The question about the day, when this work could answer it. Null when nobody has tried it or got to the end, or the team already said. */
function dayAsk(team: LoopTeam, draft: Draft): string | null {
  const stop = workStop(team);
  const notYet = isUntried(team, draft) || (stop === FINISH_STOP && draft.reaction === "cant");
  return notYet || team.proofs[stop] || !NEEDS_DAY.includes(stop) ? null : dayAskAt(stop);
}

/** Only the questions this team must answer, in order. */
function asksFor(team: LoopTeam, draft: Draft): Ask[] {
  const asks: (Ask | false)[] = [
    team.focus !== null && "done",
    "picked",
    "forWho",
    hasTry(team) && "reaction",
    wasTried(draft) && "happened",
    isUntried(team, draft) && "plan",
    !hasTry(team) && "changed",
    dayAsk(team, draft) !== null && "day",
  ];
  return asks.filter((ask) => ask !== false);
}

/** What is still missing on one screen, with what to do about it. Null: nothing. DRAFT. */
function gapAt(draft: Draft, at: Screen): string | null {
  const blank = (text: string) => !cleanLine(text, LINE_MAX);
  switch (at) {
    case "done":
      return draft.done ? null : "เลือก 1 ข้อ ยังไม่ได้ทำก็ส่งได้";
    case "picked":
      return draft.picked.length > 0 ? null : "เลือกอย่างน้อย 1 ชิ้น";
    case "forWho":
      return blank(draft.forWho) ? "เขียนสั้นๆ ว่าใคร" : null;
    case "reaction":
      return draft.reaction ? null : "เลือก 1 ข้อ";
    case "happened":
      return blank(draft.happened) ? "เล่าสั้นๆ ถ้าตรงกับที่เดา ก็บอกว่าตรง" : null;
    case "plan":
      return blank(draft.plan) ? "เขียนสั้นๆ ว่าลองอะไร กับใคร วันไหน" : null;
    case "changed":
      return blank(draft.changed) ? "ถ้าตรงกับที่เดา เขียนว่าเห็นอะไรถึงรู้" : null;
    case "day":
      return draft.proof === null ? "บอกวัน หรือกดว่ายังไม่เกิดขึ้น" : null;
    case "block":
      return draft.block && lacksEvidence(draft.block) ? NEEDS_EVIDENCE : null;
    default:
      return null;
  }
}

/** Send work: one question a screen, then one look at it all, then send. What is typed stays until it is sent. */
export function SendWork() {
  const { mine: team, board, update } = useLoop();
  const router = useRouter();
  const [draft, setDraft] = useDraft<Draft>(`send:${team.id}:${team.sends.length}`, { ...EMPTY, ...lastTime(team) });
  const block = team.focus?.block ? blockById(team.focus.block) : null;

  // One piece of work waits for a mentor at a time, so nothing a team sends goes unread. A team whose ship is
  // waiting may send again, to say the main thing has happened.
  if (nextStep(team) !== "send" && !waitingFor(team)) {
    return (
      <div className={s.form}>
        <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
        <h1 className={m.title}>ส่งแล้ว คุยกับพี่ก่อนนะ</h1>
        <Link className={s.main} href={LOOP_ROUTES.book}>
          เวลาคุยกับพี่
        </Link>
      </div>
    );
  }
  if (board.length === 0) {
    return (
      <div className={s.form}>
        <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
        <h1 className={m.title}>บอร์ดยังว่างอยู่</h1>
        <Link className={s.main} href={LOOP_ROUTES.board(workStop(team))}>
          เปิดบอร์ดของทีม
        </Link>
      </div>
    );
  }

  const send = () => {
    const pieces = board.filter((item) => draft.picked.includes(item.id));
    const input = {
      work: pieces.map((item) => item.text),
      board: pieces,
      changed: hasTry(team) ? null : cleanLine(draft.changed, LINE_MAX),
      plan: isUntried(team, draft) ? cleanLine(draft.plan, LINE_MAX) : null,
      help: cleanLine(draft.help, LINE_MAX),
      answer: cleanLine(draft.answer, LINE_MAX),
      reaction: hasTry(team) ? draft.reaction! : "none",
      happened: wasTried(draft) ? cleanLine(draft.happened, LINE_MAX) : null,
      forWho: cleanLine(draft.forWho, LINE_MAX)!,
      done: draft.done ?? "yes",
      proof: dayAsk(team, draft) && saidDay(draft.proof ?? ""),
    };
    update(team.id, (old, at) => {
      const next = sendWork(old, input, at);
      if (!block || !draft.block || !changesBlock(old.foundation[block.id], draft.block, board)) return next;
      return { ...next, foundation: setBlock(next.foundation, block.id, draft.block.level, evidenceOf(draft.block, board)) };
    });
    router.push(LOOP_ROUTES.book);
  };

  const asks = asksFor(team, draft);
  const open = (now: Draft) => asksFor(team, now).find((ask) => gapAt(now, ask) !== null) ?? "look";
  // A screen that no longer applies (the answer before it changed) gives way to the first open question.
  const kept = draft.at !== null && (draft.at === "look" ? open(draft) === "look" : isExtra(draft.at) || asks.includes(draft.at));
  const at = kept ? draft.at! : open(draft);
  const go = (screen: Screen) => {
    setDraft({ at: screen });
    window.scrollTo({ top: 0 });
  };
  /** Keeps an answer and goes on to the next question without one. */
  const answer = (patch: Partial<Draft>) => {
    setDraft({ ...patch, at: open({ ...draft, ...patch }) });
    window.scrollTo({ top: 0 });
  };

  if (at === "look") return <LastLook team={team} block={block} draft={draft} asks={asks} onEdit={go} onSend={send} />;
  return <OneAsk key={at} team={team} block={block} draft={draft} at={at} asks={asks} setDraft={(patch) => setDraft({ ...patch, at })} go={go} answer={answer} />;
}

const EXTRAS: readonly Screen[] = ["help", "answer", "block"];
const isExtra = (at: Screen): at is Extra => EXTRAS.includes(at);

type AskProps = {
  team: LoopTeam;
  block: Block | null;
  draft: Draft;
  at: Exclude<Screen, "look">;
  asks: Ask[];
  setDraft: (patch: Partial<Draft>) => void;
  go: (screen: Screen) => void;
  answer: (patch: Partial<Draft>) => void;
};

/** One question on its own screen. Picking an answer goes on by itself; writing one has a button. */
function OneAsk({ team, block, draft, at, asks, setDraft, go, answer }: AskProps) {
  const [tried, setTried] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  const place = asks.indexOf(at as Ask);
  const gap = gapAt(draft, at);
  // The page did not change, so a screen reader is told that the question did.
  useEffect(() => title.current?.focus({ preventScroll: true }), []);

  const next = (e: FormEvent) => {
    e.preventDefault();
    if (gap) setTried(true);
    else answer({});
  };
  const back = () => {
    if (place > 0) go(asks[place - 1]);
    // An unfinished extra is dropped, never sent half filled.
    else if (gap) answer({ block: null });
    else go("look");
  };
  const box = (key: "forWho" | "happened" | "plan" | "changed" | "help" | "answer", rows = 3, placeholder?: string) => (
    <LineBox value={draft[key]} rows={rows} placeholder={placeholder} aria-labelledby="ask" onChange={(e) => setDraft({ [key]: e.target.value })} />
  );
  const pick = <T extends string>(options: readonly { value: T; label: string }[], chosen: T | null, choose: (value: T) => void) => (
    <div className={w.picks}>
      {options.map(({ value, label }) => (
        <button key={value} type="button" aria-pressed={chosen === value} onClick={() => choose(value)}>
          {label}
        </button>
      ))}
    </div>
  );

  // DRAFT
  const screens: Record<Exclude<Screen, "look">, { ask: string; under?: string; body: ReactNode }> = {
    done: { ask: "ทำแล้วหรือยัง", under: team.focus?.text, body: pick(DONE, draft.done, (done) => answer({ done })) },
    picked: { ask: "วงงานที่อยากให้พี่ดู", body: <LassoBoard picked={new Set(draft.picked)} onPick={(ids) => setDraft({ picked: [...ids] })} /> },
    forWho: { ask: "ทำให้ใคร", body: box("forWho", 2, "เช่น แม่ค้าที่ขายคนเดียว") },
    reaction: { ask: "คนลองแล้วเป็นยังไง", body: pick(REACTIONS.map((value) => ({ value, label: REACTION_COPY[value] })), draft.reaction, (reaction) => answer({ reaction })) },
    happened: { ask: RESULT_ASK, body: box("happened") },
    plan: { ask: PLAN_ASK, body: box("plan") },
    changed: { ask: STOPS_COPY.note.ask, body: box("changed", 4, "เดาว่า… แต่เห็นว่า…") },
    day: {
      ask: dayAsk(team, draft) ?? "",
      body: (
        <>
          <LineBox value={draft.proof ?? ""} rows={1} placeholder="เช่น วันเสาร์ 9 ม.ค." aria-labelledby="ask" onChange={(e) => setDraft({ proof: e.target.value || null })} />
          <button type="button" className={s.quiet} onClick={() => answer({ proof: "" })}>
            ยังไม่เกิดขึ้น
          </button>
        </>
      ),
    },
    help: {
      ask: "อยากให้พี่ช่วยอะไร",
      body: (
        <>
          {box("help", 2)}
          <div className={s.chips}>
            {HELP.map((text) => (
              <button key={text} type="button" onClick={() => setDraft({ help: text })}>
                {text}
              </button>
            ))}
          </div>
        </>
      ),
    },
    answer: { ask: lastNote(team)?.question ?? "", body: box("answer") },
    block: {
      ask: "ตอนนี้รู้จากไหน",
      body: block && <BlockFields legend={block.name} draft={draft.block ?? draftOf(team.foundation[block.id])} onChange={(next) => setDraft({ block: next })} />,
    },
  };
  const { ask, under, body } = screens[at];
  // Picking moves on by itself, so those screens need no button.
  const picks = at === "done" || at === "reaction";

  return (
    <form className={`${s.form} ${w.ask}`} onSubmit={next} noValidate>
      {place === 0 ? (
        <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      ) : (
        <button type="button" className={s.back} onClick={back}>
          ← กลับ
        </button>
      )}
      {place >= 0 && (
        <div className={w.bar} role="img" aria-label={`ข้อ ${place + 1} จาก ${asks.length}`}>
          <i style={{ transform: `scaleX(${(place + 1) / asks.length})` }} />
        </div>
      )}
      <h1 id="ask" ref={title} tabIndex={-1} className={m.title}>
        {ask}
      </h1>
      {under && <p className={s.goal}>{under}</p>}
      {body}
      {tried && gap && (
        <p className={s.gap} role="alert">
          {gap}
        </p>
      )}
      {!picks && (
        <button type="submit" className={s.main}>
          {place >= 0 ? "ต่อไป" : "เสร็จแล้ว"}
        </button>
      )}
    </form>
  );
}

type LookProps = { team: LoopTeam; block: Block | null; draft: Draft; asks: Ask[]; onEdit: (screen: Screen) => void; onSend: () => void };

/** What the mentor will read, before the last tap. Every line opens its own question again. DRAFT. */
function LastLook({ team, block, draft, asks, onEdit, onSend }: LookProps) {
  const { board } = useLoop();
  const question = lastNote(team)?.question;
  const said: Record<Ask, [string, string]> = {
    done: [team.focus?.text ?? "", doneLabel(draft.done)],
    picked: ["งานที่ส่ง", `${draft.picked.length} ชิ้น`],
    forWho: ["ทำให้ใคร", draft.forWho],
    reaction: ["คนลองแล้ว", draft.reaction ? REACTION_COPY[draft.reaction] : ""],
    happened: ["เขาทำหรือพูดอะไร", draft.happened],
    plan: [PLAN_ASK, draft.plan],
    changed: ["เดาว่าอะไร แล้วเห็นอะไร", draft.changed],
    day: [dayAsk(team, draft) ?? "", saidDay(draft.proof ?? "") ?? "ยังไม่เกิดขึ้น ยานรออยู่ที่เดิม"],
  };
  const evidence = block && (draft.block ? evidenceOf(draft.block, board) : team.foundation[block.id].evidence);
  const known = block && (evidence ? `${LEVEL_COPY[(draft.block ?? draftOf(team.foundation[block.id])).level].label}: ${evidence.text}` : (toldAbout(team, block) ?? FOUNDATION_COPY.nothing));
  return (
    <div className={s.form}>
      <h1 className={m.title}>พี่จะเห็นแบบนี้</h1>
      <SentBoard items={board.filter((item) => draft.picked.includes(item.id))} />
      <ul className={w.look}>
        {asks.map((ask) => (
          <LookRow key={ask} label={said[ask][0]} text={said[ask][1]} onEdit={() => onEdit(ask)} />
        ))}
        {block && <LookRow label={`${block.name} รู้จากไหน`} text={known ?? ""} onEdit={() => onEdit("block")} />}
        {question && <LookRow label={question} text={draft.answer.trim()} add="ตอบคำถามพี่" onEdit={() => onEdit("answer")} />}
        <LookRow label="อยากให้พี่ช่วย" text={draft.help.trim()} add="ขอให้พี่ช่วย" onEdit={() => onEdit("help")} />
      </ul>
      <button type="button" className={s.main} onClick={onSend}>
        ส่งเลย
      </button>
      <p className={s.soft}>ทั้งทีมเห็นด้วย ไม่ใส่ชื่อจริงหรือเบอร์ของใคร</p>
    </div>
  );
}

/** One answer, or the offer to add one that may be skipped. */
function LookRow({ label, text, add, onEdit }: { label: string; text: string; add?: string; onEdit: () => void }) {
  return (
    <li>
      <button type="button" onClick={onEdit}>
        <span>
          <small>{label}</small>
          {text || `+ ${add}`}
        </span>
        <u>{text ? "แก้" : "ข้ามได้"}</u>
      </button>
    </li>
  );
}
