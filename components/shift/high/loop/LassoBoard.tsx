"use client";

import { type PointerEvent, useRef, useState } from "react";

import { lassoPick, type Point } from "@/lib/shift-high/teams";

import { BOARD_W, boardHeight, BoardPieces } from "./BoardPieces";
import s from "./loop.module.css";
import { useLoop } from "./LoopProvider";

/** A pointer that moved less than this far was a tap, not a loop. */
const TAP = 8;

/**
 * A made-up board to circle work on, with the real board's own lasso rule (lassoPick). Draw round a
 * few pieces, or tap one to add it or take it out. The keyboard uses the list of boxes behind the link under it.
 */
export function LassoBoard({ picked, onPick }: { picked: ReadonlySet<string>; onPick: (ids: Set<string>) => void }) {
  const { board: items } = useLoop();
  const height = boardHeight(items);
  const svg = useRef<SVGSVGElement>(null);
  const [loop, setLoop] = useState<Point[]>([]);

  const pointAt = (e: PointerEvent): Point => {
    const box = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * BOARD_W, y: ((e.clientY - box.top) / box.height) * height };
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
      <svg ref={svg} className={s.board} viewBox={`0 0 ${BOARD_W} ${height}`} aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => setLoop([])}>
        <BoardPieces items={items} picked={picked} />
        {loop.length > 1 && <polyline className={s.lasso} points={loop.map((p) => `${p.x},${p.y}`).join(" ")} />}
      </svg>
      <p className={s.soft} role="status">
        {picked.size ? `เลือกแล้ว ${picked.size} ชิ้น` : "ยังไม่ได้เลือก"}
      </p>
      {/* The way in for a keyboard, a screen reader, or anyone who cannot draw a loop. */}
      <details className={s.more}>
        <summary>เลือกจากรายการแทน</summary>
        <fieldset className={s.pieces}>
          <legend className="sr-only">ชิ้นงานบนบอร์ด</legend>
          {items.map((item) => (
            <label key={item.id}>
              <input type="checkbox" checked={picked.has(item.id)} onChange={() => toggle(item.id)} />
              {item.text}
            </label>
          ))}
        </fieldset>
      </details>
    </>
  );
}
