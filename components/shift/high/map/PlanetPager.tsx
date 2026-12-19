"use client";

import { useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, ReactNode } from "react";

import { PLANET_FRAME, PLANETS, type PlanetFrame } from "@/lib/shift-high/sky";

import s from "./sky.module.css";

/** Keeps a drag coming to the element that started it. The pointer may already be gone; then there is nothing to keep. */
function capture(e: ReactPointerEvent) {
  try {
    e.currentTarget.setPointerCapture(e.pointerId);
  } catch {}
}

/** Star names on a phone, in sky units: about 13px on a 390px screen. */
export const PHONE_NAME = 15;

/**
 * The sky on a phone: one planet fills the screen, with its own skill stars around it.
 * Swipe sideways, or tap a planet's name, to fly to the next one. Nothing to pinch, nothing to pan.
 * The planet shown comes from the server (the one the ship is on), so the first paint is already right.
 */
export function PlanetPager({
  frames,
  planet,
  lift,
  label,
  layer,
  focused,
  stageRef,
  onPlanet,
  onSelect,
  onBackground,
  children,
}: {
  frames: PlanetFrame[];
  /** 1 to 4. */
  planet: number;
  /** How far to raise the sky, in frame units, so the selected thing clears the open sheet. */
  lift: number;
  label: string;
  layer: string;
  focused: boolean;
  stageRef: React.RefObject<HTMLDivElement | null>;
  onPlanet: (n: number) => void;
  onSelect: (id: string) => void;
  onBackground: () => void;
  children: ReactNode;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  const gesture = useRef<{ id: number; x: number; y: number; t: number; swiping: boolean; hit: string | null; scale: number } | null>(null);
  const frame = frames.find((f) => f.n === planet) ?? frames[0];
  const index = frames.indexOf(frame);

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (gesture.current) return;
    gesture.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      t: e.timeStamp,
      swiping: false,
      hit: (e.target as Element).closest<SVGGElement>("[data-id]")?.dataset.id ?? null,
      scale: e.currentTarget.getBoundingClientRect().width / PLANET_FRAME.w,
    };
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (!g.swiping) {
      // Only a clearly sideways move is a swipe; anything else is the page scrolling.
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
      g.swiping = true;
      g.hit = null;
      capture(e);
    }
    // Past the first or the last planet the sky only gives a little.
    const atEdge = (dx > 0 && index === 0) || (dx < 0 && index === frames.length - 1);
    setDrag((atEdge ? dx * 0.25 : dx) / g.scale);
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    gesture.current = null;
    setDrag(null);
    const dx = e.clientX - g.x;
    if (g.swiping) {
      const fast = Math.abs(dx) / Math.max(1, e.timeStamp - g.t) > 0.4;
      if (Math.abs(dx) > 70 || (fast && Math.abs(dx) > 24)) {
        const next = frames[index + (dx < 0 ? 1 : -1)];
        if (next) onPlanet(next.n);
      }
      return;
    }
    if (Math.abs(dx) + Math.abs(e.clientY - g.y) > 10) return;
    if (g.hit) onSelect(g.hit);
    else onBackground();
  };

  // The browser took the gesture (a page scroll): forget it, select nothing.
  const onPointerCancel = () => {
    gesture.current = null;
    setDrag(null);
  };

  return (
    <div className={s.phone}>
      <div className={s.planets} role="group" aria-label="เลือกดาว">
        {PLANETS.map((p) => (
          <button key={p.n} type="button" aria-pressed={p.n === planet} onClick={() => onPlanet(p.n)}>
            <b>{p.n}</b>
            {p.name}
          </button>
        ))}
      </div>
      <div ref={stageRef} className={s.stage}>
        <svg
          className={s.sky}
          viewBox={`0 0 ${PLANET_FRAME.w} ${PLANET_FRAME.h}`}
          preserveAspectRatio="xMidYMid meet"
          role="group"
          aria-label={label}
          data-layer={layer}
          data-focus={focused ? "true" : "false"}
          data-names="false"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
        >
          <g
            className={s.pan}
            data-drag={drag !== null ? "true" : "false"}
            style={{ transform: `translate(${(frame.tx + (drag ?? 0)).toFixed(1)}px, ${(frame.ty - lift).toFixed(1)}px) scale(${frame.k})` } as CSSProperties}
          >
            {children}
          </g>
        </svg>
      </div>
    </div>
  );
}
