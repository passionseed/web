"use client";

import { EL_FONT } from "@/components/hackathon/poster/elemental/brand";
import { crowdBlocks } from "@/lib/hackathon/elemental/element-select";

import { ELEMENT_CHAPTERS, type ElementKey } from "../media";
import { IconFx } from "../quiz/PixelArt";
import { hitClass, hitStyle } from "../quiz/hit";
import styles from "./element-select.module.css";

const CROWD_SLOTS = 6;

/** A pennant on the icons' pixel grid: the team's element now. */
const FLAG = ["####.", "#####", "####.", "#....", "#...."];

function Flag({ color, cell = 2 }: { color: string; cell?: number }) {
  return (
    <svg width={5 * cell} height={5 * cell} viewBox="0 0 5 5" shapeRendering="crispEdges" aria-hidden="true">
      {FLAG.flatMap((row, y) => Array.from(row).map((c, x) => (c === "#" ? <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill={color} /> : null)))}
    </svg>
  );
}

/** Four blinking pixel corners round the chosen icon, like a game's cursor. */
function Corners() {
  const at = [
    "left-0 top-0 border-l-[3px] border-t-[3px]",
    "right-0 top-0 border-r-[3px] border-t-[3px]",
    "bottom-0 left-0 border-b-[3px] border-l-[3px]",
    "bottom-0 right-0 border-b-[3px] border-r-[3px]",
  ];
  return (
    <>
      {at.map((c) => (
        <span key={c} aria-hidden="true" className={`${styles.corner} ${c}`} />
      ))}
    </>
  );
}

/** How many teams are on an element, as pixel blocks against the busiest one. */
function Crowd({ n, max, color }: { n: number; max: number; color: string }) {
  const filled = crowdBlocks(n, max, CROWD_SLOTS);
  return (
    <span aria-hidden="true" className="flex gap-[2px]">
      {Array.from({ length: CROWD_SLOTS }, (_, i) => (
        <span key={i} className="block h-[4px] w-[4px]" style={{ backgroundColor: i < filled ? color : "rgba(243,239,230,0.18)" }} />
      ))}
    </span>
  );
}

/**
 * The five elements in a row, like a character select: the one in focus is
 * lit, plays its effect and takes its hit; the others rest. A pennant marks
 * the team's element now, and the blocks under each say how many teams are on it.
 */
export function SelectRow({
  focus,
  current,
  counts,
  taps,
  cell,
  onChoose,
}: {
  focus: ElementKey;
  current: ElementKey | null;
  counts: Record<ElementKey, number>;
  /** Bumped on every choice, so the effect and the hit start over. */
  taps: number;
  cell: number;
  onChoose: (key: ElementKey) => void;
}) {
  const max = Math.max(...Object.values(counts));
  return (
    <div role="radiogroup" aria-label="ธาตุ" className="flex items-end justify-between gap-1 sm:justify-center sm:gap-6">
      {ELEMENT_CHAPTERS.map((c) => {
        const on = c.key === focus;
        return (
          <button
            key={c.key}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`ธาตุ${c.th} ${counts[c.key]} ทีม${c.key === current ? " (ธาตุของทีมตอนนี้)" : ""}`}
            onClick={() => onChoose(c.key)}
            className="flex min-w-0 flex-1 flex-col items-center gap-1.5 sm:flex-none"
          >
            <span className="flex h-[10px] items-end">{c.key === current ? <Flag color={c.color} /> : null}</span>
            <span className="relative p-2" style={{ opacity: on ? 1 : 0.5 }}>
              {on ? <Corners /> : null}
              <span key={on ? `${c.key}-${taps}` : c.key} className={`block ${on && taps ? (hitClass(c.key) ?? "") : ""}`} style={hitStyle(cell)}>
                <IconFx element={c.key} cell={cell} id={`row-${c.key}`} still={!on} />
              </span>
            </span>
            <span className="text-xs" style={{ fontFamily: EL_FONT.body, color: on ? "#faf8f4" : "rgba(243,239,230,0.6)" }}>
              {c.th}
            </span>
            <Crowd n={counts[c.key]} max={max} color={c.color} />
          </button>
        );
      })}
    </div>
  );
}
