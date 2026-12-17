"use client";

import { useEffect, type RefObject } from "react";

/**
 * Panning and plot-to-plot keys for an island picture in a scrolling box:
 * SHIFT High Island's world (IslandViewport) and the Elemental island
 * (components/hackathon/elemental/island) share them.
 */

/** A mouse drag shorter than this is still a click on a plot. */
const DRAG_SLOP = 4;

/** Arrow keys move between plots in their order on the island; Home and End go to either end. */
export function nextPlotIndex(key: string, index: number, count: number): number | null {
  switch (key) {
    case "ArrowRight":
    case "ArrowDown":
      return Math.min(index + 1, count - 1);
    case "ArrowLeft":
    case "ArrowUp":
      return Math.max(index - 1, 0);
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

/**
 * A mouse can drag the world to pan it (touch pans natively). A drag never
 * ends in a click on a plot. Plain DOM listeners: no React render per move.
 */
export function useMouseDragPan(world: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const element = world.current;
    if (!element) return;
    let drag: { id: number; x: number; y: number; left: number; top: number; moved: boolean } | null = null;
    let swallowClick = false;

    const down = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: element.scrollLeft, top: element.scrollTop, moved: false };
    };
    const move = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < DRAG_SLOP) return;
      if (!drag.moved) {
        drag.moved = true;
        element.dataset.dragging = "true";
        element.setPointerCapture?.(event.pointerId);
      }
      element.scrollLeft = drag.left - dx;
      element.scrollTop = drag.top - dy;
    };
    const up = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      swallowClick = drag.moved;
      drag = null;
      delete element.dataset.dragging;
      if (element.hasPointerCapture?.(event.pointerId)) element.releasePointerCapture(event.pointerId);
    };
    const click = (event: MouseEvent) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    };

    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", up);
    element.addEventListener("click", click, true);
    return () => {
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", up);
      element.removeEventListener("click", click, true);
    };
  }, [world]);
}
