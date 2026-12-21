"use client";

import { Dices } from "lucide-react";
import { useState, useTransition } from "react";

import { setMyRocket } from "@/app/shift-high/team/actions";
import { Rocket } from "@/components/request-for-winners/theme-test/Rocket";
import m from "@/components/shift/high/map/map.module.css";
import { rocketColors, rollSeed } from "@/lib/shift-high/rocket";

import s from "./team.module.css";

/**
 * The team's own rocket, the same craft the map docks at the team's station, in the team's
 * colours. สุ่มลายยาน rolls new colours and keeps them for the whole team.
 */
export function TeamRocket({ seed: initial }: { seed: number }) {
  const [seed, setSeed] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const roll = () => {
    const next = rollSeed(seed);
    setSeed(next);
    setError(null);
    start(async () => {
      const result = await setMyRocket(next);
      if (!result.ok) setError(result.error);
    });
  };

  return (
    <div className={s.rocketWrap}>
      <Rocket className={s.rocket} design={rocketColors(seed)} idPrefix="team-rocket" />
      <button type="button" className={`${m.btn} ${m.ghost} ${m.small} ${s.roll}`} onClick={roll} disabled={pending}>
        <Dices size={16} aria-hidden />
        สุ่มลายยาน
      </button>
      {error && <p className={m.error}>{error}</p>}
    </div>
  );
}
