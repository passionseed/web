"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";

import { SKY_BOX } from "@/lib/shift-high/sky";

import s from "./sky.module.css";

type View = { x: number; y: number; w: number };
type Size = { w: number; h: number };

const MIN_W = 260;

function fitWhole({ w, h }: Size): View {
  const width = Math.max(SKY_BOX.w, (SKY_BOX.h * w) / h);
  return { w: width, x: SKY_BOX.x + SKY_BOX.w / 2 - width / 2, y: SKY_BOX.y + SKY_BOX.h / 2 - (width * h) / w / 2 };
}

/**
 * The whole sky on a wide screen: drag to move, wheel or the buttons to zoom.
 * It starts on the whole map, which is also what the server draws, so nothing jumps on load.
 */
export function SkyPan({
  label,
  layer,
  focused,
  docked,
  onSelect,
  onBackground,
  onHover,
  children,
}: {
  label: string;
  layer: string;
  focused: boolean;
  /** The sheet is open beside it. */
  docked: boolean;
  onSelect: (id: string) => void;
  onBackground: () => void;
  /** The station or star under the mouse, or null when it leaves. */
  onHover: (id: string | null) => void;
  /** Gets the size a star's name should be drawn at, and the hover handler for stations and stars. */
  children: (nameSize: number, onHover: (id: string | null) => (e: ReactPointerEvent) => void) => ReactNode;
}) {
  const [view, setView] = useState<View | null>(null);
  const [size, setSize] = useState<Size | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const sizeRef = useRef<Size | null>(null);
  const gesture = useRef({ pointers: new Map<number, { x: number; y: number }>(), moved: 0, pinch: 0, hit: null as string | null });

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const next = { w: el.clientWidth, h: el.clientHeight };
      // Hidden on a phone, where the pager shows the sky instead.
      if (!next.w || !next.h) return;
      const first = !sizeRef.current;
      sizeRef.current = next;
      setSize(next);
      if (first) setView(fitWhole(next));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const zoomAt = (px: number, py: number, factor: number) => {
    const box = sizeRef.current;
    if (!box) return;
    setView((v) => {
      if (!v) return v;
      const w = Math.min(fitWhole(box).w * 1.15, Math.max(MIN_W, v.w / factor));
      const k = v.w / box.w;
      const k2 = w / box.w;
      return { w, x: v.x + px * k - px * k2, y: v.y + py * k - py * k2 };
    });
  };
  const zoomRef = useRef(zoomAt);
  useEffect(() => {
    zoomRef.current = zoomAt;
  });

  // The wheel listener must be non-passive to stop the page from scrolling while zooming.
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      zoomRef.current(e.clientX - rect.left, e.clientY - rect.top, e.deltaY < 0 ? 1.12 : 0.89);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const local = (e: ReactPointerEvent) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    e.currentTarget.setPointerCapture(e.pointerId);
    g.pointers.set(e.pointerId, local(e));
    g.moved = 0;
    if (g.pointers.size === 2) {
      const [a, b] = [...g.pointers.values()];
      g.pinch = Math.hypot(a.x - b.x, a.y - b.y);
      g.hit = null;
      return;
    }
    g.hit = (e.target as Element).closest<SVGGElement>("[data-id]")?.dataset.id ?? null;
  };

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    const last = g.pointers.get(e.pointerId);
    const box = sizeRef.current;
    if (!last || !box) return;
    const now = local(e);
    g.pointers.set(e.pointerId, now);
    if (g.pointers.size === 2) {
      const [a, b] = [...g.pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (g.pinch > 0 && d > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / g.pinch);
      g.pinch = d;
      g.moved = 99;
      return;
    }
    const dx = now.x - last.x;
    const dy = now.y - last.y;
    g.moved += Math.abs(dx) + Math.abs(dy);
    if (g.moved > 6) setView((v) => (v ? { w: v.w, x: v.x - (dx * v.w) / box.w, y: v.y - (dy * v.w) / box.w } : v));
  };

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g.pointers.delete(e.pointerId)) return;
    if (g.pointers.size > 0 || g.moved > 6) return;
    if (g.hit) onSelect(g.hit);
    else onBackground();
  };

  // A cancelled gesture only forgets the pointer; it never selects.
  const onPointerCancel = (e: ReactPointerEvent<SVGSVGElement>) => {
    gesture.current.pointers.delete(e.pointerId);
  };

  const viewBox = view && size ? `${view.x} ${view.y} ${view.w} ${(view.w * size.h) / size.w}` : `${SKY_BOX.x} ${SKY_BOX.y} ${SKY_BOX.w} ${SKY_BOX.h}`;
  const scale = view && size ? size.w / view.w : 0.75;
  // Star names stay about 12px on screen even when the whole map is zoomed out.
  const nameSize = Math.max(15, 12 / scale);

  const hover = (id: string | null) => (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse" && gesture.current.pointers.size === 0) onHover(id);
  };

  return (
    <div className={s.wide} data-docked={docked ? "true" : "false"}>
      <svg
        ref={svgRef}
        className={s.sky}
        viewBox={viewBox}
        preserveAspectRatio="xMidYMid meet"
        role="group"
        aria-label={label}
        data-layer={layer}
        data-focus={focused ? "true" : "false"}
        data-names={scale >= 1.2 ? "true" : "false"}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        {children(nameSize, hover)}
      </svg>
      <div className={s.zoom}>
        <button type="button" aria-label="ซูมออก" onClick={() => size && zoomAt(size.w / 2, size.h / 2, 0.74)}>
          −
        </button>
        <button type="button" aria-label="ซูมเข้า" onClick={() => size && zoomAt(size.w / 2, size.h / 2, 1.35)}>
          +
        </button>
      </div>
    </div>
  );
}
