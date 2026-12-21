"use client";

import { useEffect, useState, type ReactNode } from "react";

import { Body, BodyDefs } from "@/components/shift/high/map/Bodies";

import s from "./sheet.module.css";
import { Rocket } from "./theme-test/Rocket";

/** Sent by the pay form once a slip is in. */
export const SLIP_SENT_EVENT = "rfw:slip-sent";

/** The rocket's own id on this page, so its gradients are drawn once and the picture points at it. */
const SHIP_ID = "rfw-pay-ship";
const SHIP_LENGTH = 128;
const SHIP_H = (SHIP_LENGTH * 80) / 280;

/** Still stars over the whole strip, in percent: x, y, radius in px. */
const SKY = [
  [6, 70, 1], [14, 88, 0.8], [22, 64, 1.2], [31, 82, 0.7], [40, 92, 1], [47, 60, 0.8], [55, 16, 1.1], [58, 74, 0.7],
  [63, 40, 0.9], [68, 8, 0.7], [72, 58, 1], [79, 24, 1.2], [84, 72, 0.8], [90, 12, 1], [95, 44, 0.8], [98, 84, 0.7],
] as const;

/** The pay page's title: it changes with the slip, without waiting for a reload. */
export function RfwPayTitle({ sent, children }: { sent: boolean; children: ReactNode }) {
  const [done, setDone] = useState(sent);
  useEffect(() => {
    const go = () => setDone(true);
    window.addEventListener(SLIP_SENT_EVENT, go);
    return () => window.removeEventListener(SLIP_SENT_EVENT, go);
  }, []);
  return <>{done ? "ส่งสลิปแล้ว" : children}</>;
}

/**
 * The strip on top of the pay page, flat like the SHIFT High map (Big, 2026-12-21: "not this 3d rocket"):
 * near-black space, a few stars, a planet's edge and the map's brand rocket standing on it. It bobs while
 * the page waits and flies up and out when the slip goes in. Already sent: it has left. Reduced motion:
 * it goes without the flight (sheet.module.css).
 */
export function RfwPayStage({ gone }: { gone: boolean }) {
  const [phase, setPhase] = useState<"wait" | "launch" | "away">(gone ? "away" : "wait");
  useEffect(() => {
    if (gone) setPhase("away");
    const go = () => {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
      setPhase((now) => (now === "away" ? now : "launch"));
    };
    window.addEventListener(SLIP_SENT_EVENT, go);
    return () => window.removeEventListener(SLIP_SENT_EVENT, go);
  }, [gone]);
  return (
    <div className={`absolute inset-0 overflow-hidden ${s.stage}`} aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full" focusable="false">
        <g fill="#fff" opacity={0.55}>
          {SKY.map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={`${x}%`} cy={`${y}%`} r={r} />
          ))}
        </g>
      </svg>
      <svg className={s.stageArt} viewBox="0 0 260 300" focusable="false">
        <BodyDefs />
        <defs>
          <Rocket id={SHIP_ID} className={s.stageShipDef} />
        </defs>
        <Body id="jupiter" x={214} y={44} r={13} />
        <Body id="earth" x={176} y={392} r={150} />
        <g className={`${s.stageShip} ${s[phase]}`}>
          {/* Nose up, standing on the planet's edge. */}
          <g transform={`translate(156 ${266 - SHIP_LENGTH / 2}) rotate(-90)`}>
            <use href={`#${SHIP_ID}`} x={-SHIP_LENGTH / 2} y={-SHIP_H / 2} width={SHIP_LENGTH} height={SHIP_H} />
          </g>
        </g>
      </svg>
      {/* The title reads over the left side; the strip fades into the page under it. */}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(9,8,13,0.7),rgba(9,8,13,0.2)_55%,rgba(9,8,13,0)_75%)]" />
      <div className="absolute inset-x-0 bottom-0 h-10 bg-[linear-gradient(0deg,#09080d,rgba(9,8,13,0))]" />
    </div>
  );
}
