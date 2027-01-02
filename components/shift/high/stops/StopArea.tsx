import type { Work } from "@/lib/shift-high/stopView";
import { type Piece, piecesAt } from "@/lib/shift-high/stopWorkSample";

import s from "./board.module.css";
import { CANVAS, StopCanvas } from "./StopCanvas";

const WIDTH = 360;
export const PIECES_HEIGHT = 236;

const KIND: Record<Piece["kind"], string> = { note: "โน้ต", sketch: "ภาพวาด", photo: "รูป", link: "ลิงก์" };

/** What a drawing, a photo or a link looks like from a distance. Notes are only their words. */
function PieceArt({ piece: { kind, x, y, width, height } }: { piece: Piece }) {
  switch (kind) {
    case "sketch":
      return <path className={s.pencil} d={`M${x + 26} ${y + 82}h${width - 52}v${height - 96}h-${width - 52}zM${x + 38} ${y + 100}h${width - 76}M${x + 38} ${y + 114}h${width - 88}M${x + 38} ${y + height - 40}h${width - 76}v14h-${width - 76}z`} />;
    case "photo":
      return (
        <>
          <rect className={s.photo} x={x + 8} y={y + 58} width={width - 16} height={height - 66} rx={3} />
          <path className={s.photoLines} d={`M${x + 22} ${y + 80}h${width - 48}M${x + 22} ${y + 98}h${width - 60}M${x + 22} ${y + 116}h${width - 44}M${x + 22} ${y + 134}h${width - 66}`} />
        </>
      );
    case "link":
      return <path className={s.pencil} d={`M${x + 17} ${y + 24}l6-6m-7 1l-3 3a4.200 4.200 0 0 0 6 6l3-3m2-4l3-3a4.200 4.200 0 0 0-6-6l-3 3`} />;
    case "note":
      return null;
  }
}

/**
 * A stop's area on the team's board, as a picture: what teammates put there, each with its owner's
 * letter, the loop drawn round what was sent, and the optional canvas under it. The map's panel and the made-up board draw the same one.
 */
export function StopArea({ stop, work, solo, canvas }: { stop: number; work: Work; /** The team without a partner. */ solo: boolean; canvas: boolean }) {
  const pieces = piecesAt(stop, work, solo);
  const height = PIECES_HEIGHT + (canvas ? CANVAS.height + 14 : 0);
  return (
    <>
      <svg className={s.area} viewBox={`0 0 ${WIDTH} ${height}`} aria-hidden="true">
        {pieces.map((piece) => (
          <g key={piece.id} className={s.piece} data-kind={piece.kind}>
            <rect x={piece.x} y={piece.y} width={piece.width} height={piece.height} rx={4} />
            <PieceArt piece={piece} />
            <foreignObject x={piece.x + (piece.kind === "link" ? 26 : 0)} y={piece.y} width={piece.width - (piece.kind === "link" ? 26 : 0)} height={piece.height}>
              <p>{piece.text}</p>
            </foreignObject>
            <circle className={s.owner} cx={piece.x + piece.width - 3} cy={piece.y + 3} r={11} />
            <text className={s.ownerLetter} x={piece.x + piece.width - 3} y={piece.y + 8} textAnchor="middle">
              {piece.by}
            </text>
          </g>
        ))}
        {pieces.length === 0 && (
          <text className={s.nothing} x={WIDTH / 2} y={PIECES_HEIGHT / 2 + 5} textAnchor="middle">
            ยังไม่มีใครใส่อะไร
          </text>
        )}
        {work === "sent" && <rect className={s.ring} x={3} y={2} width={WIDTH - 6} height={PIECES_HEIGHT - 5} rx={22} />}
        {canvas && (
          <g transform={`translate(${(WIDTH - CANVAS.width) / 2} ${PIECES_HEIGHT})`}>
            <StopCanvas stop={stop} />
          </g>
        )}
      </svg>
      <ul className="sr-only">
        {pieces.map((piece) => (
          <li key={piece.id}>{`เพื่อน ${piece.by} ใส่${KIND[piece.kind]}: ${piece.text}`}</li>
        ))}
      </ul>
    </>
  );
}
