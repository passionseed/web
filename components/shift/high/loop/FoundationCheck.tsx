"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { type Block, type BlockId, FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import { type BlockState, reached, setBlock, strength } from "@/lib/shift-high/foundation";
import { type LoopTeam, toldAbout, weakPoint } from "@/lib/shift-high/loop";
import { LOOP_ROUTES } from "@/lib/shift-high/loopRoutes";

import { type BlockDraft, BlockFields, changesBlock, draftOf, evidenceOf, lacksEvidence, NEEDS_EVIDENCE } from "./BlockFields";
import f from "./foundation.module.css";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";
import { Back } from "./LoopShell";
import { levelLine, resultLine, weakLabel } from "./foundationLines";

/** The one block to work on with all there is to say about it, then the rest, roots first. A weak block never blocks anything. */
export function FoundationCheck({ open }: { open: BlockId | null }) {
  const { mine: team } = useLoop();
  const { block: target, path } = weakPoint(team);
  const result = resultLine(team);
  return (
    <div className={s.form}>
      <Back href={LOOP_ROUTES.story}>เรื่องของเรา</Back>
      <h1 className={m.title}>{FOUNDATION_COPY.title}</h1>
      {result && <p>{result}</p>}
      <p className={s.goal}>{result ? `${path ? FOUNDATION_COPY.trace : FOUNDATION_COPY.cant} ${FOUNDATION_COPY.back}` : FOUNDATION_COPY.lead}</p>
      <Target team={team} block={target} />

      {/* DRAFT */}
      <section className={s.step}>
        <h2>เรื่องอื่นที่ทีมต้องรู้</h2>
        <ol className={f.blocks}>
          {reached(team.stop)
            .filter((block) => block.id !== target.id)
            .map((block) => (
              <BlockRow key={block.id} team={team} block={block} open={block.id === open} />
            ))}
        </ol>
      </section>
    </div>
  );
}

/** The block to work on: what the team knows so far, its small test, and the button that makes the test the team's one thing. */
function Target({ team, block }: { team: LoopTeam; block: Block }) {
  const { update } = useLoop();
  // The mentor may have worded the test for this team already; then it is theirs, not the general one.
  const chosen = team.focus?.block === block.id;
  const label = weakLabel(team.foundation[block.id]);
  const choose = () => update(team.id, (old) => ({ ...old, focus: { text: block.test, when: null, by: "team", block: block.id } }));
  return (
    <section className={s.step} aria-label={label}>
      <p className={f.label}>{label}</p>
      <h2>{block.name}</h2>
      <div className={f.body}>
        <BlockDetails team={team} block={block} />
      </div>
      <p className={f.label}>{FOUNDATION_COPY.test}</p>
      <p className={s.strong}>{chosen ? team.focus?.text : block.test}</p>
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

/** What the team knows about one block, what a mentor thinks of it, and the way to update it. */
function BlockDetails({ team, block }: { team: LoopTeam; block: Block }) {
  const [editing, setEditing] = useState(false);
  const state = team.foundation[block.id];
  return (
    <>
      <Evidence team={team} block={block} />
      <p className={s.soft}>{`${FOUNDATION_COPY.sure}: ${levelLine(state)}`}</p>
      <Verdict state={state} />
      <p>{block.ask}</p>
      {/* DRAFT */}
      <p className={s.soft}>แบบนี้คือยังเดาอยู่: {block.weak}</p>
      {editing ? (
        <Editor team={team} block={block} onDone={() => setEditing(false)} />
      ) : (
        <button type="button" className={s.quiet} onClick={() => setEditing(true)}>
          อัปเดตข้อนี้
        </button>
      )}
    </>
  );
}

function BlockRow({ team, block, open }: { team: LoopTeam; block: Block; open: boolean }) {
  const row = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (open) row.current?.scrollIntoView?.({ block: "start" });
  }, [open]);

  return (
    <li ref={row}>
      <details open={open}>
        <summary>
          <span className={f.name}>{block.name}</span>
          <span className={f.meta}>{levelLine(team.foundation[block.id])}</span>
        </summary>
        <div className={f.body}>
          <BlockDetails team={team} block={block} />
        </div>
      </details>
    </li>
  );
}

/** DRAFT */
function Evidence({ team, block }: { team: LoopTeam; block: Block }) {
  const { board } = useLoop();
  const state = team.foundation[block.id];
  if (!state.evidence) return <p>{toldAbout(team, block) ?? FOUNDATION_COPY.nothing}</p>;
  const piece = board.find((item) => item.id === state.evidence?.item);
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
  const { update, board } = useLoop();
  const [draft, setDraft] = useState<BlockDraft>(() => draftOf(team.foundation[block.id]));
  const [error, setError] = useState<string | null>(null);

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (lacksEvidence(draft)) return setError(NEEDS_EVIDENCE);
    if (changesBlock(team.foundation[block.id], draft, board)) {
      update(team.id, (old) => ({ ...old, foundation: setBlock(old.foundation, block.id, draft.level, evidenceOf(draft, board)) }));
    }
    onDone();
  };

  return (
    <form onSubmit={save} onChange={() => setError(null)}>
      {/* DRAFT */}
      <BlockFields legend={`${block.name}: ตอนนี้รู้จากไหน`} draft={draft} onChange={setDraft} />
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
