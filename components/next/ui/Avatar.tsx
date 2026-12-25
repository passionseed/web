import { memo } from "react";
import type { Look } from "@/lib/next/types";
import { faceRects, FACE } from "@/components/next/town/art/people";

/** A person's face as pixels, the same one that walks in the town. */
export const Avatar = memo(function Avatar({ look, size = 40, label }: { look: Look; size?: number; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${FACE} ${FACE}`}
      shapeRendering="crispEdges"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      style={{ flex: "none", borderRadius: 8, background: "#3a332c" }}
    >
      {faceRects(look).map(([x, y, w, h, fill], index) => (
        <rect key={index} x={x} y={y} width={w} height={h} fill={fill} />
      ))}
    </svg>
  );
});
