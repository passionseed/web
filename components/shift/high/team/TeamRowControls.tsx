"use client";

import { useState, useTransition } from "react";

import { clearTeamDanger, setTeamStation } from "@/app/shift-high/team/actions";
import m from "@/components/shift/high/map/map.module.css";
import { STATIONS } from "@/lib/content/shift-high";

/** A mentor corrects where a team's ship is. Approving an answer is the usual way it moves. */
export function StationPicker({ teamId, station }: { teamId: string; station: number }) {
  const [value, setValue] = useState(station);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <select
        className={m.input}
        value={value}
        disabled={pending}
        aria-label="ย้ายยานของทีม"
        onChange={(e) => {
          const n = Number(e.target.value);
          setValue(n);
          start(async () => {
            setError(null);
            const result = await setTeamStation(teamId, n);
            if (!result.ok) setError(result.error);
          });
        }}
      >
        {STATIONS.map((st) => (
          <option key={st.n} value={st.n}>{`${st.n} · ${st.question}`}</option>
        ))}
      </select>
      {error && <p className={m.error}>{error}</p>}
    </>
  );
}

/** Takes a team's ship out of the black hole once a mentor has helped. */
export function ClearDanger({ teamId }: { teamId: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" className={`${m.btn} ${m.ghost} ${m.small}`} disabled={pending} onClick={() => start(async () => void (await clearTeamDanger(teamId)))}>
      พาออกจากหลุมดำ
    </button>
  );
}
