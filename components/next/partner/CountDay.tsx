"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import styles from "./owner.module.css";

interface CountDayProps {
  legend: string;
  value: number | null;
  onCount: (times: number) => void;
}

/** How many times it happened today. One tap for a normal day; 0 is a real answer. */
export function CountDay({ legend, value, onCount }: CountDayProps) {
  const [more, setMore] = useState(false);
  const [typed, setTyped] = useState("");
  const many = value !== null && value > 5;
  return (
    <fieldset className={styles.countDay}>
      <legend>{legend}</legend>
      <div>
        {[0, 1, 2, 3, 4, 5].map((times) => (
          <button key={times} type="button" aria-pressed={value === times} aria-label={times === 0 ? "ไม่เจอเลย" : `${times} ครั้ง`}
            onClick={() => { setMore(false); onCount(times); }}>
            {times}
          </button>
        ))}
        <button type="button" aria-expanded={more} aria-pressed={many} aria-label="มากกว่า 5 ครั้ง" onClick={() => setMore(!more)}
          className={cn(many && styles.many)}>
          {many ? value : "6+"}
        </button>
      </div>
      {more && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const times = Number(typed);
            if (times > 0) onCount(times);
            setMore(false);
          }}
        >
          <input className="nx-input" inputMode="numeric" pattern="[0-9]*" maxLength={3} value={typed} autoFocus aria-label="กี่ครั้ง" placeholder="กี่ครั้ง"
            onChange={(event) => setTyped(event.target.value.replace(/\D/g, ""))} />
          <button type="submit">จดไว้</button>
        </form>
      )}
    </fieldset>
  );
}
