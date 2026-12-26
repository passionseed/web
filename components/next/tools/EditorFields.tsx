"use client";

import { useState } from "react";
import { checkLine, moveUp, replaced, without } from "./editor-logic";
import styles from "./tools.module.css";

interface LineProps {
  label: string;
  value: string;
  max: number;
  /** Lines this one must not repeat. */
  others?: string[];
  multiline?: boolean;
  onCommit: (text: string) => void;
}

/**
 * One editable line. It's sent when the person leaves it or presses Enter, so a half-typed
 * word is never cleaned away under their fingers. An empty line goes back to what it was.
 */
export function Line({ label, value, max, others, multiline, onCommit }: LineProps) {
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);
  const [why, setWhy] = useState<string | null>(null);
  if (seen !== value) {
    setSeen(value);
    setDraft(value);
    setWhy(null);
  }

  const commit = () => {
    const checked = checkLine(draft, max, others);
    setWhy(checked.why);
    if (checked.why) return;
    if (!checked.text) return setDraft(value);
    setDraft(checked.text);
    if (checked.text !== value) onCommit(checked.text);
  };
  const shared = {
    className: "nx-input",
    "aria-label": label,
    "aria-invalid": Boolean(why),
    value: draft,
    maxLength: max,
    onBlur: commit,
  };

  return (
    <div className={styles.field}>
      {multiline ? (
        <textarea {...shared} rows={3} onChange={(event) => setDraft(event.target.value)} />
      ) : (
        <input {...shared} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && commit()} />
      )}
      {why && <p className={styles.why} role="alert">{why}</p>}
    </div>
  );
}

export function RowButtons({ name, first, onUp, onRemove }: { name: string; first: boolean; onUp: () => void; onRemove: () => void }) {
  return (
    <>
      <button type="button" className={styles.small} disabled={first} onClick={onUp} aria-label={`เลื่อน ${name} ขึ้น`}>ขึ้น</button>
      <button type="button" className={styles.small} onClick={onRemove} aria-label={`ลบ ${name}`}>ลบ</button>
    </>
  );
}

interface ListProps {
  heading: string;
  items: string[];
  max: { count: number; length: number };
  onChange: (items: string[]) => void;
}

/** The words on the buttons: add, rename, remove, move up. */
export function WordList({ heading, items, max, onChange }: ListProps) {
  const [draft, setDraft] = useState("");
  const [why, setWhy] = useState<string | null>(null);
  const full = items.length >= max.count;

  const add = () => {
    const checked = checkLine(draft, max.length, items);
    setWhy(checked.why);
    if (!checked.text || full) return;
    onChange([...items, checked.text]);
    setDraft("");
  };

  return (
    <section className={styles.group}>
      <h3>{heading}</h3>
      {items.map((item, index) => (
        <div key={index} className={styles.row}>
          <Line
            label={`${heading} อันที่ ${index + 1}`}
            value={item}
            max={max.length}
            others={without(items, index)}
            onCommit={(text) => onChange(replaced(items, index, text))}
          />
          <RowButtons name={item} first={index === 0} onUp={() => onChange(moveUp(items, index))} onRemove={() => onChange(without(items, index))} />
        </div>
      ))}
      {full ? (
        <p className="nx-small nx-soft">ใส่ได้ {max.count} อัน เต็มแล้ว</p>
      ) : (
        <form
          className={styles.row}
          onSubmit={(event) => {
            event.preventDefault();
            add();
          }}
        >
          <input className="nx-input" aria-label={`เพิ่มใน${heading}`} placeholder="พิมพ์แล้วกดเพิ่ม" value={draft} maxLength={max.length} onChange={(event) => setDraft(event.target.value)} />
          <button type="submit" className={styles.small} disabled={!draft.trim()}>เพิ่ม</button>
        </form>
      )}
      {why && <p className={styles.why} role="alert">{why}</p>}
    </section>
  );
}
