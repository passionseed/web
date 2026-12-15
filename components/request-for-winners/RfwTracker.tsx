"use client";

import { useEffect } from "react";

import type { RfwPage } from "@/lib/shift/rfwFunnel";

import { captureRfwTouch, trackRfw } from "./rfwTrack";

/**
 * Mount once per Request for Winners page. It saves where the visit came from,
 * sends a `view`, then counts, once each:
 * - every element marked `data-rfw-section="<name>"` that scrolls into view, and
 * - every tap on an element marked `data-rfw-cta="<name>"` (each tap counts).
 * So pages add tracking with attributes only. Never blocks the page.
 */
export function RfwTracker({ page }: { page: RfwPage }) {
  useEffect(() => {
    try {
      captureRfwTouch();
    } catch {
      // Storage blocked: events still go out without attribution.
    }
    trackRfw("view", page);

    const onClick = (event: MouseEvent) => {
      const target = (event.target as Element | null)?.closest?.("[data-rfw-cta]");
      const cta = target?.getAttribute("data-rfw-cta");
      if (cta) trackRfw("cta_click", `${page}:${cta}`, { once: false });
    };
    document.addEventListener("click", onClick, { capture: true });

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            // A third of the section, or a third of the screen for sections taller than it (the pinned launch).
            if (entry.intersectionRatio < 0.35 && entry.intersectionRect.height < window.innerHeight * 0.35) continue;
            const name = entry.target.getAttribute("data-rfw-section");
            if (name) trackRfw("section_view", `${page}:${name}`);
            observer?.unobserve(entry.target);
          }
        },
        { threshold: [0.02, 0.04, 0.08, 0.2, 0.35] },
      );
      document.querySelectorAll("[data-rfw-section]").forEach((el) => observer?.observe(el));
    }

    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      observer?.disconnect();
    };
  }, [page]);
  return null;
}
