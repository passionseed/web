"use client";

import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { loopNumber, openLoop, type Voyage } from "@/lib/shift-high/voyage";
import { SAMPLE_VOYAGES } from "@/lib/shift-high/voyageSample";

/** Kept for the browser tab only, so the student and mentor sides show the same made-up story. Sent nowhere. */
export const VOYAGE_KEY = "shift-high:voyage-preview:7";

type VoyageState = {
  teams: readonly Voyage[];
  /** The student side's own team. */
  mine: Voyage;
  switchTeam: (id: string) => void;
  update: (id: string, change: (team: Voyage) => Voyage) => void;
  /** Half-written forms, by name, so a reload or Back loses nothing. */
  drafts: Record<string, object>;
  setDraft: (key: string, patch: object) => void;
  reset: () => void;
  /** The page before this one, inside the preview. Null after a reload. */
  cameFrom: string | null;
  /** False until what the tab kept has been read. */
  ready: boolean;
};

const VoyageContext = createContext<VoyageState | null>(null);

export function useVoyage(): VoyageState {
  const voyage = useContext(VoyageContext);
  if (!voyage) throw new Error("useVoyage needs VoyageProvider");
  return voyage;
}

/** The plan form of the loop being flown, or of the next one. */
export const planKey = (team: Voyage) => `plan:${team.id}:${loopNumber(team)}:${openLoop(team) !== undefined}`;

/** A form that survives a reload. A new `key` starts a new form from `empty`. */
export function useVoyageDraft<T extends object>(key: string, empty: T): [T, (patch: Partial<T>) => void] {
  const { drafts, setDraft } = useVoyage();
  return [{ ...empty, ...drafts[key] }, (patch) => setDraft(key, patch)];
}

type State = { teams: readonly Voyage[]; mineId: string; drafts: Record<string, object> };
const START: State = { teams: SAMPLE_VOYAGES, mineId: "new", drafts: {} };

export function VoyageProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(START);
  const [ready, setReady] = useState(false);
  const path = usePathname();
  const [trip, setTrip] = useState<{ at: string; cameFrom: string | null }>({ at: path, cameFrom: null });
  // While drawing, not after: the first frame of a page already knows where the camera comes from.
  if (trip.at !== path) setTrip({ at: path, cameFrom: trip.at });

  // Read after the first paint, so the server and the browser draw the same page first.
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(VOYAGE_KEY);
      if (saved) setState({ ...START, ...(JSON.parse(saved) as Partial<State>) });
    } catch {}
    setReady(true);
  }, []);

  const save = useCallback((next: (old: State) => State) => {
    setState((old) => {
      const state = next(old);
      try {
        window.sessionStorage.setItem(VOYAGE_KEY, JSON.stringify(state));
      } catch {}
      return state;
    });
  }, []);

  const voyage = useMemo<VoyageState>(
    () => ({
      teams: state.teams,
      mine: state.teams.find((team) => team.id === state.mineId) ?? SAMPLE_VOYAGES[0],
      switchTeam: (id) => save((old) => ({ ...old, mineId: id })),
      update: (id, change) => save((old) => ({ ...old, teams: old.teams.map((team) => (team.id === id ? change(team) : team)) })),
      drafts: state.drafts,
      setDraft: (key, patch) => save((old) => ({ ...old, drafts: { ...old.drafts, [key]: { ...old.drafts[key], ...patch } } })),
      reset: () => save((old) => ({ ...START, mineId: old.mineId })),
      cameFrom: trip.cameFrom,
      ready,
    }),
    [state, save, trip.cameFrom, ready],
  );
  return <VoyageContext.Provider value={voyage}>{children}</VoyageContext.Provider>;
}
