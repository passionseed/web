"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import type { BoardItem, LoopTeam } from "@/lib/shift-high/loop";
import { MY_TEAM, newNote, SAMPLE_BOARD, SAMPLE_NOW, SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

/** Kept for the browser tab only, so the student and mentor sides show the same made-up story. Sent nowhere. */
export const LOOP_KEY = "shift-high:loop-preview:5";

type Loop = {
  teams: LoopTeam[];
  /** The student side's own team. */
  mine: LoopTeam;
  /** What is on that team's board, with the notes added in this preview. */
  board: BoardItem[];
  addNote: (text: string) => void;
  /** Changes one team. The change gets the preview's clock, which moves on a minute each time. */
  update: (id: string, change: (team: LoopTeam, at: string) => LoopTeam) => void;
  /** Half-written forms, by name, so a reload or Back loses nothing. */
  drafts: Record<string, object>;
  setDraft: (key: string, patch: object) => void;
  reset: () => void;
};

const LoopContext = createContext<Loop | null>(null);

export function useLoop(): Loop {
  const loop = useContext(LoopContext);
  if (!loop) throw new Error("useLoop needs LoopProvider");
  return loop;
}

/** A form that survives a reload. A new `key` starts a new, empty form. */
export function useDraft<T extends object>(key: string, empty: T): [T, (patch: Partial<T>) => void] {
  const { drafts, setDraft } = useLoop();
  return [{ ...empty, ...drafts[key] }, (patch) => setDraft(key, patch)];
}

type State = { teams: LoopTeam[]; minutes: number; added: BoardItem[]; drafts: Record<string, object> };
const START: State = { teams: SAMPLE_TEAMS, minutes: 0, added: [], drafts: {} };

function change(state: State, id: string, fn: (team: LoopTeam, at: string) => LoopTeam): State {
  const minutes = state.minutes + 1;
  const at = new Date(new Date(SAMPLE_NOW).getTime() + (minutes + 7 * 60) * 60_000).toISOString().replace("Z", "+07:00");
  return { ...state, minutes, teams: state.teams.map((team) => (team.id === id ? fn(team, at) : team)) };
}

export function LoopProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(START);

  // Read after the first paint, so the server and the browser draw the same page first.
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(LOOP_KEY);
      if (saved) setState({ ...START, ...(JSON.parse(saved) as Partial<State>) });
    } catch {}
  }, []);

  const save = useCallback((next: (old: State) => State) => {
    setState((old) => {
      const state = next(old);
      try {
        window.sessionStorage.setItem(LOOP_KEY, JSON.stringify(state));
      } catch {}
      return state;
    });
  }, []);

  const loop = useMemo<Loop>(() => {
    const board = [...SAMPLE_BOARD, ...state.added];
    return {
      teams: state.teams,
      mine: state.teams.find((team) => team.id === MY_TEAM) ?? SAMPLE_TEAMS[0],
      board,
      addNote: (text) => save((old) => ({ ...old, added: [...old.added, newNote(text, old.added.length)] })),
      update: (id, fn) => save((old) => change(old, id, fn)),
      drafts: state.drafts,
      setDraft: (key, patch) => save((old) => ({ ...old, drafts: { ...old.drafts, [key]: { ...old.drafts[key], ...patch } } })),
      reset: () => save(() => START),
    };
  }, [state, save]);
  return <LoopContext.Provider value={loop}>{children}</LoopContext.Provider>;
}
