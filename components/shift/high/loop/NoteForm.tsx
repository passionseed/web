"use client";

import { type FormEvent, useState } from "react";

import m from "@/components/shift/high/map/map.module.css";
import { type Block, blockById, type BlockId } from "@/lib/content/shift-high/blocks";
import { NOTE_LINES, TALK_GUIDE } from "@/lib/content/shift-high/stop-guide";
import { GREEN_STOP, STOPS, STOPS_COPY } from "@/lib/content/shift-high/stops";
import { reached } from "@/lib/shift-high/foundation";
import { lastSend, LINE_MAX, type LoopTeam, type NoteInput, writeNote } from "@/lib/shift-high/loop";
import { SAMPLE_MENTOR } from "@/lib/shift-high/loopSample";
import { cleanLine } from "@/lib/shift-high/teams";

import s from "./loop.module.css";
import { useDraft, useLoop } from "./LoopProvider";
import c from "./mentor/mentor.module.css";
import { type Draft, NO_DRAFT, VerdictField } from "./mentor/VerdictField";

type Line = keyof typeof NOTE_LINES;
const LINES = Object.keys(NOTE_LINES) as Line[];
const EMPTY: Record<Line, string> = { saw: "", better: "", question: "", oneThing: "" };
type Drafts = Partial<Record<BlockId, Draft>>;
type NoteDraft = {
  lines: Record<Line, string>;
  /** Undefined until the mentor picks: the form never picks for them. Null: not tied to a block. */
  tied: BlockId | null | undefined;
  drafts: Drafts;
  seen: [boolean, boolean];
  green: boolean;
};
const EMPTY_NOTE: NoteDraft = { lines: EMPTY, tied: undefined, drafts: {}, seen: [false, false], green: false };

const testOf = (id: BlockId | null | undefined) => (id ? blockById(id).test : "");

/** The verdicts the mentor chose, or the first one that questions a block without saying why. */
function readVerdicts(blocks: readonly Block[], drafts: Drafts): { verdicts: NoteInput["verdicts"] } | { missing: Block } {
  const verdicts: NoteInput["verdicts"] = {};
  for (const block of blocks) {
    const draft = drafts[block.id];
    if (!draft?.kind) continue;
    const why = cleanLine(draft.why, LINE_MAX);
    if (draft.kind === "questioned" && !why) return { missing: block };
    verdicts[block.id] = { kind: draft.kind, why };
  }
  return { verdicts };
}

/** After the talk: which block the mentor thinks is riskiest, then four lines the whole team reads. */
export function NoteForm({ team, stop, onSaved }: { team: LoopTeam; stop: number; onSaved: () => void }) {
  const { update } = useLoop();
  const [{ lines, tied, drafts, seen, green }, setDraft] = useDraft<NoteDraft>(`note:${team.id}:${team.notes.length}`, EMPTY_NOTE);
  const [error, setError] = useState<string | null>(null);
  const waiting = lastSend(team)?.status === "waiting";
  const blocks = reached(team.stop);
  const others = blocks.filter((block) => block.id !== tied);
  const judge = (id: BlockId) => (draft: Draft) => setDraft({ drafts: { ...drafts, [id]: draft } });
  // The offered text follows the chosen block until the mentor writes their own.
  const tie = (id: BlockId | null) => {
    const untouched = !lines.oneThing || lines.oneThing === testOf(tied);
    setDraft({ tied: id, ...(untouched && { lines: { ...lines, oneThing: testOf(id) } }) });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (tied === undefined) return setError("เลือกก่อนว่าพี่คิดว่าข้อไหนเสี่ยงสุด");
    const clean = { saw: "", better: "", question: "", oneThing: "" };
    for (const key of LINES) {
      const line = cleanLine(lines[key], LINE_MAX);
      if (!line) return setError(`ยังขาดบรรทัด "${NOTE_LINES[key].label}"`);
      clean[key] = line;
    }
    const read = readVerdicts(blocks, drafts);
    if ("missing" in read) return setError(`บอกเหตุผลสั้นๆ ว่าทำไมยังไม่แน่ใจเรื่อง "${read.missing.name}"`);
    const { verdicts } = read;
    update(team.id, (old, at) => writeNote(old, { ...clean, mentor: SAMPLE_MENTOR, block: tied, seen: waiting ? seen : null, green, verdicts }, at));
    onSaved();
    window.scrollTo({ top: 0 });
  };
  const check = (i: 0 | 1) => setDraft({ seen: i === 0 ? [!seen[0], seen[1]] : [seen[0], !seen[1]] });

  return (
    <form className={s.step} onSubmit={submit}>
      <h2>คุยแล้ว เขียนโน้ต 4 บรรทัด</h2>
      <p>ทั้งทีมอ่านได้ทุกบรรทัด ไม่มีโน้ตลับ</p>
      {/* DRAFT */}
      <details className={s.more}>
        <summary>วิธีคุยกับทีม</summary>
        <ul className={s.list}>
          {TALK_GUIDE.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>
      <fieldset className={c.pick}>
        <legend>อ่านและคุยแล้ว พี่คิดว่าข้อไหนเสี่ยงสุด</legend>
        {blocks.map((block) => (
          <label key={block.id}>
            <input type="radio" name="riskiest" checked={tied === block.id} onChange={() => tie(block.id)} />
            {block.name}
          </label>
        ))}
        <label>
          <input type="radio" name="riskiest" checked={tied === null} onChange={() => tie(null)} />
          ไม่มีข้อไหนเสี่ยงเป็นพิเศษ
        </label>
      </fieldset>
      {tied && <VerdictField block={blockById(tied)} draft={drafts[tied] ?? NO_DRAFT} onChange={judge(tied)} />}
      {others.length > 0 && (
        <details className={s.more}>
          <summary>ให้ความเห็นเรื่องอื่นด้วย</summary>
          {others.map((block) => (
            <details key={block.id} className={c.other}>
              <summary>{block.name}</summary>
              <VerdictField block={block} draft={drafts[block.id] ?? NO_DRAFT} onChange={judge(block.id)} />
            </details>
          ))}
        </details>
      )}
      {waiting && (
        <fieldset className={s.seen}>
          <legend>ติ๊กเฉพาะข้อที่เห็นหลักฐานแล้ว</legend>
          {STOPS[stop - 1].checks.map((text, i) => (
            <label key={text}>
              <input type="checkbox" checked={seen[i]} onChange={() => check(i as 0 | 1)} />
              {text}
            </label>
          ))}
          <p className={s.soft}>ติ๊กครบ 2 ข้อ ทีมผ่านสถานีนี้ ถ้าไม่ครบ ทีมแก้แล้วส่งใหม่ได้</p>
        </fieldset>
      )}
      {stop === GREEN_STOP && (
        <div className={s.seen}>
          <label>
            <input type="checkbox" checked={green} onChange={() => setDraft({ green: !green })} />
            {STOPS_COPY.green.earned} โดยที่ทีมไม่ได้ตาม
          </label>
        </div>
      )}
      {LINES.map((key) => (
        <label key={key} className={s.line}>
          <span className={s.stepTitle}>{NOTE_LINES[key].label}</span>
          <span className={s.soft}>{NOTE_LINES[key].hint}</span>
          {key === "oneThing" && tied && <span className={`${s.soft} ${c.hint}`}>ใส่สิ่งที่ลองทำได้ของเรื่องนี้ไว้ให้ แก้ได้</span>}
          <textarea rows={key === "oneThing" ? 3 : 2} maxLength={LINE_MAX} value={lines[key]} onChange={(e) => setDraft({ lines: { ...lines, [key]: e.target.value } })} />
        </label>
      ))}
      {error && (
        <p className={m.error} role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={s.main}>
        ส่งโน้ตถึงทั้งทีม
      </button>
    </form>
  );
}
