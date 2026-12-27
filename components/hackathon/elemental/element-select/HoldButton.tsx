"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Loader2 } from "lucide-react";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { sfxBuild } from "@/lib/hackathon/elemental/quiz-sfx";

import type { ElementKey } from "../media";
import { play, stop } from "../quiz/sound";
import { SELECT_COPY } from "./copy";
import styles from "./element-select.module.css";

export const HOLD_MS = 900;

/**
 * Press and hold to pick: the bar fills in ten steps with the quiz's build
 * ticks, and the big icon above builds itself in time (onHold). Let go early
 * and nothing is saved; the button nudges and says to hold. A switch is a big
 * move for a team, so a stray tap never makes it. Enter or Space held does
 * the same from a keyboard.
 */
export function HoldButton({
  element,
  label,
  color,
  busy,
  onHold,
  onDone,
}: {
  element: ElementKey;
  label: string;
  color: string;
  busy: boolean;
  onHold: (holding: boolean) => void;
  onDone: () => void;
}) {
  const [holding, setHolding] = useState(false);
  const [nudges, setNudges] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function start() {
    if (busy || timer.current) return;
    setHolding(true);
    onHold(true);
    play((o, t) => sfxBuild(o, t, element, HOLD_MS), { channel: "reveal", replace: true });
    timer.current = setTimeout(() => {
      timer.current = undefined;
      setHolding(false);
      onHold(false);
      onDone();
    }, HOLD_MS);
  }

  function cancel() {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
    onHold(false);
    stop("reveal");
    setNudges((n) => n + 1);
  }

  const style = { "--btn-bg": "#0c0d0c", "--btn-ink": "#faf8f4", "--btn-edge": "#f3efe6", "--hold-ms": `${HOLD_MS}ms` } as CSSProperties;
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        key={nudges}
        type="button"
        aria-label={`${label} (${SELECT_COPY.holdHint})`}
        aria-busy={busy}
        onPointerDown={(e) => {
          try {
            // Keep the hold while a finger drifts off the button.
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // No capture here: a drift off the button still ends with pointerup or pointercancel.
          }
          start();
        }}
        onPointerUp={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
            e.preventDefault();
            start();
          }
        }}
        onKeyUp={(e) => {
          if (e.key === "Enter" || e.key === " ") cancel();
        }}
        className={`${styles.pixelButton} ${holding ? styles.holding : ""} ${nudges ? styles.nudge : ""} h-14 w-full max-w-[22rem] overflow-hidden px-6 text-base lg:w-[22rem]`}
        style={{ ...style, fontFamily: EL_FONT.body }}
      >
        <span className={styles.fill} style={{ backgroundColor: color }} aria-hidden="true" />
        <span className="relative inline-flex items-center gap-2" style={{ mixBlendMode: holding ? "difference" : undefined }}>
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              {SELECT_COPY.saving}
            </>
          ) : (
            label
          )}
        </span>
      </button>
      {nudges > 0 && !busy ? (
        <p role="status" className="text-xs text-[#f3efe6]/70" style={{ fontFamily: EL_FONT.body }}>
          {SELECT_COPY.holdHint}
        </p>
      ) : null}
    </div>
  );
}
