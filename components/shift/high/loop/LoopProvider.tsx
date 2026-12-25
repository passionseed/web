"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import type { BoardItem, LoopTeam } from "@/lib/shift-high/loop";
import { MY_TEAMS, newNote, SAMPLE_BOARDS, SAMPLE_NOW, SAMPLE_TEAMS } from "@/lib/shift-high/loopSample";

import { boardHeight } from "./BoardPieces";

/** Kept for the browser tab only, so the student and mentor sides show the same made-up story. Sent nowhere. */
export const LOOP_KEY = "shift-high:partner-preview:3";

type Loop = {
  teams: LoopTeam[];
  /** The student side's own team. */
  mine: LoopTeam;
  /** Looks through another team's eyes on the student side. */
  switchTeam: (id: string) => void;
  /** What is on that team's board, with the notes added in this preview. */
  board: BoardItem[];
  /** Only the notes added in this preview. */
  added: BoardItem[];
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

type State = { teams: LoopTeam[]; mineId: string; minutes: number; added: Record<string, BoardItem[]>; drafts: Record<string, object> };
const START: State = { teams: SAMPLE_TEAMS, mineId: MY_TEAMS[0].id, minutes: 0, added: {}, drafts: {} };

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
    const { mineId } = state;
    const added = state.added[mineId] ?? [];
    // Teams nobody drew a board for start with an empty one.
    const drawn = SAMPLE_BOARDS[mineId] ?? [];
    return {
      teams: state.teams,
      mine: state.teams.find((team) => team.id === mineId) ?? SAMPLE_TEAMS[0],
      switchTeam: (id) => save((old) => ({ ...old, mineId: id })),
      board: [...drawn, ...added],
      added,
      addNote: (text) => save((old) => ({ ...old, added: { ...old.added, [mineId]: [...added, newNote(text, added.length, drawn.length > 0 ? boardHeight(drawn) + 2 : 14)] } })),
      update: (id, fn) => save((old) => change(old, id, fn)),
      drafts: state.drafts,
      setDraft: (key, patch) => save((old) => ({ ...old, drafts: { ...old.drafts, [key]: { ...old.drafts[key], ...patch } } })),
      reset: () => save(() => START),
    };
  }, [state, save]);
  return <LoopContext.Provider value={loop}>{children}</LoopContext.Provider>;
}
