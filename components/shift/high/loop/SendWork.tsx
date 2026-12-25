"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { type Block, blockById, FOUNDATION_COPY, LEVEL_COPY, REACTION_COPY } from "@/lib/content/shift-high/blocks";
import { PLAN_ASK, RESULT_ASK } from "@/lib/content/shift-high/stop-guide";
import { dayAskAt, FINISH_STOP, STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { setBlock } from "@/lib/shift-high/foundation";
import { type Done, FIRST_TRY, LINE_MAX, lastNote, type LoopTeam, NEEDS_DAY, nextStep, type Reaction, saidDay, sendWork, toldAbout, unanswered, waitingFor, workStop } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { cleanLine } from "@/lib/shift-high/teams";

import { type BlockDraft, BlockFields, changesBlock, draftOf, evidenceOf, lacksEvidence, NEEDS_EVIDENCE } from "./BlockFields";
import { SentBoard } from "./BoardPieces";
import { LassoBoard } from "./LassoBoard";
import { LineBox } from "./LineBox";
import s from "./loop.module.css";
import { useDraft, useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";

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

type Draft = {
  done: Done | null;
  forWho: string;
  reaction: Reaction | null;
  happened: string;
  /** Null until the team touches it, so the fields show what is saved now. */
  block: BlockDraft | null;
  picked: string[];
  changed: string;
  plan: string;
  /** When the stop's main thing happened. Empty: not yet. */
  proof: string;
  answer: string;
  help: string;
};
const EMPTY: Draft = { done: null, forWho: "", reaction: null, happened: "", block: null, picked: [], changed: "", plan: "", proof: "", answer: "", help: "" };

type Field = "done" | "forWho" | "reaction" | "happened" | "block" | "picked" | "changed" | "plan";
type Missing = Partial<Record<Field, string>>;

/** Whether there is anything to try yet: at the first stops a team only talks and watches. */
const hasTry = (team: LoopTeam) => workStop(team) >= FIRST_TRY;
const wasTried = (draft: Draft) => draft.reaction !== null && draft.reaction !== "none";
/** Something to try, and nobody has: the team says what it will test instead of what changed its mind. */
const isUntried = (team: LoopTeam, draft: Draft) => hasTry(team) && draft.reaction === "none";

/** Sending again to say the day starts from what was sent, so nothing is typed twice. "Nobody tried it" is asked again: that may be what changed. */
function lastTime(team: LoopTeam): Partial<Draft> {
  const send = waitingFor(team) && unanswered(team);
  if (!send) return {};
  const { forWho, reaction, happened, board, changed, answer, help } = send;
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

/** Everything still missing, each with what to do about it. DRAFT. */
function missingIn(team: LoopTeam, draft: Draft): Missing {
  const missing: Missing = {};
  if (team.focus && !draft.done) missing.done = "เลือก 1 ข้อ ยังไม่ได้ทำก็ส่งได้";
  if (!cleanLine(draft.forWho, LINE_MAX)) missing.forWho = "เขียนว่างานนี้ทำให้ใคร";
  if (hasTry(team) && !draft.reaction) missing.reaction = "เลือก 1 ข้อ ถ้ายังไม่มีใครลอง เลือกข้อนั้นได้";
  if (wasTried(draft) && !cleanLine(draft.happened, LINE_MAX)) missing.happened = "เล่าสั้นๆ ว่าเขาทำหรือพูดอะไร ถ้าตรงกับที่เดาไว้ ก็บอกว่าตรง";
  if (draft.block && lacksEvidence(draft.block)) missing.block = NEEDS_EVIDENCE;
  if (draft.picked.length === 0) missing.picked = "เลือกงานบนบอร์ดอย่างน้อย 1 ชิ้น";
  if (isUntried(team, draft)) {
    if (!cleanLine(draft.plan, LINE_MAX)) missing.plan = "เขียนสั้นๆ ว่าลองอะไร กับใคร วันไหน";
  } else if (!hasTry(team) && !cleanLine(draft.changed, LINE_MAX)) missing.changed = "ถ้าตรงกับที่เดา เขียนว่าเห็นอะไรถึงรู้";
  return missing;
}

/** Send work: fill it in, read it once more, send. What is typed stays until it is sent. */
export function SendWork() {
  const { mine: team, board, update } = useLoop();
  const router = useRouter();
  const [draft, setDraft] = useDraft<Draft>(`send:${team.id}:${team.sends.length}`, { ...EMPTY, ...lastTime(team) });
  const [checking, setChecking] = useState(false);
  const block = team.focus?.block ? blockById(team.focus.block) : null;

  // One piece of work waits for a mentor at a time, so nothing a team sends goes unread. A team whose ship is
  // waiting may send again, to say the main thing has happened.
  if (nextStep(team) !== "send" && !waitingFor(team)) {
    return (
      <div className={s.form}>
        <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
        <h1 className={m.title}>ส่งงานแล้ว</h1>
        <p className={s.goal}>พี่ยังไม่ได้ตอบงานล่าสุด คุยกันก่อน แล้วค่อยส่งรอบต่อไป</p>
        <Link className={s.main} href={LOOP_ROUTES.book}>
          เวลาคุยกับพี่
        </Link>
      </div>
    );
  }

  const send = () => {
    const pieces = board.filter((item) => draft.picked.includes(item.id));
    const untried = isUntried(team, draft);
    const input = {
      work: pieces.map((item) => item.text),
      board: pieces,
      changed: hasTry(team) ? null : cleanLine(draft.changed, LINE_MAX),
      plan: untried ? cleanLine(draft.plan, LINE_MAX) : null,
      help: cleanLine(draft.help, LINE_MAX),
      answer: cleanLine(draft.answer, LINE_MAX),
      reaction: hasTry(team) ? draft.reaction! : "none",
      happened: wasTried(draft) ? cleanLine(draft.happened, LINE_MAX) : null,
      forWho: cleanLine(draft.forWho, LINE_MAX)!,
      done: draft.done ?? "yes",
      proof: dayAsk(team, draft) && saidDay(draft.proof),
    };
    update(team.id, (old, at) => {
      const next = sendWork(old, input, at);
      if (!block || !draft.block || !changesBlock(old.foundation[block.id], draft.block, board)) return next;
      return { ...next, foundation: setBlock(next.foundation, block.id, draft.block.level, evidenceOf(draft.block, board)) };
    });
    router.push(LOOP_ROUTES.book);
  };
  const show = (on: boolean) => {
    setChecking(on);
    window.scrollTo({ top: 0 });
  };

  if (checking) return <LastLook team={team} block={block} draft={draft} onBack={() => show(false)} onSend={send} />;
  return <SendForm team={team} block={block} draft={draft} setDraft={setDraft} onReady={() => show(true)} />;
}

/** What the mentor will read, before the last tap: a request typed in the wrong box shows here. DRAFT. */
function LastLook({ team, block, draft, onBack, onSend }: { team: LoopTeam; block: Block | null; draft: Draft; onBack: () => void; onSend: () => void }) {
  const { board } = useLoop();
  const evidence = block && (draft.block ? evidenceOf(draft.block, board) : team.foundation[block.id].evidence);
  const question = lastNote(team)?.question;
  const ask = dayAsk(team, draft);
  const lines: [string, string][] = [
    ["อยากให้พี่ช่วย", draft.help.trim() || "ไม่ได้ขออะไร"],
    ...(team.focus ? [[`สิ่งที่ตกลงกันไว้: ${doneLabel(draft.done)}`, team.focus.text] as [string, string]] : []),
    ["งานนี้ทำให้ใคร", draft.forWho],
    ...(hasTry(team) ? [["คนลองแล้วเป็นยังไง", [REACTION_COPY[draft.reaction!], wasTried(draft) && draft.happened].filter(Boolean).join(": ")] as [string, string]] : [[STOPS_COPY.note.ask, draft.changed] as [string, string]]),
    ...(isUntried(team, draft) ? [[PLAN_ASK, draft.plan] as [string, string]] : []),
    ...(ask ? [[ask, saidDay(draft.proof) ?? "ทีมยังไม่ได้บอกวัน ยานจะรออยู่สถานีนี้"] as [string, string]] : []),
    ...(block ? [[evidence ? `${block.name}: ${LEVEL_COPY[(draft.block ?? draftOf(team.foundation[block.id])).level].label}` : block.name, evidence?.text ?? toldAbout(team, block) ?? FOUNDATION_COPY.nothing] as [string, string]] : []),
    ...(question ? [[`พี่ถามไว้: ${question}`, draft.answer.trim() || "ยังไม่ได้ตอบ"] as [string, string]] : []),
  ];
  return (
    <div className={s.form}>
      <h1 className={m.title}>พี่จะอ่านแบบนี้</h1>
      <p className={s.goal}>อ่านอีกรอบ แล้วค่อยส่ง</p>
      <dl className={s.look}>
        {lines.map(([label, text]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{text}</dd>
          </div>
        ))}
        <div>
          <dt>งานที่ส่ง</dt>
          <dd>
            <SentBoard items={board.filter((item) => draft.picked.includes(item.id))} />
          </dd>
        </div>
      </dl>
      <button type="button" className={s.main} onClick={onSend}>
        ส่งเลย
      </button>
      <button type="button" className={s.quiet} onClick={onBack}>
        กลับไปแก้
      </button>
    </div>
  );
}

type FormProps = { team: LoopTeam; block: Block | null; draft: Draft; setDraft: (patch: Partial<Draft>) => void; onReady: () => void };

function SendForm({ team, block, draft, setDraft, onReady }: FormProps) {
  const form = useRef<HTMLFormElement>(null);
  // How many times the team tried to send with something missing. Each one goes to the first gap.
  const [tries, setTries] = useState(0);
  const stop = STOPS[workStop(team) - 1];
  const question = lastNote(team)?.question;
  const gaps = missingIn(team, draft);
  const ask = dayAsk(team, draft);
  const missing: Missing = tries > 0 ? gaps : {};
  const count = Object.keys(missing).length;

  useEffect(() => {
    if (tries === 0) return;
    const first = form.current?.querySelector("[data-missing]");
    first?.scrollIntoView?.({ block: "start", behavior: "smooth" });
    first?.querySelector<HTMLElement>("input, textarea")?.focus({ preventScroll: true });
  }, [tries]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (Object.keys(gaps).length > 0) setTries(tries + 1);
    else onReady();
  };

  return (
    <form ref={form} className={s.form} onSubmit={submit} noValidate>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <h1 className={m.title}>ส่งงานสถานี {stop.n}</h1>
      <p className={s.goal}>{stop.question}</p>

      {team.focus && (
        <fieldset className={s.step} data-missing={missing.done && ""}>
          <legend>สิ่งที่ตกลงกันไว้ ทำแล้วหรือยัง</legend>
          <p>{team.focus.text}</p>
          <div className={s.choices}>
            {DONE.map((item) => (
              <label key={item.value}>
                <input type="radio" name="done" checked={draft.done === item.value} onChange={() => setDraft({ done: item.value })} />
                {item.label}
              </label>
            ))}
          </div>
          <Gap>{missing.done}</Gap>
        </fieldset>
      )}

      <section className={s.step} data-missing={missing.picked && ""}>
        <h2>เลือกงานที่อยากให้พี่ดู</h2>
        <p>ลากนิ้ววงรอบชิ้นงาน หรือแตะทีละชิ้น</p>
        <LassoBoard picked={new Set(draft.picked)} onPick={(ids) => setDraft({ picked: [...ids] })} />
        <Gap>{missing.picked}</Gap>
        <details className={s.more}>
          <summary>สถานีนี้พี่จะดูอะไร</summary>
          <ul className={s.list}>
            {stop.checks.map((check) => (
              <li key={check}>{check}</li>
            ))}
          </ul>
        </details>
      </section>

      {/* Asked afresh for each piece of work, because the mentor reads the answers side by side. Only sending the same work again keeps it. DRAFT */}
      <label className={s.step} data-missing={missing.forWho && ""}>
        <span className={s.stepTitle}>งานนี้ทำให้ใคร</span>
        <span className={s.soft}>เช่น แม่ค้าในโรงเรียนที่ขายคนเดียว ตอบแชตลูกค้าไม่ทันตอนเที่ยง</span>
        <LineBox value={draft.forWho} rows={2} onChange={(e) => setDraft({ forWho: e.target.value })} />
        <Gap>{missing.forWho}</Gap>
      </label>

      {/* DRAFT */}
      {hasTry(team) && (
        <fieldset className={s.step} data-missing={(missing.reaction ?? missing.happened) && ""}>
          <legend>คนลองแล้วเป็นยังไง</legend>
          <div className={s.choices}>
            {REACTIONS.map((value) => (
              <label key={value}>
                <input type="radio" name="reaction" aria-required="true" checked={draft.reaction === value} onChange={() => setDraft({ reaction: value })} />
                {REACTION_COPY[value]}
              </label>
            ))}
          </div>
          <Gap>{missing.reaction}</Gap>
          {wasTried(draft) && (
            <label className={s.line}>
              <span>{RESULT_ASK}</span>
              <LineBox value={draft.happened} rows={2} onChange={(e) => setDraft({ happened: e.target.value })} />
              <Gap>{missing.happened}</Gap>
            </label>
          )}
        </fieldset>
      )}

      {isUntried(team, draft) ? (
        <label className={s.step} data-missing={missing.plan && ""}>
          <span className={s.stepTitle}>{PLAN_ASK}</span>
          <LineBox value={draft.plan} rows={2} onChange={(e) => setDraft({ plan: e.target.value })} />
          <Gap>{missing.plan}</Gap>
        </label>
      ) : (
        !hasTry(team) && (
          <label className={s.step} data-missing={missing.changed && ""}>
            <span className={s.stepTitle}>{STOPS_COPY.note.ask}</span>
            <LineBox value={draft.changed} rows={3} onChange={(e) => setDraft({ changed: e.target.value })} />
            <Gap>{missing.changed}</Gap>
          </label>
        )
      )}

      {/* Never ticked by sending: the ship leaves only when the team says when it happened. DRAFT */}
      {ask && (
        <label className={s.step}>
          <span className={s.stepTitle}>{ask}</span>
          <span className={s.soft}>ถ้ายังไม่เกิดขึ้น เว้นไว้แล้วส่งได้ ยานจะรออยู่สถานีนี้</span>
          <LineBox value={draft.proof} rows={1} onChange={(e) => setDraft({ proof: e.target.value })} />
        </label>
      )}

      {/* Optional, so folded. Each opens by name, and a gap inside opens it. */}
      <Extra label="อยากให้พี่ช่วยเรื่องอะไร" filled={draft.help.trim() !== ""}>
        <label>
          <span className="sr-only">อยากให้พี่ช่วยเรื่องอะไร</span>
          <LineBox value={draft.help} rows={2} onChange={(e) => setDraft({ help: e.target.value })} />
        </label>
        <div className={s.chips}>
          {HELP.map((text) => (
            <button key={text} type="button" onClick={() => setDraft({ help: text })}>
              {text}
            </button>
          ))}
        </div>
      </Extra>
      {question && (
        <Extra label="ตอบคำถามที่พี่ถามไว้" filled={draft.answer.trim() !== ""}>
          <label>
            {/* DRAFT */}
            <span>{question}</span>
            <LineBox value={draft.answer} rows={2} onChange={(e) => setDraft({ answer: e.target.value })} />
          </label>
        </Extra>
      )}
      {block && (
        <Extra label={`อัปเดตหลักฐานเรื่อง ${block.name}`} filled={draft.block !== null} missing={missing.block !== undefined}>
          {/* DRAFT */}
          <BlockFields legend={`${block.name}: ตอนนี้รู้จากไหน`} draft={draft.block ?? draftOf(team.foundation[block.id])} onChange={(next) => setDraft({ block: next })} />
          <Gap>{missing.block}</Gap>
        </Extra>
      )}

      {count > 0 && (
        <p className={m.error} role="alert">
          {`ยังขาด ${count} ข้อ`}
        </p>
      )}
      <button type="submit" className={s.main}>
        ดูก่อนส่ง
      </button>
      <p className={s.soft}>ทั้งทีมเห็นสิ่งที่ส่ง ไม่ใส่ชื่อจริงหรือช่องทางติดต่อของใคร</p>
    </form>
  );
}

/** A question that may be skipped. The label says so until something is written. */
function Extra({ label, filled, missing, children }: { label: string; filled: boolean; missing?: boolean; children: ReactNode }) {
  return (
    <details className={s.fold} open={missing || undefined} data-missing={missing ? "" : undefined}>
      <summary>
        <span>
          {label}
          <small>{filled ? "เขียนไว้แล้ว" : "ข้ามได้"}</small>
        </span>
      </summary>
      {children}
    </details>
  );
}

/** What to do about one missing answer, right under it. */
function Gap({ children }: { children?: ReactNode }) {
  return children ? <span className={s.gap}>{children}</span> : null;
}
