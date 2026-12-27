"use client";

import { useSyncExternalStore } from "react";

/** A media query, kept in step as it changes. `server` is the answer before hydration. */
export function useMedia(query: string, server = false): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => server,
  );
}

export const useWide = () => useMedia("(min-width: 1024px)");
export const useStill = () => useMedia("(prefers-reduced-motion: reduce)");
