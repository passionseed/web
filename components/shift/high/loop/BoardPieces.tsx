import type { BoardItem } from "@/lib/shift-high/loop";

import s from "./loop.module.css";

/** Board units across, and how tall a board has to be for what is on it. */
export const BOARD_W = 360;
export const boardHeight = (items: readonly BoardItem[]): number => Math.max(108, ...items.map((item) => item.y + item.height)) + 12;

/** A board's pieces, drawn inside an SVG whose units are board units. */
export function BoardPieces({ items, picked }: { items: readonly BoardItem[]; picked?: ReadonlySet<string> }) {
  return (
    <>
      {items.map((item) => (
        <g key={item.id} className={s.piece} data-tone={item.tone} data-on={picked?.has(item.id) ? "true" : "false"}>
          <rect x={item.x} y={item.y} width={item.width} height={item.height} rx={6} />
          {item.tone === "sketch" && (
            <path d={`M${item.x + 14} ${item.y + 62}h${item.width - 28}M${item.x + 14} ${item.y + 80}h${item.width - 48}M${item.x + 14} ${item.y + 110}h${item.width - 28}v22h-${item.width - 28}z`} />
          )}
          <foreignObject x={item.x} y={item.y} width={item.width} height={item.height}>
            <p>{item.text}</p>
          </foreignObject>
        </g>
      ))}
    </>
  );
}

/** The part of the board a team sent, to read in place. */
export function SentBoard({ items }: { items: readonly BoardItem[] }) {
  // Starts at the highest piece sent, so a note from the foot of the board is not under an empty sheet.
  const top = Math.min(...items.map((item) => item.y)) - 12;
  return (
    <>
      <svg className={s.sent} viewBox={`0 ${top} ${BOARD_W} ${boardHeight(items) - top}`} aria-hidden="true">
        <BoardPieces items={items} />
      </svg>
      <ul className="sr-only">
        {items.map((item) => (
          <li key={item.id}>{item.text}</li>
        ))}
      </ul>
    </>
  );
}
