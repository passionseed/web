import { LEVEL_COPY, type Level, LEVELS } from "@/lib/content/shift-high/blocks";
import type { BlockState } from "@/lib/shift-high/foundation";
import { type BoardItem, LINE_MAX } from "@/lib/shift-high/loop";
import { cleanLine } from "@/lib/shift-high/teams";

import f from "./foundation.module.css";
import { LineBox } from "./LineBox";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";

/** What the team is typing about one block. `item` is a piece on the board, "" for none. */
export type BlockDraft = { level: Level; text: string; item: string };

/** DRAFT */
export const NEEDS_EVIDENCE = "ถ้าไม่ใช่แค่เดา บอกด้วยว่าได้ยินหรือเห็นอะไร";

export function draftOf(state: BlockState): BlockDraft {
  return { level: state.level, text: state.evidence?.text ?? "", item: state.evidence?.item ?? "" };
}

/** The evidence a draft stands for; null when the team wrote nothing and picked nothing. */
export function evidenceOf(draft: BlockDraft, board: readonly BoardItem[]): BlockState["evidence"] {
  const words = cleanLine(draft.text, LINE_MAX);
  const piece = board.find((item) => item.id === draft.item);
  const text = words || piece?.text;
  return text ? { text, item: piece?.id ?? null } : null;
}

/** Above a guess, a block needs evidence. */
export const lacksEvidence = (draft: BlockDraft): boolean => draft.level !== "guess" && !cleanLine(draft.text, LINE_MAX) && !draft.item;

/** Whether saving would change anything. Unchanged evidence keeps the mentor's verdict. */
export function changesBlock(state: BlockState, draft: BlockDraft, board: readonly BoardItem[]): boolean {
  const evidence = evidenceOf(draft, board);
  const level = evidence ? draft.level : "guess";
  return level !== state.level || evidence?.text !== state.evidence?.text || evidence?.item !== state.evidence?.item;
}

/** Level and evidence for one block. All words here are DRAFT. */
export function BlockFields({ legend, draft, onChange }: { legend: string; draft: BlockDraft; onChange: (draft: BlockDraft) => void }) {
  const { board } = useLoop();
  return (
    <fieldset className={f.fields}>
      <legend>{legend}</legend>
      <div className={s.choices}>
        {LEVELS.map((level) => (
          <label key={level}>
            <input type="radio" name="level" checked={draft.level === level} onChange={() => onChange({ ...draft, level })} />
            {LEVEL_COPY[level].label}
          </label>
        ))}
      </div>
      <p className={s.soft}>{LEVEL_COPY[draft.level].means}</p>
      <label>
        หลักฐาน: ได้ยินหรือเห็นอะไร
        <LineBox value={draft.text} rows={3} onChange={(e) => onChange({ ...draft, text: e.target.value })} />
      </label>
      <label>
        ชิ้นบนบอร์ดที่ใช้ยืนยัน (ไม่เลือกก็ได้)
        <select value={draft.item} onChange={(e) => onChange({ ...draft, item: e.target.value })}>
          <option value="">ไม่เลือก</option>
          {board.map((item) => (
            <option key={item.id} value={item.id}>
              {item.text}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  );
}
