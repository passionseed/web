"use client";

import { useLayoutEffect, useState, type RefObject } from "react";

import type { Insets } from "@/lib/shift-island/live/world";

/**
 * The full-screen world's size on screen, the device pixel ratio and the
 * safe-area insets (read off a hidden probe whose padding is
 * env(safe-area-inset-*)). SHIFT High Island's world (IslandViewport) and the
 * Elemental island (components/hackathon/elemental/island) share it.
 */
export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export interface ScreenBox {
  w: number;
  h: number;
  dpr: number;
  safe: Insets;
}

const sameBox = (a: ScreenBox | null, b: ScreenBox) =>
  !!a &&
  a.w === b.w &&
  a.h === b.h &&
  a.dpr === b.dpr &&
  a.safe.top === b.safe.top &&
  a.safe.right === b.safe.right &&
  a.safe.bottom === b.safe.bottom &&
  a.safe.left === b.safe.left;

/**
 * The world's size on screen, the device pixel ratio and the safe-area
 * insets; null until measured (the server, and jsdom where nothing has a size).
 */
export function useScreenBox(world: RefObject<HTMLDivElement | null>, probe: RefObject<HTMLDivElement | null>): ScreenBox | null {
  const [box, setBox] = useState<ScreenBox | null>(null);
  useLayoutEffect(() => {
    const element = world.current;
    if (!element) return;
    const read = () => {
      const style = probe.current ? window.getComputedStyle(probe.current) : null;
      const px = (v: string | undefined) => parseFloat(v ?? "") || 0;
      const safe = style
        ? { top: px(style.paddingTop), right: px(style.paddingRight), bottom: px(style.paddingBottom), left: px(style.paddingLeft) }
        : NO_INSETS;
      const next = { w: element.clientWidth, h: element.clientHeight, dpr: window.devicePixelRatio || 1, safe };
      if (next.w <= 0 || next.h <= 0) return;
      setBox((current) => (sameBox(current, next) ? current : next));
    };
    read();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(read) : null;
    observer?.observe(element);
    // A browser zoom changes the pixel ratio without resizing the element.
    window.addEventListener("resize", read);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", read);
    };
  }, [world, probe]);
  return box;
}
