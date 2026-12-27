"use client";

import { useEffect, useState } from "react";
import type { RefObject } from "react";

import s from "./sky.module.css";
import { ShipArt } from "./SkyScene";

/**
 * "ยานเรา": a small button that floats in the corner while the team's docked ship is off the
 * screen, and scrolls back to it. It watches the ship with an IntersectionObserver, so it only
 * renders when the ship crosses the screen's edge, never once per scrolled frame.
 */
export function HomeButton({ sky, watch, hidden }: { sky: RefObject<SVGSVGElement | null>; watch: unknown; hidden: boolean }) {
  /** Where the ship is from the screen: on it (null), above it, or below it. */
  const [away, setAway] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    const dock = sky.current?.querySelector("[data-dock]");
    if (!dock) {
      setAway(null);
      return;
    }
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setAway(null);
      else setAway(entry.boundingClientRect.top < 0 ? "up" : "down");
    });
    io.observe(dock);
    return () => io.disconnect();
  }, [sky, watch]);

  const go = () => {
    const dock = sky.current?.querySelector("[data-dock]");
    if (!dock) return;
    const box = dock.getBoundingClientRect();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: window.scrollY + box.top + box.height / 2 - window.innerHeight * 0.45, behavior: still ? "auto" : "smooth" });
  };

  const show = away !== null && !hidden;
  return (
    <button type="button" className={s.home} data-show={show ? "true" : "false"} aria-hidden={!show} tabIndex={show ? 0 : -1} onClick={go}>
      <ShipArt className={s.homeShip} />
      <span>ยานเรา</span>
      <svg className={s.homeArrow} data-way={away ?? "down"} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M12 5v14M6 13l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
