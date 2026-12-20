"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { JOIN_AND_FLY } from "@/lib/content/shift-high";

import { Body } from "./Bodies";
import { ShipArt } from "./SkyScene";
import s from "./sky.module.css";

/** How long the lift-off plays before the log-in page opens. */
const LAUNCH_MS = 1000;
/** The SHIFT High page opens its payment form when the URL ends in #pay. */
const JOIN = "/shift-high#pay";

/**
 * The way in for a signed-out reader: a button that launches the rocket for real. A tap plays a
 * short lift-off from Earth (flame, a beat on the pad, then a quick climb off the top of the
 * screen) and then opens the log-in page. Transforms and opacity only, all in CSS. With less
 * motion asked for, it goes straight to the log-in page.
 *
 * The lift-off is drawn over the whole screen through a portal, because the button may sit inside
 * the sheet, whose transform would otherwise trap a fixed layer.
 */
export function LaunchButton({ variant }: { variant: "card" | "pill" }) {
  const router = useRouter();
  const [launching, setLaunching] = useState(false);
  const timer = useRef(0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const launch = () => {
    if (launching) return;
    router.prefetch("/shift-high");
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.location.assign(JOIN);
      return;
    }
    setLaunching(true);
    timer.current = window.setTimeout(() => window.location.assign(JOIN), LAUNCH_MS);
  };

  return (
    <>
      <button type="button" className={variant === "card" ? `${s.mine} ${s.launch}` : `${s.btn} ${s.launchPill}`} onClick={launch} aria-busy={launching}>
        <ShipArt className={variant === "card" ? s.mineShip : s.launchShip} />
        <span className={s.mineText}>
          <b>{JOIN_AND_FLY}</b>
        </span>
        {variant === "card" && (
          <svg className={s.mineGo} viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </button>
      {launching &&
        createPortal(
          <div className={s.liftoff} aria-hidden="true">
            <svg className={s.liftoffEarth} viewBox="-200 -110 400 220">
              <Body id="earth" x={0} y={110} r={190} />
            </svg>
            <div className={s.liftoffShip}>
              <i className={s.liftoffFlame} />
              <ShipArt className={s.liftoffArt} />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
