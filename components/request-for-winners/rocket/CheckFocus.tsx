"use client";

import { useState } from "react";
import { useMotionValueEvent, type MotionValue } from "framer-motion";

import { EL } from "@/components/hackathon/poster/elemental/brand";

import { RFW_PROCESS } from "../journey";
import { BODY_FONT } from "../parts";
import { CheckMark } from "./CheckMark";
import { activeCheck, checkState, type CheckState } from "./checks";

/**
 * One check at a time, in words big enough to read on a phone while
 * scrolling: five boxes that fill as the launch goes, the check being proved
 * now, and how it went. Some fail once and pass on the retry, which is the
 * point of the 4 weeks. The whole list is one tap away ("ดูเป็นรายการ").
 */

/** The first phase's checks are claims to prove; the second's are questions to answer. */
const PASSED_TH = ["ผ่านแล้ว", "ตอบได้แล้ว"] as const;

function stateLine(state: CheckState, index: 0 | 1): string {
  switch (state) {
    case "checking":
      return "กำลังเช็ก";
    case "failed":
      return "ยังไม่ผ่าน ลองใหม่";
    case "passed":
      return PASSED_TH[index];
    default:
      return "";
  }
}

export function CheckFocus({ index, progress, className = "" }: { index: 0 | 1; progress: MotionValue<number>; className?: string }) {
  const checks = RFW_PROCESS[index].checks;
  const color = index === 0 ? EL.toxicCyan : EL.flameCore;
  const read = (p: number) => {
    const i = activeCheck(p, index, checks.length);
    return { i, state: checkState(p, index, i) };
  };
  const [now, setNow] = useState(() => read(progress.get()));
  useMotionValueEvent(progress, "change", (p) => {
    const next = read(p);
    if (next.i !== now.i || next.state !== now.state) setNow(next);
  });
  const stateOf = (i: number): CheckState => {
    if (i < now.i) return "passed";
    return i === now.i ? now.state : "pending";
  };
  return (
    <div aria-hidden="true" className={className} style={{ fontFamily: BODY_FONT }}>
      <style>{`@keyframes rfw-check{from{opacity:0;transform:translateY(10px)}}.rfw-check{animation:rfw-check .35s cubic-bezier(.22,1,.36,1)}@media (prefers-reduced-motion: reduce){.rfw-check{animation:none}}`}</style>
      <div className="flex items-center gap-2">
        {checks.map((check, i) => (
          <CheckMark key={check.en} state={stateOf(i)} color={color} size="lg" />
        ))}
      </div>
      <p key={now.i} className="rfw-check mt-4 max-w-[22ch] text-balance text-[1.65rem] font-semibold leading-[1.35] text-[#faf8f4] lg:text-[2.25rem]">
        {checks[now.i].th}
      </p>
      <p
        className={`mt-2 min-h-[1.5em] text-base lg:text-lg ${now.state === "failed" ? "rfw-shake" : ""}`}
        style={{ color: now.state === "failed" ? "#ff8a7a" : color }}
      >
        {stateLine(now.state, index)}
      </p>
    </div>
  );
}
