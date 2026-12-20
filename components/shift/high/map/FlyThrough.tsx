"use client";

import { useEffect, useRef } from "react";
import type { CSSProperties } from "react";

import { SHIP_ART_ID } from "./shipArt";
import s from "./sky.module.css";

/** Each zone's sky, as the tint that fades in when the ship arrives in it (see SkySpace). */
const ZONE_TINT: Record<number, string> = { 2: "#1d26c4", 3: "#06358f", 4: "#02041a" };

/** The flight takes this long; the page moves on to the next zone, out of sight, at MID. */
export const FLY_MS = 1000;
const MID_MS = 560;

/**
 * Crossing a belt's gate: the camera follows the ship through the checkpoint ring (the ring grows
 * and passes round it), and the next zone's sky fades in. About a second, over the whole screen,
 * transforms and opacity only. Halfway, under cover of the tint, the page is moved on to the next
 * zone (`onMid`). The caller skips it for readers who ask for less motion.
 */
export function FlyThrough({ to, onMid, onDone }: { to: number; onMid: () => void; onDone: () => void }) {
  const live = useRef({ onMid, onDone });
  useEffect(() => {
    live.current = { onMid, onDone };
  });

  useEffect(() => {
    const mid = window.setTimeout(() => live.current.onMid(), MID_MS);
    const done = window.setTimeout(() => live.current.onDone(), FLY_MS);
    return () => {
      window.clearTimeout(mid);
      window.clearTimeout(done);
    };
  }, []);

  const ring = (part: "back" | "front") => (
    <svg className={s.flyRing} data-part={part} viewBox="-34 -16 68 32" aria-hidden="true">
      {part === "back" ? (
        // The far half of the ring, behind the ship.
        <path d="M-30 0 a30 12 0 0 1 60 0 h-8 a22 7.5 0 0 0 -44 0 Z" fill="#cfd8ff" />
      ) : (
        <>
          <path d="M-30 0 a30 12 0 0 0 60 0 h-8 a22 7.5 0 0 1 -44 0 Z" fill="#fff" />
          <circle cx={-30} r={3.6} fill="#fff" />
          <circle cx={30} r={3.6} fill="#fff" />
        </>
      )}
    </svg>
  );

  return (
    <div className={s.fly} style={{ "--tint": ZONE_TINT[to] ?? ZONE_TINT[4] } as CSSProperties} aria-hidden="true">
      <i className={s.flyDim} />
      <i className={s.flyTint} />
      {ring("back")}
      <div className={s.flyShip}>
        <svg viewBox="-30 0 280 80">
          <use href={`#${SHIP_ART_ID}`} x={-30} y={0} width={280} height={80} />
        </svg>
      </div>
      {ring("front")}
    </div>
  );
}
