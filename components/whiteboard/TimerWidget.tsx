"use client";

import { Timer, X } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { BoardTimer } from "@/lib/supabase/whiteboards";
import { formatClock, secondsLeft } from "@/lib/whiteboard/core";

import { WB_FONT_VARS } from "./fonts";
import { boardApi, type BoardEvent } from "./useWhiteboardSync";

const PRESETS = [1, 3, 5, 10, 15, 25];

function chime() {
  try {
    const ctx = new AudioContext();
    [0, 0.25, 0.5].forEach((delay, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = [660, 880, 990][i];
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + delay + 0.4);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.45);
    });
  } catch {
    // No audio: the toast still shows.
  }
}

/** Shared countdown for workshops: editors start and stop it, everyone sees it. */
export const TimerWidget = memo(function TimerWidget({
  boardId,
  initial,
  canControl,
  channel,
}: {
  boardId: string;
  initial: BoardTimer;
  canControl: boolean;
  channel: { send: (event: string, payload: unknown) => void; on: (event: BoardEvent, fn: (p: unknown) => void) => () => void };
}) {
  const [timer, setTimer] = useState(initial);
  const [left, setLeft] = useState(() => secondsLeft(initial.endsAt));
  const [custom, setCustom] = useState("");
  // Checked in whole seconds, as they are sent: 0.001 minutes rounds to 0 and is not a timer.
  const customSeconds = Math.round(Number(custom) * 60);
  const customValid = custom !== "" && customSeconds >= 1 && customSeconds <= 86400;
  const customInvalid = custom !== "" && !customValid;
  const rang = useRef<string | null>(left === 0 ? initial.endsAt : null);
  const { send, on } = channel;

  useEffect(() => on("timer", (p) => setTimer(p as BoardTimer)), [on]);

  useEffect(() => {
    const tick = () => {
      const s = secondsLeft(timer.endsAt);
      setLeft(s);
      if (s === 0 && timer.endsAt && rang.current !== timer.endsAt) {
        rang.current = timer.endsAt;
        chime();
        toast("หมดเวลา! · Time's up");
      }
    };
    tick();
    if (!timer.endsAt) return;
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [timer.endsAt]);

  const set = async (seconds: number | null) => {
    try {
      const { timer: next } = await boardApi<{ timer: BoardTimer }>(`/api/whiteboards/${boardId}/timer`, {
        method: "PUT",
        body: JSON.stringify({ seconds }),
      });
      setTimer(next);
      send("timer", next);
    } catch {
      toast.error("ตั้งเวลาไม่สำเร็จ · Could not set timer");
    }
  };

  const running = left > 0;
  const progress = running && timer.seconds ? left / timer.seconds : 0;

  if (!canControl && !running) return null;

  return (
    <Popover>
      <PopoverTrigger asChild disabled={!canControl}>
        <button
          type="button"
          aria-label={running ? `จับเวลา เหลือ ${formatClock(left)} · Timer` : "จับเวลา · Timer"}
          data-tip={canControl ? "จับเวลาให้ทุกคน · Timer for everyone" : "เวลาที่เหลือ · Time left"}
          data-tip-side="bottom"
          className={`wb-timer ${running ? "wb-timer--running" : ""} ${running && left <= 10 ? "wb-timer--ending" : ""}`}
        >
          <Timer className="h-4 w-4" aria-hidden />
          {running && <span className="wb-timer__clock">{formatClock(left)}</span>}
          {running && (
            <span className="wb-strip" aria-hidden>
              {progress > 0 && <span className="wb-strip__fill" style={{ width: `${progress * 100}%` }} />}
            </span>
          )}
        </button>
      </PopoverTrigger>
      {canControl && (
        <PopoverContent align="end" className={`wb-theme wb-popcard w-60 p-3 ${WB_FONT_VARS}`}>
          <p className="wb-label mb-2">จับเวลาให้ทุกคน · Timer for everyone</p>
          <div className="grid grid-cols-3 gap-1.5">
            {PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => void set(m * 60)}
                className="wb-btn wb-btn--quiet min-h-9 px-2 py-1.5 text-sm"
              >
                <span className="wb-num">{m}</span> นาที
              </button>
            ))}
          </div>
          <form
            className="mt-2 flex gap-1.5"
            onSubmit={(e) => {
              e.preventDefault();
              if (!customValid) return;
              void set(customSeconds);
              setCustom("");
            }}
          >
            <input
              value={custom}
              onChange={(e) => setCustom(e.target.value.replace(/[^\d.]/g, ""))}
              placeholder="นาที · minutes"
              aria-label="เวลาเป็นนาที · Minutes"
              aria-invalid={customInvalid}
              inputMode="decimal"
              className="wb-input wb-num min-w-0 flex-1 px-2 py-1.5 text-sm"
            />
            <button type="submit" disabled={!customValid} className="wb-btn min-h-9 shrink-0 px-3 text-sm font-medium disabled:opacity-45">
              เริ่ม · Start
            </button>
          </form>
          {customInvalid && <p className="wb-danger mt-1.5 text-xs">ใส่เวลามากกว่า 0 และไม่เกิน 1,440 นาที</p>}
          {running && (
            <button
              type="button"
              onClick={() => void set(null)}
              className="wb-btn wb-btn--armed mt-2 flex w-full items-center justify-center gap-1 px-2 py-1.5 text-sm"
            >
              <X className="h-4 w-4" /> หยุด · Stop
            </button>
          )}
        </PopoverContent>
      )}
    </Popover>
  );
});
