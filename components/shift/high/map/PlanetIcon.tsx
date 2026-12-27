import { bodyOf } from "@/lib/shift-high/bodies";

import { Body, BodyDefs } from "./Bodies";

/** A station's planet from the map, on its own, `size` pixels across (the board bar, the team page). */
export function PlanetIcon({ station, size = 24, className }: { station: number; size?: number; className?: string }) {
  const body = bodyOf(station);
  if (!body) return null;
  return (
    <svg className={className} width={size} height={size} viewBox="-115 -115 230 230" overflow="visible" style={{ overflow: "visible" }} aria-hidden="true" focusable="false">
      <BodyDefs />
      <Body id={body.id} x={0} y={0} r={100} />
    </svg>
  );
}
