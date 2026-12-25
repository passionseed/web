"use client";

import { useState } from "react";
import type { Moment, Tool, ToolState } from "@/lib/next/types";
import type { ToolTap } from "@/lib/next/world/actions/partner";
import { dayOf, thaiAgo, timeOf } from "@/lib/next/world/dates";
import { finishedOn, MAX_PICKED, splitLabel, toggle, waitingTickets } from "./logic";
import { usePendingFinish } from "./usePendingFinish";
import styles from "./tools.module.css";

type Board = Extract<Tool, { kind: "board" }>;
interface Props {
  tool: Board;
  state: ToolState;
  now: Moment;
  onTap: (tap: ToolTap) => void;
}

export function BoardTool({ tool, state, now, onTap }: Props) {
  return (
    <>
      <OrderForm tool={tool} onTap={onTap} />
      <Queue state={state} now={now} onTap={onTap} />
    </>
  );
}

/** Who, then what, then one big button. */
function OrderForm({ tool, onTap }: { tool: Board; onTap: (tap: ToolTap) => void }) {
  const [who, setWho] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const names = [...new Set(tool.who)];
  const things = [...new Set(tool.what)];
  // The maker may rename buttons while this is on screen.
  const chosenWho = names.includes(who) ? who : "";
  const chosen = picked.filter((item) => things.includes(item));
  const needsWho = names.length > 0 && !chosenWho;

  if (!things.length) return <p className={styles.empty}>ยังไม่มีปุ่มให้กด</p>;

  const add = () => {
    onTap({ do: "add", who: chosenWho, what: chosen });
    setWho("");
    setPicked([]);
  };

  return (
    <div className={styles.form}>
      {names.length > 0 && (
        <div className={styles.whoGrid} role="group" aria-label="ของใคร">
          {names.map((name) => (
            <button key={name} type="button" className={styles.chip} aria-pressed={chosenWho === name} onClick={() => setWho(chosenWho === name ? "" : name)}>
              <Label text={name} />
            </button>
          ))}
        </div>
      )}
      <div className={styles.whatGrid} role="group" aria-label="เอาอะไร">
        {things.map((item) => (
          <button key={item} type="button" className={styles.chip} aria-pressed={chosen.includes(item)} onClick={() => setPicked(toggle(chosen, item))}>
            {item}
          </button>
        ))}
      </div>
      {chosen.length >= MAX_PICKED && <p className={styles.hint}>ครั้งละ {MAX_PICKED} อย่างพอ</p>}
      <div className={styles.sticky}>
        <button type="button" className={styles.go} disabled={needsWho || !chosen.length} onClick={add}>
          {needsWho ? "แตะด้านบนว่าของใคร" : chosen.length ? `ใส่คิว ${chosenWho}` : "แตะว่าเอาอะไร"}
        </button>
      </div>
    </div>
  );
}

/** "โต๊ะ 3" with the number huge. */
function Label({ text }: { text: string }) {
  const { word, number } = splitLabel(text);
  if (!number) return <span>{word}</span>;
  return (
    <span className={styles.numbered}>
      {word && <span>{word}</span>} <span className={styles.number}>{number}</span>
    </span>
  );
}

function Queue({ state, now, onTap }: { state: ToolState; now: Moment; onTap: (tap: ToolTap) => void }) {
  const { pending, finish, undo } = usePendingFinish((ticketId) => onTap({ do: "finish", ticketId }));
  const tickets = waitingTickets(state);
  const left = tickets.filter((ticket) => !pending.includes(ticket.id)).length;
  const done = finishedOn(state, now);

  return (
    <section className={styles.queue} aria-label="คิว">
      <p className={styles.total} aria-live="polite">{left ? `รออยู่ ${left} คิว` : "ไม่มีคิวค้าง"}</p>
      <ul className={styles.list}>
        {tickets.map((ticket) =>
          pending.includes(ticket.id) ? (
            <li key={`${ticket.id}-undo`} className={`${styles.ticket} ${styles.leaving}`}>
              <button type="button" className={styles.undo} onClick={() => undo(ticket.id)}>เอากลับ</button>
              <span className={styles.what}>{ticket.who} เสร็จแล้ว</span>
            </li>
          ) : (
            <li key={ticket.id} className={`${styles.ticket} ${ticket.what.join(", ").length > 28 ? styles.long : ""}`}>
              {ticket.who && <span className={styles.who}><Label text={ticket.who} /></span>}
              <span className={styles.what}>
                {ticket.what.join(", ")}
                <span className={styles.time}>
                  {dayOf(ticket.at) === dayOf(now) ? "" : `${thaiAgo(ticket.at, now)} `}
                  {timeOf(ticket.at)}
                </span>
              </span>
              <button type="button" className={styles.done} onClick={() => finish(ticket.id)} aria-label={`เสร็จ ${ticket.who}`}>เสร็จ</button>
            </li>
          )
        )}
      </ul>
      {done > 0 && <p className={styles.count}>วันนี้เสร็จแล้ว {done}</p>}
    </section>
  );
}
