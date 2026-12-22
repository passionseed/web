import { NOTE_LINES } from "@/lib/content/shift-high/stop-guide";
import { dayLabel, type Note } from "@/lib/shift-high/loop";

import s from "./loop.module.css";

const LINES = ["saw", "better", "question", "oneThing"] as const;

/** A mentor's four lines, the same for the team and for the next mentor. */
export function NoteView({ note }: { note: Note }) {
  return (
    <article className={s.note}>
      <p className={s.soft}>{`${note.mentor} · ${dayLabel(note.at)} · สถานี ${note.stop}`}</p>
      <dl>
        {LINES.map((key) => (
          <div key={key}>
            <dt>{NOTE_LINES[key].label}</dt>
            <dd>{note[key]}</dd>
          </div>
        ))}
      </dl>
    </article>
  );
}
