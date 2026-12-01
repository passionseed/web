"use client";

import { useEffect } from "react";

import { hashId, openFoldById } from "./fold-hash";

/**
 * Makes #links work with folds: on arrival (#upload from an email or a LINE
 * message), on a hash change, and on any in-page #link tap, the fold it
 * points at opens before the browser scrolls to it. Renders nothing.
 */
export function FoldHashOpener() {
  useEffect(() => {
    const fromHash = () => {
      const id = hashId(window.location.hash);
      // Instant, not smooth: the browser has already jumped here, this only settles it after the fold opens.
      if (openFoldById(id)) document.getElementById(id)?.scrollIntoView({ block: "start" });
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = e.target instanceof Element ? e.target.closest("a[href^='#']") : null;
      // Open it and let the link do the rest: the browser scrolls to it, even when the hash is already the same.
      if (link) openFoldById(hashId(link.getAttribute("href") ?? ""));
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    document.addEventListener("click", onClick);
    return () => {
      window.removeEventListener("hashchange", fromHash);
      document.removeEventListener("click", onClick);
    };
  }, []);
  return null;
}
