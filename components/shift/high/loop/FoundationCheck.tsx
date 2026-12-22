"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { type Block, type BlockId, FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import { type BlockState, reached, setBlock, strength } from "@/lib/shift-high/foundation";
import type { LoopTeam } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";
import { SAMPLE_BOARD } from "@/lib/shift-high/loopSample";

import { type BlockDraft, BlockFields, changesBlock, draftOf, evidenceOf, lacksEvidence, NEEDS_EVIDENCE } from "./BlockFields";
import f from "./foundation.module.css";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import { blockToFix, levelLine, TracePath } from "./RiskiestBlock";

/** The team's blocks, roots first, with the one to work on at the top. A weak block never blocks anything. */
export function FoundationCheck({ open }: { open: BlockId | null }) {
  const { mine: team } = useLoop();
  const { block: target, path } = blockToFix(team);
  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.team}>หน้าทีม</Back>
      <h1 className={m.title}>{FOUNDATION_COPY.title}</h1>
      <p className={s.goal}>{FOUNDATION_COPY.lead}</p>

      {path && (
        <section className={s.step}>
          <p>{FOUNDATION_COPY.trace}</p>
          <p className={s.soft}>{FOUNDATION_COPY.back}</p>
          <TracePath path={path} fix={target} state={team.foundation} />
        </section>
      )}
      <Target team={team} block={target} />

      {/* DRAFT */}
      <section className={s.step}>
        <h2>ทุกข้อ จากฐานขึ้นมา</h2>
        <ol className={f.blocks}>
          {reached(team.stop).map((block) => (
            <BlockRow key={block.id} team={team} block={block} target={block.id === target.id} open={block.id === open} />
          ))}
        </ol>
      </section>
    </div>
  );
}

/** The block to work on, its small test, and the button that makes the test the team's one thing. */
function Target({ team, block }: { team: LoopTeam; block: Block }) {
  const { update } = useLoop();
  // The mentor may have worded the test for this team already; then it is theirs, not the general one.
  const chosen = team.focus?.block === block.id;
  const choose = () => update(team.id, (old) => ({ ...old, focus: { text: block.test, by: "team", block: block.id } }));
  return (
    <section className={s.step} aria-label={FOUNDATION_COPY.riskiest}>
      <p className={f.label}>{FOUNDATION_COPY.riskiest}</p>
      <h2>{block.name}</h2>
      <p className={s.soft}>{FOUNDATION_COPY.test}</p>
      <p>{chosen ? team.focus?.text : block.test}</p>
      {/* DRAFT */}
      {chosen && (
        <p role="status">
          ตั้งเป็นสิ่งที่ทีมจะทำก่อนแล้ว{" "}
          <Link className={s.link} href={LOOP_ROUTES.team}>
            กลับหน้าทีม
          </Link>
        </p>
      )}
      {!chosen && !team.finished && (
        <button type="button" className={s.main} onClick={choose}>
          ทีมจะทำข้อนี้ก่อน
        </button>
      )}
    </section>
  );
}

function BlockRow({ team, block, target, open }: { team: LoopTeam; block: Block; target: boolean; open: boolean }) {
  const row = useRef<HTMLLIElement>(null);
  const [editing, setEditing] = useState(false);
  const state = team.foundation[block.id];

  useEffect(() => {
    if (open) row.current?.scrollIntoView?.({ block: "start" });
  }, [open]);

  return (
    <li ref={row}>
      <details open={open}>
        <summary>
          <span className={f.name}>{block.name}</span>
          <span className={f.meta}>
            {levelLine(state)}
            {target && <b> · {FOUNDATION_COPY.riskiest}</b>}
          </span>
        </summary>
        <div className={f.body}>
          <p className={s.soft}>{block.ask}</p>
          <Evidence state={state} />
          <Verdict state={state} />
          {/* DRAFT */}
          <p className={s.soft}>แบบนี้คือยังไม่แน่น: {block.weak}</p>
          {editing ? (
            <Editor team={team} block={block} onDone={() => setEditing(false)} />
          ) : (
            <button type="button" className={s.quiet} onClick={() => setEditing(true)}>
              อัปเดตข้อนี้
            </button>
          )}
        </div>
      </details>
    </li>
  );
}

/** DRAFT */
function Evidence({ state }: { state: BlockState }) {
  if (!state.evidence) return <p>ยังไม่มีหลักฐาน</p>;
  const piece = SAMPLE_BOARD.find((item) => item.id === state.evidence?.item);
  return (
    <>
      <p>{state.evidence.text}</p>
      {piece && <p className={s.soft}>บนบอร์ด: {piece.text}</p>}
    </>
  );
}

function Verdict({ state }: { state: BlockState }) {
  const { verdict } = state;
  if (!verdict) return null;
  const guess = verdict.kind === "questioned" && strength(state) === 0;
  return (
    <p>
      <b>{`${verdict.mentor}: ${FOUNDATION_COPY[verdict.kind]}`}</b>
      {verdict.why && ` · ${verdict.why}`}
      {/* DRAFT */}
      {guess && <span className={s.soft}> (ตอนนี้ยังนับเป็นเดาอยู่)</span>}
    </p>
  );
}

function Editor({ team, block, onDone }: { team: LoopTeam; block: Block; onDone: () => void }) {
  const { update } = useLoop();
  const [draft, setDraft] = useState<BlockDraft>(() => draftOf(team.foundation[block.id]));
  const [error, setError] = useState<string | null>(null);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (lacksEvidence(draft)) return setError(NEEDS_EVIDENCE);
    if (changesBlock(team.foundation[block.id], draft)) {
      update(team.id, (old) => ({ ...old, foundation: setBlock(old.foundation, block.id, draft.level, evidenceOf(draft)) }));
    }
    onDone();
  };

  return (
    <form onSubmit={save} onChange={() => setError(null)}>
      {/* DRAFT */}
      <BlockFields legend={`${block.name}: แน่นแค่ไหนแล้ว`} draft={draft} onChange={setDraft} />
      {error && (
        <p className={m.error} role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={s.main}>
        บันทึก
      </button>
    </form>
  );
}
