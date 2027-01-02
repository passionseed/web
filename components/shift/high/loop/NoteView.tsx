import { blockById, FOUNDATION_COPY } from "@/lib/content/shift-high/blocks";
import { NOTE_LINES } from "@/lib/content/shift-high/stop-guide";
import type { Foundation } from "@/lib/shift-high/foundation";
import { dayLabel, type Note } from "@/lib/shift-high/loop";

import s from "./loop.module.css";
import c from "./mentor/mentor.module.css";
import { verdictsAt } from "./mentor/verdictsAt";

const LINES = ["saw", "unseen", "question", "oneThing", "when"] as const;
export type NoteLine = (typeof LINES)[number];

/**
 * A mentor's four lines, the same for the team and for the next mentor. With the team's foundation it
 * also shows the verdicts given together with the note. `hide` leaves out lines the page shows elsewhere.
 */
export function NoteView({ note, foundation, hide = [] }: { note: Note; foundation?: Foundation; hide?: readonly NoteLine[] }) {
  const verdicts = foundation ? verdictsAt(foundation, note.at) : [];
  return (
    <article className={s.note}>
      <p className={s.soft}>{`${note.mentor} · ${dayLabel(note.at)} · สถานี ${note.stop}`}</p>
      <dl>
        {LINES.filter((key) => !hide.includes(key)).map((key) => (
          <div key={key}>
            <dt>{NOTE_LINES[key].label}</dt>
            <dd>{note[key]}</dd>
          </div>
        ))}
      </dl>
      {/* DRAFT */}
      {note.block && <p className={c.noteBlock}>{`สิ่งที่จะทำต่อ เป็นเรื่อง: ${blockById(note.block).name}`}</p>}
      {verdicts.map(({ id, name, verdict }) => (
        <p key={id} className={c.noteBlock}>
          {`${FOUNDATION_COPY[verdict.kind]}: ${name}`}
          {verdict.why && ` (${verdict.why})`}
        </p>
      ))}
    </article>
  );
}
