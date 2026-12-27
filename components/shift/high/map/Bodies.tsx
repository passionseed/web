import { memo } from "react";
import type { ReactNode } from "react";

import type { BodyId } from "@/lib/shift-high/bodies";

/**
 * The real bodies of the journey, drawn as flat vector art (rules: "Planet art style guide" in
 * docs/features/shift-high-skill-tree.md). Every body is drawn in a box where its radius is 100,
 * lit from the upper left, and placed by <Body>. Only solid fills: no strokes, gradients or filters.
 * Decoration only; the station's label carries the name.
 */

/** A circle as path data, so it can be cut out of another shape with evenodd. */
function circlePath(cx: number, cy: number, r: number) {
  return `M${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
}

const AROUND = "M-170 -170 H 170 V 170 H -170 Z";

/** Night side: everything outside a big circle pushed to the upper left. Draw inside a clip. */
function Shade({ turn = 0 }: { turn?: number }) {
  return (
    <path
      d={`${AROUND} ${circlePath(-26, -26, 112)}`}
      fillRule="evenodd"
      fill="#0b0a3e"
      opacity={0.4}
      transform={turn ? `rotate(${turn})` : undefined}
    />
  );
}

/** Sun side: a lit sliver along the upper left edge. Draw inside a clip. */
function RimLight({ turn = 0 }: { turn?: number }) {
  return (
    <path
      d={`${AROUND} ${circlePath(12, 12, 100)}`}
      fillRule="evenodd"
      fill="#fff"
      opacity={0.18}
      transform={turn ? `rotate(${turn})` : undefined}
    />
  );
}

/** Three flat circles behind a body, in its key colour, fading out. */
function Halo({ color }: { color: string }) {
  return (
    <g fill={color}>
      <circle r={142} opacity={0.05} />
      <circle r={126} opacity={0.1} />
      <circle r={112} opacity={0.18} />
    </g>
  );
}

/** A cloud: a horizontal capsule. (x, y) is its top left corner. */
function Cloud({ x, y, w, h = 11, fill = "#fff" }: { x: number; y: number; w: number; h?: number; fill?: string }) {
  return <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={fill} />;
}

/** A crater: a dark rim, and a lighter floor nudged to the lower right so the upper left wall is in shadow. */
function Crater({ x, y, r, rim, floor }: { x: number; y: number; r: number; rim: string; floor: string }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill={rim} />
      <circle cx={x + r * 0.24} cy={y + r * 0.24} r={r * 0.74} fill={floor} />
    </>
  );
}

/** One wavy edge from left to right (or back), `waves` bumps of depth `depth`. */
function waveEdge(y: number, depth: number, waves: number, leftToRight: boolean) {
  const step = (220 / waves) * (leftToRight ? 1 : -1);
  const bump = leftToRight ? -depth : depth;
  let d = `${leftToRight ? -110 : 110} ${y} q ${step / 4} ${bump} ${step / 2} 0`;
  for (let i = 1; i < waves * 2; i += 1) d += ` t ${step / 2} 0`;
  return d;
}

/** A band across a gas giant, from `top` to `bottom`, with scalloped edges when `depth` is set. */
function Band({ top, bottom, fill, depth = 0, waves = 3 }: { top: number; bottom: number; fill: string; depth?: number; waves?: number }) {
  const d = `M${waveEdge(top, depth, waves, true)} L ${waveEdge(bottom, -depth, waves, false)} Z`;
  return <path d={d} fill={fill} />;
}

/** A flat ring: the space between two circles. Flatten it with the parent's transform. */
function Annulus({ r1, r2, fill, opacity }: { r1: number; r2: number; fill: string; opacity?: number }) {
  return <path d={`${circlePath(0, 0, r2)} ${circlePath(0, 0, r1)}`} fillRule="evenodd" fill={fill} opacity={opacity} />;
}

/** Each body: its key colour for the halo (none for the small rocks) and its flat surface. */
type Look = { halo?: string; surface: ReactNode };

const LOOKS: Record<Exclude<BodyId, "phobos" | "interstellar">, Look> = {
  earth: {
    halo: "#3d8bff",
    surface: (
      <>
        <circle r={100} fill="#2a6fe8" />
        {/* the Americas on the left, Africa and Europe in the middle, Asia and Australia on the right */}
        <g fill="#3cc06a">
          <path d="M-78 -58 C -60 -74 -30 -70 -24 -52 C -20 -40 -34 -30 -44 -22 C -50 -16 -50 -6 -58 -4 C -68 -2 -72 -14 -78 -22 C -88 -34 -90 -48 -78 -58 Z" />
          <path d="M-50 8 C -36 4 -24 14 -26 28 C -28 44 -38 58 -48 72 C -56 64 -60 48 -62 32 C -64 18 -60 10 -50 8 Z" />
          <path d="M8 -46 C 24 -54 44 -50 50 -38 C 56 -26 50 -16 54 -4 C 58 12 50 30 40 44 C 32 56 22 58 18 46 C 14 34 12 22 4 12 C -4 2 -6 -14 -2 -26 C 0 -36 2 -42 8 -46 Z" />
          <path d="M38 -80 C 58 -86 84 -72 94 -52 C 98 -40 84 -34 72 -40 C 62 -44 50 -52 40 -58 C 32 -64 30 -74 38 -80 Z" />
          <path d="M58 46 C 68 38 84 42 86 54 C 86 66 72 70 62 66 C 52 62 50 52 58 46 Z" />
        </g>
        {/* the Sahara */}
        <path d="M12 -38 C 24 -46 42 -42 46 -30 C 40 -20 24 -18 12 -26 Z" fill="#dcc77c" />
        {/* polar caps */}
        <ellipse cy={-97} rx={46} ry={16} fill="#f4f8ff" />
        <ellipse cy={98} rx={42} ry={13} fill="#f4f8ff" />
        {/* cloud rows */}
        {/* cloud masses: staggered capsules that overlap into one shape */}
        <Cloud x={-78} y={-46} w={46} h={13} />
        <Cloud x={-64} y={-35} w={44} h={12} />
        <Cloud x={2} y={-72} w={42} h={12} />
        <Cloud x={16} y={-62} w={28} h={12} />
        <Cloud x={-42} y={2} w={58} h={13} />
        <Cloud x={-24} y={13} w={52} h={13} />
        <Cloud x={-82} y={44} w={38} h={12} />
        <Cloud x={-70} y={54} w={32} h={12} />
        <Cloud x={28} y={70} w={36} h={12} />
      </>
    ),
  },
  moon: {
    halo: "#c6cbe0",
    surface: (
      <>
        <circle r={100} fill="#d3d6e0" />
        {/* the dark seas */}
        <g fill="#a3a8b9">
          <path d="M-60 -40 C -42 -60 -8 -56 -4 -36 C 0 -20 -18 -10 -34 -14 C -52 -16 -72 -24 -60 -40 Z" />
          <path d="M6 -30 C 20 -42 44 -32 42 -16 C 40 0 20 4 10 -4 C 2 -12 0 -24 6 -30 Z" />
          <path d="M-38 12 C -22 2 6 8 8 22 C 10 38 -12 44 -28 38 C -46 32 -52 20 -38 12 Z" />
        </g>
        <Crater x={46} y={36} r={15} rim="#a3a8b9" floor="#c4c8d4" />
        <Crater x={-56} y={50} r={11} rim="#a3a8b9" floor="#c4c8d4" />
        <Crater x={58} y={-52} r={10} rim="#a3a8b9" floor="#c4c8d4" />
        <Crater x={6} y={70} r={12} rim="#a3a8b9" floor="#e6e8ef" />
        <Crater x={-14} y={-78} r={9} rim="#a3a8b9" floor="#c4c8d4" />
      </>
    ),
  },
  mars: {
    halo: "#ff6a3a",
    surface: (
      <>
        <circle r={100} fill="#dc5c30" />
        {/* the dark plains */}
        <g fill="#a83c22">
          <path d="M-4 -36 C 12 -46 32 -32 28 -12 C 24 4 6 10 -6 0 C -16 -10 -16 -28 -4 -36 Z" />
          <path d="M-104 22 C -70 10 -36 24 0 26 C 32 28 62 16 104 24 L 104 44 C 64 40 30 52 0 50 C -32 48 -66 40 -104 46 Z" />
          <path d="M44 -60 C 60 -64 78 -52 80 -38 C 66 -34 52 -44 44 -60 Z" />
        </g>
        {/* the tall volcanoes catch the light */}
        <circle cx={-52} cy={-30} r={11} fill="#f08a5c" />
        <circle cx={-49} cy={-27} r={5} fill="#c74d28" />
        {/* polar caps */}
        <ellipse cy={-95} rx={44} ry={18} fill="#fff3ea" />
        <ellipse cy={97} rx={32} ry={12} fill="#fff3ea" />
      </>
    ),
  },
  jupiter: {
    halo: "#f0b46a",
    surface: (
      <>
        <circle r={100} fill="#f4e4c6" />
        <Band top={-110} bottom={-70} fill="#c99d72" depth={4} />
        <Band top={-58} bottom={-44} fill="#dcb88e" />
        <Band top={-32} bottom={-8} fill="#b5683f" depth={5} />
        <Band top={12} bottom={40} fill="#c47b4e" depth={5} waves={4} />
        <Band top={56} bottom={70} fill="#dcb88e" />
        <Band top={80} bottom={110} fill="#c99d72" depth={4} />
        {/* the Great Red Spot, a white storm beside it */}
        <ellipse cx={34} cy={28} rx={29} ry={18} fill="#f8eacf" />
        <ellipse cx={34} cy={28} rx={23} ry={13} fill="#d4553a" />
        <ellipse cx={31} cy={26} rx={12} ry={6} fill="#ee8a63" />
        <ellipse cx={-38} cy={26} rx={13} ry={8} fill="#fbf3e4" />
      </>
    ),
  },
  saturn: {
    halo: "#f2d488",
    surface: (
      <>
        <circle r={100} fill="#eed9a4" />
        <Band top={-110} bottom={-68} fill="#c9a96b" />
        <Band top={-54} bottom={-40} fill="#dcc08a" />
        <Band top={-18} bottom={-4} fill="#e2c48e" />
        <Band top={24} bottom={42} fill="#d3b278" />
        <Band top={64} bottom={110} fill="#c09f63" />
      </>
    ),
  },
  uranus: {
    halo: "#7fe7ea",
    surface: (
      <>
        <circle r={100} fill="#9fe2e6" />
        {/* it lies on its side: its bands run top to bottom, and one pole faces the sun */}
        <g fill="#86d0d8" transform="rotate(82)">
          <rect x={-110} y={22} width={220} height={18} />
          <rect x={-110} y={58} width={220} height={14} />
        </g>
        <circle cx={-78} cy={-8} r={50} fill="#cff6f2" />
      </>
    ),
  },
  neptune: {
    halo: "#3d6bff",
    surface: (
      <>
        <circle r={100} fill="#2b56e2" />
        <rect x={-110} y={-66} width={220} height={16} fill="#4a78f5" />
        <rect x={-110} y={24} width={220} height={20} fill="#1f3fb8" />
        {/* the Great Dark Spot, with the white clouds that ride beside it */}
        <ellipse cx={-18} cy={-12} rx={26} ry={15} fill="#1a2e96" />
        <ellipse cx={-21} cy={-14} rx={14} ry={7} fill="#0f1e6e" />
        <Cloud x={-50} y={-44} w={44} h={12} />
        <Cloud x={-36} y={-34} w={28} h={11} />
        <Cloud x={14} y={-12} w={30} h={11} />
        <Cloud x={-4} y={56} w={50} h={12} />
        <Cloud x={14} y={66} w={30} h={11} />
      </>
    ),
  },
  pluto: {
    halo: "#e8b98a",
    surface: (
      <>
        <circle r={100} fill="#dcb48c" />
        {/* the dark belt along the left, and the pale heart */}
        <path d="M-106 -12 C -80 -24 -50 -10 -34 8 C -22 22 -26 44 -38 58 C -56 76 -84 76 -106 60 Z" fill="#6e3d2c" />
        <path d="M52 -74 C 70 -66 86 -48 92 -28 C 74 -30 58 -48 52 -74 Z" fill="#b98762" />
        <path d="M20 76 C -16 56 -22 18 0 6 C 12 0 24 6 28 16 C 34 4 50 -2 62 6 C 84 20 76 56 20 76 Z" fill="#f7ecda" />
      </>
    ),
  },
  eris: {
    surface: (
      <>
        <circle r={100} fill="#e6ebf2" />
        <g fill="#c8d0de">
          <ellipse cx={-30} cy={-18} rx={30} ry={16} />
          <ellipse cx={34} cy={36} rx={34} ry={14} />
        </g>
      </>
    ),
  },
  sedna: {
    surface: (
      <>
        <circle r={100} fill="#c25a3e" />
        <g fill="#8f3826">
          <ellipse cx={-22} cy={28} rx={38} ry={18} />
          <ellipse cx={38} cy={-28} rx={24} ry={13} />
        </g>
        <ellipse cx={-34} cy={-42} rx={22} ry={12} fill="#de7a5c" />
      </>
    ),
  },
};

/** Saturn's rings in their own frame: the dim C ring, the bright B ring, the Cassini gap, the A ring. */
function SaturnRings() {
  return (
    <g transform="scale(1 0.3)">
      <Annulus r1={100} r2={120} fill="#a8936a" opacity={0.75} />
      <Annulus r1={122} r2={154} fill="#f3e4b8" />
      <Annulus r1={166} r2={186} fill="#d6bd86" />
    </g>
  );
}

/** Uranus's ring, standing almost on end and opened wide enough to stay a solid band. */
function UranusRings() {
  return (
    <g transform="scale(1 0.42)">
      <Annulus r1={124} r2={138} fill="#d8f6f4" opacity={0.7} />
    </g>
  );
}

const PHOBOS = "M-80 -30 C -70 -75, -10 -95, 45 -72 C 88 -55, 100 0, 78 45 C 55 88, -20 95, -62 62 C -95 38, -92 0, -80 -30 Z";

/** Clips shared by the bodies. Rendered once, inside the sky's own SVG. */
export function BodyDefs() {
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
    </defs>
  );
}

/** Phobos: a lumpy potato with Stickney, the crater that takes up a third of it. */
function Phobos() {
  return (
    <>
      <path d={PHOBOS} fill="#a38d7c" />
      <g clipPath="url(#sh-phobos-clip)">
        <path d="M10 40 C 30 30 60 34 80 30 L 100 100 L -20 100 Z" fill="#8a7464" />
        <Crater x={-36} y={-8} r={32} rim="#6e5b4e" floor="#8f7a6a" />
        <Crater x={34} y={-42} r={12} rim="#6e5b4e" floor="#8f7a6a" />
        <Crater x={46} y={20} r={13} rim="#6e5b4e" floor="#8f7a6a" />
        <Crater x={-6} y={56} r={10} rim="#6e5b4e" floor="#8f7a6a" />
        <RimLight />
        <Shade />
      </g>
    </>
  );
}

/** Voyager, on its way out: the white dish, the gold bus, the boom and the power source on its arm. */
function Voyager() {
  return (
    <g transform="rotate(-24) scale(1.18)">
      {/* the arm that holds the power source, out to the lower left */}
      <g transform="rotate(32)">
        <rect x={-104} y={-4} width={86} height={8} rx={4} fill="#c4cbe0" />
        <rect x={-110} y={-11} width={13} height={22} rx={4} fill="#8d96ad" />
        <rect x={-94} y={-11} width={13} height={22} rx={4} fill="#8d96ad" />
        <rect x={-78} y={-11} width={13} height={22} rx={4} fill="#6f7891" />
      </g>
      {/* the science boom out to the right, with its scan platform */}
      <g transform="rotate(-18)">
        <rect x={16} y={14} width={78} height={8} rx={4} fill="#c4cbe0" />
        <rect x={84} y={2} width={28} height={24} rx={4} fill="#e6eaf3" />
        <rect x={98} y={2} width={14} height={24} rx={4} fill="#a7afc4" />
      </g>
      {/* the gold bus, its shadow face on the right */}
      <rect x={-26} y={0} width={52} height={30} rx={5} fill="#e8bd4a" />
      <rect x={4} y={0} width={22} height={30} rx={5} fill="#b98d2a" />
      {/* the back of the dish, then its white face */}
      <path d="M-64 -28 L -22 6 L 22 6 L 64 -28 Z" fill="#b5bdd0" />
      <ellipse cy={-30} rx={66} ry={22} fill="#f4f6fb" />
      <ellipse cx={4} cy={-27} rx={50} ry={14} fill="#d5dbe8" />
      {/* the feed in the middle of the dish */}
      <rect x={-4} y={-66} width={8} height={38} rx={4} fill="#f4f6fb" />
      <circle cy={-68} r={8} fill="#f4f6fb" />
    </g>
  );
}

/** One body at (x, y), drawn `r` units in radius. */
export const Body = memo(function Body({ id, x, y, r }: { id: BodyId; x: number; y: number; r: number }) {
  const place = `translate(${x} ${y}) scale(${r / 100})`;
  if (id === "interstellar" || id === "phobos") {
    return (
      <g transform={place} aria-hidden="true">
        {id === "interstellar" ? <Voyager /> : <Phobos />}
      </g>
    );
  }
  const { halo, surface } = LOOKS[id];
  const tilt = id === "saturn" ? -20 : id === "uranus" ? 76 : 0;
  const rings = id === "saturn" ? <SaturnRings /> : id === "uranus" ? <UranusRings /> : null;
  return (
    <g transform={place} aria-hidden="true">
      {halo && <Halo color={halo} />}
      {rings && <g transform={`rotate(${tilt})`}>{rings}</g>}
      {/* Saturn is a little flattened at its poles; the light stays at the upper left */}
      <g transform={id === "saturn" ? `rotate(${tilt}) scale(1 0.92)` : undefined}>
        <g clipPath="url(#sh-disc)">
          {surface}
          <RimLight turn={id === "saturn" ? -tilt : 0} />
          <Shade turn={id === "saturn" ? -tilt : 0} />
        </g>
      </g>
      {rings && (
        <g transform={`rotate(${tilt})`} clipPath="url(#sh-front)">
          {rings}
        </g>
      )}
    </g>
  );
});

/** Belt rock silhouettes in a 20 unit box, 4 per belt, all roughly convex so the lit copy stays inside. */
const ROCKS: Record<1 | 2 | 3, { shapes: string[]; lit: string; shadow: string }> = {
  1: {
    lit: "#ae977f",
    shadow: "#6b5747",
    shapes: [
      "M-9 -3 L -4 -9 L 5 -8 L 10 -1 L 6 8 L -3 9 L -9 4 Z",
      "M-10 0 L -5 -7 L 6 -6 L 10 2 L 4 7 L -6 6 Z",
      "M-7 -8 L 4 -9 L 9 -2 L 7 7 L -2 9 L -9 2 Z",
      "M-9 -5 L 0 -9 L 9 -4 L 8 5 L 0 9 L -8 5 Z",
    ],
  },
  2: {
    lit: "#b9725f",
    shadow: "#5a2f3f",
    shapes: [
      "M-9 -2 L -3 -9 L 6 -7 L 9 2 L 3 9 L -6 7 Z",
      "M-8 -6 L 3 -9 L 9 0 L 4 8 L -6 7 L -10 1 Z",
      "M-10 -1 L -4 -7 L 8 -6 L 10 3 L 2 8 L -7 5 Z",
    ],
  },
  3: {
    lit: "#eef2fa",
    shadow: "#8a97b8",
    shapes: ["M0 -10 L 9 0 L 0 10 L -9 0 Z", "M-9 -7 L 9 -5 L 2 9 Z", "M-6 -9 L 6 -9 L 10 2 L 0 10 L -10 2 Z", "M-8 -4 L 0 -10 L 8 -4 L 8 5 L 0 10 L -8 5 Z"],
  },
};

/** One belt rock at (x, y), about `size` units across, turned `turn` degrees. Light stays at the upper left. */
export function BeltRock({ belt, x, y, size, turn, variant }: { belt: 1 | 2 | 3; x: number; y: number; size: number; turn: number; variant: number }) {
  const { shapes, lit, shadow } = ROCKS[belt];
  const shape = shapes[Math.abs(Math.round(variant)) % shapes.length];
  // centaurs with an even variant trail a short comet tail, pointing away from the sun
  const tail = belt === 2 && Math.abs(Math.round(variant)) % 2 === 0;
  return (
    <g transform={`translate(${x} ${y}) scale(${size / 20})`} aria-hidden="true">
      {tail && <path d="M7 -7 L 30 30 L -7 7 Z" fill="#e8b3a0" opacity={0.28} />}
      <path d={shape} fill={shadow} transform={`rotate(${turn})`} />
      <path d={shape} fill={lit} transform={`translate(-1.8 -1.8) rotate(${turn}) scale(0.72)`} />
    </g>
  );
}
