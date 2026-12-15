"use client";

import { useEffect, useState, type ReactNode } from "react";
import { animate, useMotionValue, useReducedMotion } from "framer-motion";

import { LaunchStage } from "./LaunchStage";

/** Sent by the pay form once a slip is in. */
export const SLIP_SENT_EVENT = "rfw:slip-sent";

/** Just after the rocket clears the frame: the cloud still hangs over the podium. */
const GONE = 0.64;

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

/** The strip on top of the pay page: the rocket waits on the podium, and launches when the slip goes in. */
export function RfwPayStage({ gone }: { gone: boolean }) {
  const launch = useMotionValue(0);
  const still = useReducedMotion();
  useEffect(() => {
    // Back on the page after paying: it has already left.
    if (gone) launch.set(GONE);
    const go = () => {
      window.scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
      if (still) launch.set(GONE);
      else animate(launch, [0, GONE], { duration: 4.2, ease: "linear", delay: 0.35 });
    };
    window.addEventListener(SLIP_SENT_EVENT, go);
    return () => window.removeEventListener(SLIP_SENT_EVENT, go);
  }, [gone, launch, still]);
  return (
    <div className="absolute inset-0 [--H:19rem] [--rx:74vw] sm:[--H:24rem] sm:[--rx:74vw]">
      <LaunchStage launch={launch} band />
      <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(90deg,rgba(16,16,44,0.78),rgba(16,16,44,0.3)_60%,rgba(16,16,44,0)_80%)]" />
      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-10 bg-[linear-gradient(0deg,#17131a,rgba(23,19,26,0))]" />
    </div>
  );
}
