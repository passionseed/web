import { Avatar } from "@/components/next/ui/Avatar";
import type { Person } from "@/lib/next/types";
import styles from "./maker.module.css";

const PAPER = "#fbf3e0";
const RED = "#b8433c";

/** The mark VisitScene draws over the owner's head when a trip goes wrong, pixel for pixel, enlarged. */
export function WatchMark({ owner }: { owner: Person }) {
  return (
    <div className={styles.mark}>
      <svg width={99} height={99} viewBox="0 0 11 11" shapeRendering="crispEdges" role="img" aria-label={`กระดาษกากบาทแดงเหนือหัว${owner.nick}`}>
        <rect width={11} height={9} fill={PAPER} />
        <rect x={3} y={9} width={2} height={2} fill={PAPER} />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} fill={RED}>
            <rect x={3 + i} y={2 + i} width={1} height={1} />
            <rect x={7 - i} y={2 + i} width={1} height={1} />
          </g>
        ))}
      </svg>
      <Avatar look={owner.look} size={56} />
    </div>
  );
}
