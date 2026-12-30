"use client";

import { useState } from "react";
import type { Tool, ToolKind } from "@/lib/next/types";
import { asKind, KINDS, LIMITS } from "./editor-logic";
import { Line, WordList } from "./EditorFields";
import { PairList } from "./PairList";
import styles from "./tools.module.css";

/** The maker's side of the thing: its name, the words on its buttons, and how big they are. */
export function ToolEditor({ tool, onChange }: { tool: Tool; onChange: (tool: Tool) => void }) {
  return (
    <div className={styles.editor}>
      <div className={styles.forms} role="group" aria-label="ทำไว้แบบไหน">
        <button type="button" className="nx-choice" aria-pressed={!tool.paper} onClick={() => onChange({ ...tool, paper: false })}>บนจอ</button>
        <button type="button" className="nx-choice" aria-pressed={Boolean(tool.paper)} onClick={() => onChange({ ...tool, paper: true })}>บนกระดาษ</button>
      </div>
      <section className={styles.group}>
        <h3>ชื่อ</h3>
        <Line label="ชื่อของชิ้นนี้" value={tool.title} max={LIMITS.title} onCommit={(title) => onChange({ ...tool, title })} />
        <button type="button" className="nx-choice" aria-pressed={tool.big} onClick={() => onChange({ ...tool, big: !tool.big })}>
          {tool.big ? "ตัวหนังสือใหญ่อยู่" : "ทำตัวหนังสือให้ใหญ่ขึ้น"}
        </button>
      </section>
      <Lists tool={tool} onChange={onChange} />
      <KindPicker tool={tool} onChange={onChange} />
    </div>
  );
}

function Lists({ tool, onChange }: { tool: Tool; onChange: (tool: Tool) => void }) {
  switch (tool.kind) {
    case "board":
      return (
        <>
          <WordList heading={tool.paper ? "ช่องของใคร" : "ปุ่มของใคร"} items={tool.who} max={LIMITS.who} onChange={(who) => onChange({ ...tool, who })} />
          <WordList heading={tool.paper ? "ช่องรายการ" : "ปุ่มรายการ"} items={tool.what} max={LIMITS.what} onChange={(what) => onChange({ ...tool, what })} />
        </>
      );
    case "answers":
      return <PairList pairs={tool.pairs} onChange={(pairs) => onChange({ ...tool, pairs })} />;
    case "counter":
      return <WordList heading="ของที่นับ" items={tool.items} max={LIMITS.counter} onChange={(items) => onChange({ ...tool, items })} />;
    case "rounds":
      return <WordList heading="รายการที่ต้องทำ" items={tool.items} max={LIMITS.rounds} onChange={(items) => onChange({ ...tool, items })} />;
  }
}

/** Another kind means other lists, so it asks before throwing these away. */
function KindPicker({ tool, onChange }: { tool: Tool; onChange: (tool: Tool) => void }) {
  const [wanted, setWanted] = useState<ToolKind | null>(null);
  return (
    <section className={styles.group}>
      <h3>แบบเครื่องมือ</h3>
      {KINDS.map(({ kind, label, says }) => (
        <button key={kind} type="button" className="nx-choice" aria-pressed={tool.kind === kind} onClick={() => setWanted(kind === tool.kind ? null : kind)}>
          <span>
            <span className={styles.kindName}>{label}</span>
            <span className={`nx-small ${styles.kindSays}`}>{says}</span>
          </span>
        </button>
      ))}
      {wanted && wanted !== tool.kind && (
        <div className={`${styles.ask} nx-rise`} role="alert">
          <p>เปลี่ยนเป็น{KINDS.find((item) => item.kind === wanted)?.label} แล้วปุ่มที่ใส่ไว้จะหายนะ</p>
          <div className="nx-row">
            <button
              type="button"
              className="nx-btn nx-btn--quiet"
              onClick={() => {
                onChange(asKind(tool, wanted));
                setWanted(null);
              }}
            >
              เปลี่ยนเลย
            </button>
            <button type="button" className="nx-btn nx-btn--plain" onClick={() => setWanted(null)}>ไม่เปลี่ยน</button>
          </div>
        </div>
      )}
    </section>
  );
}
