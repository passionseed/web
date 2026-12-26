"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ActionName, Actions, Outcome } from "@/lib/next/world/reduce";
import { useWorld } from "@/lib/next/world/store";

const SayContext = createContext<(line: string) => void>(() => {});

/** One short line that comes up and leaves by itself. */
export function SayProvider({ children }: { children: ReactNode }) {
  const [said, setSaid] = useState<{ line: string; key: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const say = useCallback((line: string) => {
    clearTimeout(timer.current);
    setSaid((last) => ({ line, key: (last?.key ?? 0) + 1 }));
    timer.current = setTimeout(() => setSaid(null), 3600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <SayContext.Provider value={say}>
      {children}
      <div role="status" aria-live="polite">
        {said && <div key={said.key} className="nx-toast">{said.line}</div>}
      </div>
    </SayContext.Provider>
  );
}

export const useSay = () => useContext(SayContext);

/** act() that tells the person when something isn't possible, so a screen never fails in silence. */
export function useAct() {
  const { act } = useWorld();
  const say = useSay();
  return useMemo(
    () =>
      <Name extends ActionName>(name: Name, input: Actions[Name], done?: string): Outcome => {
        const outcome = act(name, input);
        if (!outcome.ok) say(outcome.why);
        else if (done) say(done);
        return outcome;
      },
    [act, say]
  );
}
