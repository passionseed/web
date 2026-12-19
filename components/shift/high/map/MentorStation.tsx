"use client";

import { useState, useTransition } from "react";

import { moveShip } from "@/app/shift-high/actions";
import { STATIONS } from "@/lib/content/shift-high";

import s from "./map.module.css";

/** A mentor sets which station a student's ship is at. */
export function MentorStation({ studentId, station }: { studentId: string; station: number | null }) {
  const [value, setValue] = useState(station ?? 0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className={s.grantRow}>
      <select
        className={s.input}
        value={value}
        disabled={pending}
        onChange={(e) => {
          const n = Number(e.target.value);
          setValue(n);
          start(async () => {
            setError(null);
            const result = await moveShip(n, studentId);
            if (!result.ok) setError(result.error);
          });
        }}
      >
        <option value={0} disabled>
          ยานอยู่สถานีไหน
        </option>
        {STATIONS.map((st) => (
          <option key={st.n} value={st.n}>{`สถานี ${st.n}: ${st.question}`}</option>
        ))}
      </select>
      {error && <p className={s.error}>{error}</p>}
    </div>
  );
}
