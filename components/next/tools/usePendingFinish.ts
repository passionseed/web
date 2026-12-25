"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export const UNDO_MS = 5000;

/**
 * "Done" that can be taken back: nothing is sent until the time is up. It is sent at once
 * if the page is hidden or closed, or the tool leaves the screen, so it's never lost.
 */
export function usePendingFinish(commit: (ticketId: string) => void) {
  const [pending, setPending] = useState<string[]>([]);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const latest = useRef(commit);
  useEffect(() => {
    latest.current = commit;
  });

  const forget = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer === undefined) return false;
    clearTimeout(timer);
    timers.current.delete(id);
    setPending((list) => list.filter((other) => other !== id));
    return true;
  }, []);
  const settle = useCallback((id: string) => {
    if (forget(id)) latest.current(id);
  }, [forget]);

  const finish = useCallback((id: string) => {
    if (timers.current.has(id)) return;
    timers.current.set(id, setTimeout(() => settle(id), UNDO_MS));
    setPending((list) => [...list, id]);
  }, [settle]);

  useEffect(() => {
    const flush = () => [...timers.current.keys()].forEach(settle);
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [settle]);

  return { pending, finish, undo: forget };
}
