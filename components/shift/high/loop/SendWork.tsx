"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { blockById, REACTION_COPY } from "@/lib/content/shift-high/blocks";
import { STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { setBlock } from "@/lib/shift-high/foundation";
import { type Done, LINE_MAX, lastNote, nextStep, type Reaction, sendWork, workStop } from "@/lib/shift-high/loop";
import { SAMPLE_BOARD } from "@/lib/shift-high/loopSample";
import { cleanLine } from "@/lib/shift-high/teams";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import { type BlockDraft, BlockFields, changesBlock, draftOf, evidenceOf, lacksEvidence, NEEDS_EVIDENCE } from "./BlockFields";
import { LassoBoard } from "./LassoBoard";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";

const DONE: { value: Done; label: string }[] = [
  { value: "yes", label: "ทำแล้ว" },
  { value: "partly", label: "ทำได้บางส่วน" },
  { value: "no", label: "ยังไม่ได้ทำ" },
];

/** In the order a team reads them. */
const REACTIONS: readonly Reaction[] = ["good", "lukewarm", "bad", "none"];

/** Starters for the help line. The team can change the words. DRAFT. */
const HELP = ["ช่วยดูว่าเราคิดข้ามอะไรไปไหม", "เลือกไม่ได้ว่าจะทำอะไรก่อน", "หาคนมาลองไม่ได้", "ติดเรื่องเครื่องมือ"];

/** Send work: was the last thing done, how people reacted, circle the work, what changed your mind, what help you want. */
export function SendWork() {
  const { mine: team, update } = useLoop();
  const router = useRouter();
  const [done, setDone] = useState<Done | null>(null);
  const [forWho, setForWho] = useState("");
  const [reaction, setReaction] = useState<Reaction | null>(null);
  const [happened, setHappened] = useState("");
  // Null until the team touches it, so the fields show what is saved now.
  const [blockDraft, setBlockDraft] = useState<BlockDraft | null>(null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [changed, setChanged] = useState("");
  const [help, setHelp] = useState("");
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const stop = STOPS[workStop(team) - 1];
  const question = lastNote(team)?.question;
  const block = team.focus?.block ? blockById(team.focus.block) : null;

  const tried = reaction !== null && reaction !== "none";

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const who = cleanLine(forWho, LINE_MAX);
    const what = tried ? cleanLine(happened, LINE_MAX) : null;
    const mind = cleanLine(changed, LINE_MAX);
    if (team.focus && !done) return setError("บอกก่อนว่าสิ่งที่ตกลงไว้ทำแล้วหรือยัง ยังไม่ได้ทำก็ส่งได้");
    if (!who) return setError("เขียนก่อนว่างานนี้ทำให้ใคร");
    if (!reaction) return setError("เลือกว่าคนที่ลองรู้สึกยังไง ถ้ายังไม่มีใครลอง เลือกข้อนั้นได้");
    if (tried && !what) return setError("เล่าสั้นๆ ว่าคนที่ลองทำหรือพูดอะไร");
    if (blockDraft && lacksEvidence(blockDraft)) return setError(NEEDS_EVIDENCE);
    if (picked.size === 0) return setError("วงงานบนบอร์ดก่อนส่ง");
    if (!mind) return setError("เขียนโน้ตว่าอะไรทำให้เปลี่ยนใจ ถ้าไม่เปลี่ยน บอกว่าอะไรยืนยันความคิดเดิม");
    const board = SAMPLE_BOARD.filter((item) => picked.has(item.id));
    const input = { work: board.map((item) => item.text), board, changed: mind, help: cleanLine(help, LINE_MAX), answer: cleanLine(answer, LINE_MAX), reaction, happened: what, forWho: who, done: done ?? "yes" };
    update(team.id, (old, at) => {
      const next = sendWork(old, input, at);
      if (!block || !blockDraft || !changesBlock(old.foundation[block.id], blockDraft)) return next;
      return { ...next, foundation: setBlock(next.foundation, block.id, blockDraft.level, evidenceOf(blockDraft)) };
    });
    router.push(LOOP_ROUTES.book);
  };

  // One piece of work waits for a mentor at a time, so nothing a team sends goes unread.
  if (nextStep(team) !== "send") {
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

  return (
    <form className={s.form} onSubmit={submit} onChange={() => setError(null)}>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <h1 className={m.title}>ส่งงานสถานี {stop.n}</h1>
      <p className={s.goal}>{stop.question}</p>

      {team.focus && (
        <fieldset className={s.step}>
          <legend>สิ่งที่ตกลงกันไว้ ทำแล้วหรือยัง</legend>
          <p>{team.focus.text}</p>
          <div className={s.choices}>
            {DONE.map((item) => (
              <label key={item.value}>
                <input type="radio" name="done" checked={done === item.value} onChange={() => setDone(item.value)} />
                {item.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {/* Asked afresh each time and never filled in for them: the mentor reads the answers side by side. DRAFT */}
      <label className={s.step}>
        <span className={s.stepTitle}>งานนี้ทำให้ใคร</span>
        <textarea value={forWho} rows={2} maxLength={LINE_MAX} onChange={(e) => setForWho(e.target.value)} />
      </label>

      {/* DRAFT */}
      <fieldset className={s.step}>
        <legend>คนลองแล้วเป็นยังไง</legend>
        <div className={s.choices}>
          {REACTIONS.map((value) => (
            <label key={value}>
              <input type="radio" name="reaction" aria-required="true" checked={reaction === value} onChange={() => setReaction(value)} />
              {REACTION_COPY[value]}
            </label>
          ))}
        </div>
        {tried && (
          <label>
            <span className={s.soft}>เขาทำหรือพูดอะไร</span>
            <textarea value={happened} rows={2} maxLength={LINE_MAX} onChange={(e) => setHappened(e.target.value)} />
          </label>
        )}
      </fieldset>

      {block && (
        <div className={s.step}>
          {/* DRAFT */}
          <BlockFields legend={`${block.name}: ตอนนี้แน่นแค่ไหน`} draft={blockDraft ?? draftOf(team.foundation[block.id])} onChange={setBlockDraft} />
        </div>
      )}

      <section className={s.step}>
        <h2>วงงานที่อยากให้พี่ดู</h2>
        <p>ลากนิ้ววงรอบชิ้นงาน หรือแตะทีละชิ้น</p>
        <LassoBoard items={SAMPLE_BOARD} picked={picked} onPick={setPicked} />
        <details className={s.more}>
          <summary>สถานีนี้พี่จะดูอะไร</summary>
          <ul className={s.list}>
            {stop.checks.map((check) => (
              <li key={check}>{check}</li>
            ))}
          </ul>
        </details>
      </section>

      <label className={s.step}>
        <span className={s.stepTitle}>{STOPS_COPY.note.ask}</span>
        <textarea value={changed} rows={3} maxLength={LINE_MAX} onChange={(e) => setChanged(e.target.value)} />
      </label>

      {question && (
        <label className={s.step}>
          {/* DRAFT */}
          <span className={s.stepTitle}>พี่ถามไว้ว่า</span>
          <span>{question}</span>
          <textarea value={answer} rows={2} maxLength={LINE_MAX} placeholder="ยังไม่รู้ก็เว้นไว้ได้" onChange={(e) => setAnswer(e.target.value)} />
        </label>
      )}

      <div className={s.step}>
        <label>
          <span className={s.stepTitle}>อยากให้พี่ช่วยเรื่องอะไร</span>
          <textarea value={help} rows={2} maxLength={LINE_MAX} placeholder="ไม่มีก็เว้นไว้ได้" onChange={(e) => setHelp(e.target.value)} />
        </label>
        <div className={s.chips}>
          {HELP.map((text) => (
            <button key={text} type="button" onClick={() => setHelp(text)}>
              {text}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className={m.error} role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={s.main}>
        ส่งให้พี่ดู
      </button>
      <p className={s.soft}>ทั้งทีมเห็นสิ่งที่ส่ง ไม่ใส่ชื่อจริงหรือช่องทางติดต่อของใคร</p>
    </form>
  );
}
