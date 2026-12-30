"use client";

import { useState } from "react";
import { checkLine, LIMITS, moveUp, replaced, without } from "./editor-logic";
import { Line, RowButtons } from "./EditorFields";
import styles from "./tools.module.css";

type Pair = { q: string; a: string };

/** Questions and their answers. A pair is added only when it has both. */
export function PairList({ pairs, onChange }: { pairs: Pair[]; onChange: (pairs: Pair[]) => void }) {
  const [q, setQ] = useState("");
  const [a, setA] = useState("");
  const [why, setWhy] = useState<string | null>(null);
  const { count } = LIMITS.pairs;
  const questions = pairs.map((pair) => pair.q);

  const add = () => {
    const question = checkLine(q, LIMITS.pairs.q, questions);
    const answer = checkLine(a, LIMITS.pairs.a);
    setWhy(question.why ?? answer.why);
    if (!question.text || !answer.text || pairs.length >= count) return;
    onChange([...pairs, { q: question.text, a: answer.text }]);
    setQ("");
    setA("");
  };

  return (
    <section className={styles.group}>
      <h3>คำถามกับคำตอบ</h3>
      {pairs.map((pair, index) => (
        <div key={index} className={styles.pair}>
          <Line
            label={`คำถามที่ ${index + 1}`}
            value={pair.q}
            max={LIMITS.pairs.q}
            others={without(questions, index)}
            onCommit={(text) => onChange(replaced(pairs, index, { ...pair, q: text }))}
          />
          <Line
            label={`คำตอบที่ ${index + 1}`}
            value={pair.a}
            max={LIMITS.pairs.a}
            multiline
            onCommit={(text) => onChange(replaced(pairs, index, { ...pair, a: text }))}
          />
          <div className={styles.pairButtons}>
            <RowButtons name={pair.q} first={index === 0} onUp={() => onChange(moveUp(pairs, index))} onRemove={() => onChange(without(pairs, index))} />
          </div>
        </div>
      ))}
      {pairs.length >= count ? (
        <p className="nx-small nx-soft">ใส่ได้ {count} ข้อ เต็มแล้ว</p>
      ) : (
        <div className={styles.pair}>
          <input className="nx-input" aria-label="คำถามใหม่" placeholder="เขาโดนถามว่าอะไร" value={q} maxLength={LIMITS.pairs.q} onChange={(event) => setQ(event.target.value)} />
          <textarea className="nx-input" aria-label="คำตอบใหม่" placeholder="ตอบว่าอะไร" rows={3} value={a} maxLength={LIMITS.pairs.a} onChange={(event) => setA(event.target.value)} />
          <button type="button" className="nx-btn nx-btn--quiet" disabled={!q.trim() || !a.trim()} onClick={add}>เพิ่มข้อนี้</button>
        </div>
      )}
      {why && <p className={styles.why} role="alert">{why}</p>}
    </section>
  );
}
