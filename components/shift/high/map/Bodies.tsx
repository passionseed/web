import type { ReactNode } from "react";

import type { BodyId } from "@/lib/shift-high/bodies";

/**
 * The real bodies of the journey, drawn by hand in SVG: stylised, but each one recognisable.
 * Every body is drawn in a box where its radius is 100, lit from the upper left (the sun is behind
 * the ship), and placed by <Body>. Decoration only; the station's label carries the name.
 */

/** Bands across a gas giant, top to bottom: where each starts (from -100) and its colour. */
function Bands({ rows }: { rows: [number, string][] }) {
  return (
    <>
      {rows.map(([y, fill], i) => (
        <rect key={y} x={-100} y={y} width={200} height={(rows[i + 1]?.[0] ?? 100) - y + 0.5} fill={fill} />
      ))}
    </>
  );
}

/** A soft wavy edge between two bands. */
function Wave({ y, stroke, opacity = 0.5 }: { y: number; stroke: string; opacity?: number }) {
  return <path d={`M-100 ${y} q 25 -5 50 0 t 50 0 t 50 0 t 50 0`} fill="none" stroke={stroke} strokeWidth={3} opacity={opacity} />;
}

const SURFACE: Record<Exclude<BodyId, "phobos" | "interstellar">, ReactNode> = {
  earth: (
    <>
      <circle r={100} fill="url(#sh-earth)" />
      {/* land: the Americas on the left, Africa and Europe in the middle, Asia off to the right */}
      <g fill="#3fae6a">
        <path d="M10 -55 C 30 -60, 48 -45, 44 -22 C 42 -5, 50 10, 38 30 C 30 48, 14 52, 8 34 C 2 18, -8 8, -10 -10 C -12 -30, -6 -50, 10 -55 Z" />
        <path d="M-62 -8 C -50 -14, -38 -4, -40 12 C -42 30, -52 48, -60 56 C -68 44, -74 24, -72 8 Z" />
        <path d="M-86 -50 C -70 -62, -50 -58, -44 -44 C -50 -32, -62 -30, -70 -22 C -80 -28, -88 -38, -86 -50 Z" />
        <path d="M30 -80 C 50 -78, 72 -62, 84 -44 C 70 -40, 56 -48, 44 -58 C 36 -64, 28 -72, 30 -80 Z" />
        <path d="M62 -10 C 76 -16, 92 -8, 96 6 C 90 20, 74 22, 66 12 Z" />
      </g>
      <g fill="#c9b27a" opacity={0.85}>
        <path d="M6 -48 C 22 -52, 38 -42, 36 -28 C 26 -22, 10 -24, 0 -32 C -2 -40, 0 -46, 6 -48 Z" />
        <path d="M-78 -46 C -70 -52, -58 -50, -54 -44 C -60 -40, -70 -38, -76 -40 Z" />
      </g>
      <ellipse cy={-97} rx={46} ry={13} fill="#f4f8ff" />
      <ellipse cy={98} rx={42} ry={11} fill="#f4f8ff" />
      {/* cloud bands */}
      <g fill="none" stroke="#fff" strokeLinecap="round" opacity={0.85}>
        <path d="M-84 -36 C -54 -50, -22 -32, 6 -44" strokeWidth={7} />
        <path d="M20 -18 C 40 -28, 62 -14, 88 -22" strokeWidth={5} />
        <path d="M-34 16 C -4 4, 28 24, 72 10" strokeWidth={8} />
        <path d="M-74 52 C -46 40, -16 60, 14 50" strokeWidth={6} />
        <path d="M30 62 C 44 56, 58 62, 70 58" strokeWidth={4} />
      </g>
      <circle r={98} fill="none" stroke="#a9d8ff" strokeWidth={5} opacity={0.65} />
    </>
  ),
  moon: (
    <>
      <circle r={100} fill="url(#sh-moon)" />
      {/* the dark seas */}
      <g fill="#868b9b" opacity={0.6}>
        <ellipse cx={-26} cy={-32} rx={32} ry={25} />
        <ellipse cx={22} cy={-12} rx={23} ry={19} />
        <ellipse cx={-12} cy={26} rx={28} ry={17} />
        <ellipse cx={-58} cy={10} rx={14} ry={20} />
      </g>
      {/* craters, each with a lit rim */}
      {[
        [42, 46, 11],
        [-50, 46, 8],
        [58, -40, 8],
        [2, -68, 6],
        [66, 8, 5],
        [-30, 70, 6],
      ].map(([cx, cy, r]) => (
        <g key={`${cx}:${cy}`}>
          <circle cx={cx} cy={cy} r={r} fill="#989dab" />
          <path d={`M${cx - r} ${cy} A ${r} ${r} 0 0 0 ${cx + r} ${cy}`} fill="none" stroke="#f6f7fa" strokeWidth={2} opacity={0.8} />
        </g>
      ))}
      {/* Tycho and its rays */}
      <g stroke="#f6f7fa" strokeWidth={2} opacity={0.55} strokeLinecap="round">
        <path d="M12 72 L -20 40 M12 72 L 30 30 M12 72 L 56 60 M12 72 L -8 96" />
      </g>
      <circle cx={12} cy={72} r={7} fill="#f6f7fa" />
    </>
  ),
  mars: (
    <>
      <circle r={100} fill="url(#sh-mars)" />
      {/* the dark plains */}
      <path d="M-10 -30 C 10 -42, 32 -22, 26 4 C 22 22, 0 30, -14 16 C -24 4, -22 -20, -10 -30 Z" fill="#6f2416" opacity={0.65} />
      <path d="M-86 22 C -54 8, -22 30, 20 40 C 50 46, 72 30, 94 36 L 94 56 C 52 66, 0 68, -74 50 Z" fill="#7a2a1a" opacity={0.45} />
      <path d="M40 -60 C 56 -62, 70 -50, 74 -36 C 62 -34, 48 -44, 40 -60 Z" fill="#7a2a1a" opacity={0.5} />
      {/* the great canyon, and the tall volcanoes */}
      <path d="M-60 -4 C -40 -12, -18 -4, 2 -8" fill="none" stroke="#5d1c10" strokeWidth={4} strokeLinecap="round" opacity={0.8} />
      <circle cx={-52} cy={-36} r={7} fill="#f09a6a" opacity={0.8} />
      <circle cx={-36} cy={-22} r={4} fill="#f09a6a" opacity={0.7} />
      {/* polar caps */}
      <ellipse cy={-95} rx={40} ry={13} fill="#fff7f0" />
      <ellipse cy={97} rx={28} ry={9} fill="#fff7f0" />
    </>
  ),
  jupiter: (
    <>
      <Bands
        rows={[
          [-100, "#8f7a63"],
          [-80, "#d9c4a3"],
          [-62, "#b98d66"],
          [-50, "#eadbc2"],
          [-34, "#a8663c"],
          [-14, "#f3e7d2"],
          [12, "#b0704a"],
          [34, "#e6d3b6"],
          [52, "#b58a63"],
          [66, "#d6c1a2"],
          [82, "#8a745e"],
        ]}
      />
      <Wave y={-34} stroke="#f3e7d2" />
      <Wave y={-14} stroke="#8a4d2a" opacity={0.6} />
      <Wave y={12} stroke="#f3e7d2" />
      <Wave y={34} stroke="#8a4d2a" opacity={0.6} />
      <Wave y={-62} stroke="#f3e7d2" opacity={0.35} />
      <Wave y={66} stroke="#8a745e" opacity={0.5} />
      {/* the Great Red Spot, in the southern belt */}
      <ellipse cx={36} cy={30} rx={26} ry={15} fill="#f0dcc2" opacity={0.8} />
      <ellipse cx={36} cy={30} rx={21} ry={12} fill="#c4472e" />
      <ellipse cx={34} cy={29} rx={12} ry={6} fill="#e2694a" />
      {/* small white storms */}
      <ellipse cx={-40} cy={44} rx={6} ry={4} fill="#fbf4e6" />
      <ellipse cx={-20} cy={46} rx={5} ry={3.5} fill="#fbf4e6" />
      <ellipse cx={-58} cy={41} rx={5} ry={3.5} fill="#fbf4e6" />
    </>
  ),
  saturn: (
    <>
      <Bands
        rows={[
          [-100, "#b59a66"],
          [-72, "#d9c48d"],
          [-46, "#e9d9a8"],
          [-20, "#f1e4b8"],
          [10, "#e2cf9b"],
          [36, "#cdb67f"],
          [66, "#a98f5c"],
        ]}
      />
      <Wave y={-46} stroke="#f7edc8" opacity={0.4} />
      <Wave y={36} stroke="#a98f5c" opacity={0.4} />
    </>
  ),
  uranus: (
    <>
      <circle r={100} fill="url(#sh-uranus)" />
      {/* it lies on its side: faint bands run almost top to bottom, and one pole faces the sun */}
      <g transform="rotate(82)" fill="#fff" opacity={0.1}>
        <rect x={-100} y={-64} width={200} height={16} />
        <rect x={-100} y={-18} width={200} height={22} />
        <rect x={-100} y={38} width={200} height={14} />
      </g>
      <circle cx={-58} cy={-8} r={44} fill="#e9fffb" opacity={0.22} />
    </>
  ),
  neptune: (
    <>
      <circle r={100} fill="url(#sh-neptune)" />
      <rect x={-100} y={8} width={200} height={24} fill="#0e1f70" opacity={0.25} />
      <rect x={-100} y={-62} width={200} height={14} fill="#8fb0ff" opacity={0.14} />
      {/* the Great Dark Spot and the white clouds that ride with it */}
      <ellipse cx={-22} cy={-18} rx={26} ry={14} fill="#12256f" opacity={0.85} />
      <g fill="none" stroke="#fff" strokeLinecap="round" opacity={0.9}>
        <path d="M-40 -38 q 18 -7 38 -2" strokeWidth={5} />
        <path d="M-14 0 q 12 4 26 0" strokeWidth={3.5} />
        <path d="M14 48 q 22 -6 48 0" strokeWidth={4} />
        <path d="M-70 40 q 14 -4 28 0" strokeWidth={3} />
      </g>
    </>
  ),
  pluto: (
    <>
      <circle r={100} fill="url(#sh-pluto)" />
      {/* the dark belt along the left, and the pale heart */}
      <path d="M-100 -6 C -72 -16, -40 6, -22 38 C -30 70, -58 92, -92 82 Z" fill="#5e3527" opacity={0.75} />
      <path d="M60 -70 C 76 -60, 90 -40, 96 -20 C 80 -24, 66 -40, 60 -70 Z" fill="#8a5a44" opacity={0.5} />
      <path d="M18 72 C -22 42, -16 0, 12 4 C 24 6, 30 16, 30 22 C 32 12, 44 2, 58 8 C 84 18, 70 54, 18 72 Z" fill="#f6eddc" />
      <ellipse cy={-92} rx={44} ry={14} fill="#e8c9a0" opacity={0.7} />
    </>
  ),
  eris: (
    <>
      <circle r={100} fill="url(#sh-eris)" />
      <g fill="#aab4c6" opacity={0.4}>
        <ellipse cx={-30} cy={-20} rx={26} ry={14} />
        <ellipse cx={34} cy={30} rx={30} ry={12} />
        <ellipse cx={10} cy={-60} rx={16} ry={8} />
      </g>
      <circle cx={-44} cy={40} r={7} fill="#c3ccdb" />
      <circle cx={48} cy={-34} r={5} fill="#c3ccdb" />
    </>
  ),
  sedna: (
    <>
      <circle r={100} fill="url(#sh-sedna)" />
      <g fill="#6a2418" opacity={0.45}>
        <ellipse cx={-24} cy={24} rx={34} ry={16} />
        <ellipse cx={36} cy={-30} rx={22} ry={12} />
      </g>
      <circle cx={-40} cy={-40} r={6} fill="#e7937a" opacity={0.8} />
      <circle cx={30} cy={48} r={5} fill="#e7937a" opacity={0.7} />
    </>
  ),
};

/** Saturn's rings in its own tilted frame: the C ring, the bright B ring, the Cassini gap, the A ring. */
function SaturnRings() {
  return (
    <g transform="scale(1 0.3)" fill="none">
      <circle r={122} stroke="#9d8b66" strokeWidth={14} opacity={0.55} />
      <circle r={148} stroke="#eadbae" strokeWidth={30} />
      <circle r={177} stroke="#cdbb8c" strokeWidth={16} />
      <circle r={177} stroke="#8f7f5c" strokeWidth={1.5} />
    </g>
  );
}

/** Uranus's thin rings, standing almost on end. */
function UranusRings() {
  return (
    <g transform="scale(1 0.2)" fill="none" stroke="#d6f4f2">
      <circle r={142} strokeWidth={3} opacity={0.7} />
      <circle r={156} strokeWidth={1.5} opacity={0.5} />
    </g>
  );
}

const PHOBOS = "M-80 -30 C -70 -75, -10 -95, 45 -72 C 88 -55, 100 0, 78 45 C 55 88, -20 95, -62 62 C -95 38, -92 0, -80 -30 Z";

/** Paint shared by the bodies. Rendered once, inside the sky's own SVG. */
export function BodyDefs() {
  const ball = (id: string, stops: [number, string][]) => (
    <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={-30} cy={-38} r={150}>
      {stops.map(([offset, color]) => (
        <stop key={offset} offset={offset} stopColor={color} />
      ))}
    </radialGradient>
  );
  return (
    <defs>
      <clipPath id="sh-disc">
        <circle r={100} />
      </clipPath>
      <clipPath id="sh-phobos-clip">
        <path d={PHOBOS} />
      </clipPath>
      {/* the half of a ring that passes in front of its planet */}
      <clipPath id="sh-front">
        <rect x={-220} y={0} width={440} height={120} />
      </clipPath>
      {/* night falls on the side away from the sun */}
      <radialGradient id="sh-shade" gradientUnits="userSpaceOnUse" cx={-34} cy={-46} r={172}>
        <stop offset="0" stopColor="#fff" stopOpacity="0.16" />
        <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
        <stop offset="0.56" stopColor="#02041a" stopOpacity="0" />
        <stop offset="0.8" stopColor="#02041a" stopOpacity="0.5" />
        <stop offset="1" stopColor="#02041a" stopOpacity="0.88" />
      </radialGradient>
      {ball("sh-earth", [
        [0, "#58b0ff"],
        [0.5, "#1c62e0"],
        [1, "#0a2f8f"],
      ])}
      {ball("sh-moon", [
        [0, "#f1f2f5"],
        [0.55, "#c5c9d3"],
        [1, "#9ea3b0"],
      ])}
      {ball("sh-mars", [
        [0, "#ee8450"],
        [0.5, "#c4502c"],
        [1, "#7e2a18"],
      ])}
      {ball("sh-phobos", [
        [0, "#b3a79c"],
        [0.55, "#81766d"],
        [1, "#544b45"],
      ])}
      {ball("sh-uranus", [
        [0, "#d6f7f3"],
        [0.5, "#93dde0"],
        [1, "#4fb0c2"],
      ])}
      {ball("sh-neptune", [
        [0, "#6a94ff"],
        [0.5, "#2f55dc"],
        [1, "#162a8a"],
      ])}
      {ball("sh-pluto", [
        [0, "#ecd9bd"],
        [0.55, "#bd9876"],
        [1, "#805c46"],
      ])}
      {ball("sh-eris", [
        [0, "#ffffff"],
        [0.55, "#dfe5ee"],
        [1, "#9ba7ba"],
      ])}
      {ball("sh-sedna", [
        [0, "#e58c6c"],
        [0.5, "#ae4a32"],
        [1, "#6c2519"],
      ])}
    </defs>
  );
}

/** Voyager, on its way out: the white dish, the gold bus, the long boom and the power source on its arm. */
function Voyager() {
  return (
    <g transform="rotate(-24) scale(1.45)">
      <circle r={72} fill="none" stroke="#fff" strokeWidth={1} strokeDasharray="2 6" opacity={0.35} />
      <path d="M-14 30 L -92 66" stroke="#cfd6ea" strokeWidth={3.5} strokeLinecap="round" />
      <path d="M-92 66 l -6 -10 m 6 10 l 8 6" stroke="#cfd6ea" strokeWidth={2.5} strokeLinecap="round" />
      <path d="M14 28 L 78 -6" stroke="#cfd6ea" strokeWidth={4} strokeLinecap="round" />
      <rect x={66} y={-22} width={30} height={13} rx={3} fill="#8d96ad" transform="rotate(-28 78 -6)" />
      <path d="M-46 -14 L -15 22 L 15 22 L 46 -14 Z" fill="#aab2c6" />
      <rect x={-17} y={20} width={34} height={22} rx={3} fill="#e0b84c" />
      <path d="M-17 31 H 17" stroke="#a9842a" strokeWidth={2} />
      <ellipse cy={-14} rx={48} ry={15} fill="#f2f5fb" />
      <ellipse cy={-15} rx={36} ry={9.5} fill="#cdd4e4" />
      <path d="M0 -15 V -46" stroke="#f2f5fb" strokeWidth={3} strokeLinecap="round" />
      <circle cy={-48} r={4.5} fill="#f2f5fb" />
    </g>
  );
}

/** One body at (x, y), drawn `r` units in radius. */
export function Body({ id, x, y, r }: { id: BodyId; x: number; y: number; r: number }) {
  const place = `translate(${x} ${y}) scale(${r / 100})`;
  if (id === "interstellar") {
    return (
      <g transform={place} aria-hidden="true">
        <Voyager />
      </g>
    );
  }
  if (id === "phobos") {
    return (
      <g transform={place} aria-hidden="true">
        <path d={PHOBOS} fill="url(#sh-phobos)" />
        <g clipPath="url(#sh-phobos-clip)">
          {/* Stickney, the crater that takes up a third of it, and the grooves that run from it */}
          <circle cx={30} cy={-12} r={31} fill="#4c443f" />
          <circle cx={35} cy={-7} r={21} fill="#38312e" />
          <path d="M30 -43 A 31 31 0 0 0 0 -8" fill="none" stroke="#c9beb3" strokeWidth={3} opacity={0.7} />
          <g fill="none" stroke="#4c443f" strokeWidth={2.5} opacity={0.6}>
            <path d="M-70 -20 C -40 -6, -20 20, -10 60 M-60 -44 C -30 -30, -6 10, 10 70 M-76 10 C -56 20, -42 40, -36 70" />
          </g>
          <circle cx={-40} cy={30} r={8} fill="#5d544e" />
          <circle cx={10} cy={56} r={6} fill="#5d544e" />
          <circle cx={-30} cy={-50} r={5} fill="#5d544e" />
          <circle r={100} fill="url(#sh-shade)" />
        </g>
      </g>
    );
  }
  const tilt = id === "saturn" ? -20 : id === "uranus" ? 76 : 0;
  const rings = id === "saturn" ? <SaturnRings /> : id === "uranus" ? <UranusRings /> : null;
  return (
    <g transform={place} aria-hidden="true">
      {rings && <g transform={`rotate(${tilt})`}>{rings}</g>}
      {/* Saturn is a little flattened at its poles */}
      <g transform={id === "saturn" ? `rotate(${tilt}) scale(1 0.92)` : undefined}>
        <g clipPath="url(#sh-disc)">
          {SURFACE[id]}
          <circle r={100} fill="url(#sh-shade)" />
        </g>
      </g>
      {rings && (
        <g transform={`rotate(${tilt})`} clipPath="url(#sh-front)">
          {rings}
        </g>
      )}
    </g>
  );
}
