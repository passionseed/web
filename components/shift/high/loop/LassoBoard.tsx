"use client";

import { type PointerEvent, useRef, useState } from "react";

import { type BoardItem } from "@/lib/shift-high/loopSample";
import { lassoPick, type Point } from "@/lib/shift-high/teams";

import s from "./loop.module.css";

const W = 360;
const H = 300;
/** A pointer that moved less than this far was a tap, not a loop. */
const TAP = 8;

/**
 * A made-up board to circle work on, with the real board's own lasso rule (lassoPick). Draw round a
 * few pieces, or tap one to add it or take it out. The keyboard uses the list of boxes under it.
 */
export function LassoBoard({ items, picked, onPick }: { items: BoardItem[]; picked: ReadonlySet<string>; onPick: (ids: Set<string>) => void }) {
  const svg = useRef<SVGSVGElement>(null);
  const [loop, setLoop] = useState<Point[]>([]);

  const pointAt = (e: PointerEvent): Point => {
    const box = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * W, y: ((e.clientY - box.top) / box.height) * H };
  };
  const toggle = (id: string) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    onPick(next);
  };
  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setLoop([pointAt(e)]);
  };
  const move = (e: PointerEvent) => {
    if (loop.length === 0) return;
    const p = pointAt(e);
    setLoop((old) => [...old, p]);
  };
  const up = () => {
    if (loop.length === 0) return;
    const [start] = loop;
    const far = Math.max(...loop.map((p) => Math.hypot(p.x - start.x, p.y - start.y)));
    if (far < TAP) {
      const hit = items.find((item) => start.x >= item.x && start.x <= item.x + item.width && start.y >= item.y && start.y <= item.y + item.height);
      if (hit) toggle(hit.id);
    } else {
      const ids = lassoPick(items, loop);
      if (ids.size > 0) onPick(ids);
    }
    setLoop([]);
  };

  return (
    <>
      <svg ref={svg} className={s.board} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setLoop([])}>
        {items.map((item) => (
          <g key={item.id} className={s.piece} data-tone={item.tone} data-on={picked.has(item.id) ? "true" : "false"}>
            <rect x={item.x} y={item.y} width={item.width} height={item.height} rx={6} />
            {item.tone === "sketch" && (
              <path d={`M${item.x + 14} ${item.y + 62}h${item.width - 28}M${item.x + 14} ${item.y + 80}h${item.width - 48}M${item.x + 14} ${item.y + 110}h${item.width - 28}v22h-${item.width - 28}z`} />
            )}
            <foreignObject x={item.x} y={item.y} width={item.width} height={item.height}>
              <p>{item.text}</p>
            </foreignObject>
          </g>
        ))}
        {loop.length > 1 && <polyline className={s.lasso} points={loop.map((p) => `${p.x},${p.y}`).join(" ")} />}
      </svg>
      <fieldset className={s.pieces}>
        <legend>{picked.size ? `เลือกแล้ว ${picked.size} ชิ้น` : "ยังไม่ได้เลือก"}</legend>
        {items.map((item) => (
          <label key={item.id}>
            <input type="checkbox" checked={picked.has(item.id)} onChange={() => toggle(item.id)} />
            {item.text}
          </label>
        ))}
      </fieldset>
    </>
  );
}
