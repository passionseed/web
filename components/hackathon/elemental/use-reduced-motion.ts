"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getSnapshot(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(QUERY).matches;
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * Whether the reader asked for reduced motion, without a hydration mismatch.
 *
 * Use this instead of framer-motion's useReducedMotion on the Elemental page.
 * That hook reads the media query during the first client render, so a
 * reduced-motion reader's client tree differs from the server HTML (no video,
 * no motion styles), React throws the tree away, and the scroll hooks then
 * read refs that are not attached yet. This returns false on the server and
 * during hydration, then the real value right after.
 */
export function useReducedMotionSafe(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
