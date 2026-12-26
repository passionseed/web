"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * State that survives a reload, for work that isn't sent yet. Kept for this tab only.
 * Use it only in components that first render in the browser (inside <Page>).
 */
export function useStored<T>(key: string, start: () => T, fits: (value: unknown) => boolean) {
  const [value, setValue] = useState<T>(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem(key) ?? "null");
      if (saved !== null && fits(saved)) return saved as T;
    } catch {
      // Blocked or broken storage: start fresh.
    }
    return start();
  });
  const [dropped, setDropped] = useState(false);
  useEffect(() => {
    try {
      if (dropped) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Without storage it still works until the page closes.
    }
  }, [key, value, dropped]);
  /** Forget the saved copy once it has been sent. */
  const drop = useCallback(() => setDropped(true), []);
  return [value, setValue, drop] as const;
}
