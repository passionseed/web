"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { EL } from "@/components/hackathon/poster/elemental/brand";
import { PAD, validateStrokes, type Stroke } from "@/lib/hackathon/elemental/demo-day-rsvp";

import { COPY } from "./copy";

/**
 * A pad the parent signs on with a finger or a mouse (Angpao, 2026-12-09:
 * consent is drawn by hand). It records strokes in pad units (600 x 200), never
 * an image; onChange gets the strokes once they look like a signature, else null.
 * `clock` is for tests.
 */
export function SignaturePad({ onChange, clock }: { onChange: (strokes: Stroke[] | null) => void; clock?: () => number }) {
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef(false);
  const t0 = useRef<number | null>(null);
  const [empty, setEmpty] = useState(true);
  const [rejected, setRejected] = useState(false);
  const now = useCallback(() => (clock ? clock() : performance.now()), [clock]);

  const ctx = () => canvas.current?.getContext("2d") ?? null;

  const redraw = useCallback(() => {
    const c = canvas.current;
    const g = ctx();
    if (!c || !g) return;
    const scale = c.width / PAD.width;
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.clearRect(0, 0, PAD.width, PAD.height);
    g.lineCap = "round";
    g.lineJoin = "round";
    g.lineWidth = 3;
    g.strokeStyle = EL.ink;
    for (const s of strokes.current) {
      g.beginPath();
      s.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.stroke();
    }
  }, []);

  // Sharp lines on high-density screens.
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const dpr = typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 3) : 1;
    c.width = PAD.width * dpr;
    c.height = PAD.height * dpr;
    redraw();
  }, [redraw]);

  const report = () => {
    const check = validateStrokes(strokes.current);
    setEmpty(strokes.current.length === 0);
    // Ink on the pad that doesn't count yet: say so, rather than a silent grey button.
    setRejected(!check.ok && strokes.current.length > 0);
    onChange(check.ok ? check.strokes : null);
  };

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const t = now();
    if (t0.current === null) t0.current = t;
    // A finger that slides off the pad keeps drawing along its edge (pointer capture sends the moves).
    const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
    return {
      x: clamp(Math.round(((e.clientX - r.left) * PAD.width * 10) / r.width) / 10, PAD.width),
      y: clamp(Math.round(((e.clientY - r.top) * PAD.height * 10) / r.height) / 10, PAD.height),
      t: Math.round(t - t0.current),
    };
  };

  return (
    <div className="space-y-2">
      <canvas
        ref={canvas}
        aria-label={COPY.padLabel}
        role="img"
        className="block w-full touch-none rounded-xl bg-white"
        style={{ aspectRatio: `${PAD.width} / ${PAD.height}`, boxShadow: `inset 0 0 0 1px ${EL.ink}55` }}
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          drawing.current = true;
          strokes.current = [...strokes.current, [point(e)]];
          redraw();
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const last = strokes.current[strokes.current.length - 1];
          last.push(point(e));
          redraw();
        }}
        onPointerUp={() => {
          if (!drawing.current) return;
          drawing.current = false;
          report();
        }}
        onPointerCancel={() => {
          drawing.current = false;
          report();
        }}
      />
      <div className="flex items-center justify-between text-sm" style={{ color: EL.inkSoft }}>
        <span role={rejected ? "alert" : undefined} style={rejected ? { color: EL.ember, fontWeight: 600 } : undefined}>
          {empty ? COPY.padHint : rejected ? COPY.notDrawn : ""}
        </span>
        <button
          type="button"
          className="min-h-10 px-3 font-semibold underline underline-offset-4"
          onClick={() => {
            strokes.current = [];
            t0.current = null;
            redraw();
            report();
          }}
        >
          {COPY.clear}
        </button>
      </div>
    </div>
  );
}
