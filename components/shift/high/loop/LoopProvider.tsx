"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import type { LoopTeam } from "@/lib/shift-high/loop";
import { MY_TEAM, SAMPLE_NOW, SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

/** Kept for the browser tab only, so the student and mentor sides show the same made-up story. Sent nowhere. */
const KEY = "shift-high:loop-preview:2";

type Loop = {
  teams: LoopTeam[];
  /** The student side's own team. */
  mine: LoopTeam;
  /** Changes one team. The change gets the preview's clock, which moves on a minute each time. */
  update: (id: string, change: (team: LoopTeam, at: string) => LoopTeam) => void;
  reset: () => void;
};

const LoopContext = createContext<Loop | null>(null);

export function useLoop(): Loop {
  const loop = useContext(LoopContext);
  if (!loop) throw new Error("useLoop needs LoopProvider");
  return loop;
}

type State = { teams: LoopTeam[]; minutes: number };
const START: State = { teams: SAMPLE_TEAMS, minutes: 0 };

function change(state: State, id: string, fn: (team: LoopTeam, at: string) => LoopTeam): State {
  const minutes = state.minutes + 1;
  const at = new Date(new Date(SAMPLE_NOW).getTime() + (minutes + 7 * 60) * 60_000).toISOString().replace("Z", "+07:00");
  return { minutes, teams: state.teams.map((team) => (team.id === id ? fn(team, at) : team)) };
}

export function LoopProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(START);

  // Read after the first paint, so the server and the browser draw the same page first.
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(KEY);
      if (saved) setState(JSON.parse(saved) as State);
    } catch {}
  }, []);

  const save = useCallback((next: State) => {
    try {
      window.sessionStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
    setState(next);
  }, []);

  const loop = useMemo<Loop>(
    () => ({
      teams: state.teams,
      mine: state.teams.find((team) => team.id === MY_TEAM) ?? SAMPLE_TEAMS[0],
      update: (id, fn) => save(change(state, id, fn)),
      reset: () => save(START),
    }),
    [state, save],
  );
  return <LoopContext.Provider value={loop}>{children}</LoopContext.Provider>;
}
